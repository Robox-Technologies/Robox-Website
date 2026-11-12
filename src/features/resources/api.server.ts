import type { Accent } from './categories'
import { fileHref, shortLinkFileHref, type SourceFile } from './fileHref'

/**
 * Build-time read of the published resources, straight from Andesine's content API.
 *
 * - Groups are the collections under /resources; their tag, blurb and accent come from the
 *   matching entry in /resource-groups.
 * - Articles come back as MDX: the Body fragment is plain Markdown apart from <Callout>, which is
 *   turned into the `> [!TIP]` form the remark plugin styles.
 * - Short links are the entries under /short-links: a Slug, and a Destination that says which of
 *   File, Resource or URL it sends people to.
 *
 * Unset credentials load nothing. A failed read throws in a production build, so a deploy never
 * ships an empty Resources section; in dev it warns and loads nothing.
 */
const API_URL = process.env.ANDESINE_API_URL?.replace(/\/$/, '')
const API_KEY = process.env.ANDESINE_READ_KEY
const STRICT = process.env.NODE_ENV === 'production'

export type CmsGroup = {
    slug: string
    title: string
    tag: string
    blurb: string
    accent: Accent
    /** Position on the index page and in the sidebar, lowest first. */
    order: number
}

export type CmsFile = {
    url: string
    name: string
    type: string
    byteSize: number | null
}

export type CmsItem = {
    group: string
    slug: string
    title: string
    description: string
    order: number
    updatedAt: string
    /** Articles: Ro/Box Markdown. */
    body?: string
    /** File items: `url` is Andesine's, which forces a download; link with `fileHref` instead. */
    file?: CmsFile
}

/** `/api/redirect/<slug>`, printed on packaging, so a slug must never stop resolving. */
export type CmsShortLink = {
    slug: string
    /** A resource page path, one of our file copies, or an external https URL. */
    destination: string
    /** File links: the Andesine file the build copies to `destination`. */
    file?: SourceFile
}

export type CmsResources = {
    groups: CmsGroup[]
    items: CmsItem[]
    shortLinks: CmsShortLink[]
}

type Property = { value: unknown }
type Asset = {
    assetID: string
    variant: string
    format: string
    byteSize: number
    filename?: string
    url: string
}
type TreeEntry = { id: string; slugPath: string; name: string }
type TreeCollection = {
    slugPath: string
    name: string
    entries: TreeEntry[]
    collections: TreeCollection[]
}
export type Entry = {
    id: string
    name: string
    slugPath: string
    version: { createdAt: string }
    properties: Record<string, Property>
    assets: Asset[]
    mdx?: string
}

const EMPTY: CmsResources = { groups: [], items: [], shortLinks: [] }
const ACCENTS: Accent[] = ['red', 'yellow', 'green', 'blue']
export const SHORT_LINK_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

class ApiError extends Error {
    constructor(
        path: string,
        readonly status: number,
    ) {
        super(`${path} responded ${status}`)
    }
}

/** Content an editor has to fix, as opposed to Andesine being unreachable. */
class ContentError extends Error {}

async function get<T>(
    path: string,
    params: Record<string, string>,
): Promise<T> {
    const url = `${API_URL}${path}?${new URLSearchParams(params)}`
    const response = await fetch(url, {
        headers: { Authorization: `Bearer ${API_KEY}` },
    })
    if (!response.ok) throw new ApiError(path, response.status)
    return (await response.json()) as T
}

const lastSegment = (slugPath: string) =>
    slugPath.split('/').filter(Boolean).pop() ?? ''

function text(entry: Entry | undefined, key: string): string {
    const value = entry?.properties[key]?.value
    if (Array.isArray(value)) return String(value[0] ?? '').trim()
    return value === undefined || value === null ? '' : String(value).trim()
}

function sourceAsset(entry: Entry, ref: string): Asset | undefined {
    const assetID = ref.replace(/^asset:/, '')
    return entry.assets.find(
        (candidate) =>
            candidate.assetID === assetID && candidate.variant === 'source',
    )
}

/** The Body fragment of an entry's MDX, dedented, with <Callout> turned into `> [!TYPE] Title`. */
export function bodyMarkdown(mdx: string): string {
    const fragment =
        /<Fragment name="Body">\n([\s\S]*?)\n<\/Fragment>/.exec(mdx)?.[1] ?? ''
    const markdown = fragment.replace(/^ {2}/gm, '')
    return markdown.replace(
        /^<Callout type="(\w+)"(?: title="([^"]*)")?>\n([\s\S]*?)\n<\/Callout>$/gm,
        (_, type: string, title = '', inner: string) => {
            const lines = inner.replace(/^ {2}/gm, '').trimEnd().split('\n')
            const marker = `> [!${type.toUpperCase()}]${title ? ` ${title}` : ''}`
            return [
                marker,
                ...lines.map((line) => (line ? `> ${line}` : '>')),
            ].join('\n')
        },
    )
}

async function load(): Promise<CmsResources> {
    const snapshot = await get<{
        snapshotID: string
        collection: TreeCollection
    }>('/content/tree', {
        collectionSlugPath: '/resources',
        channel: 'published',
    })
    // Every later read pins the tree's published snapshot, so all of it comes from one publish.
    // Andesine takes a channel or a snapshot, not both.
    const at = { snapshotID: snapshot.snapshotID }
    const settings = await get<{ data: Entry[] }>('/content/entries', {
        ...at,
        collectionSlugPath: '/resource-groups',
        includeContent: 'true',
        limit: '100',
    })
    const settingsBySlug = new Map(
        settings.data.map((entry) => [lastSegment(entry.slugPath), entry]),
    )

    const groups: CmsGroup[] = []
    const items: CmsItem[] = []
    // Short links point at resources by entry ID, so renaming one doesn't break printed links.
    const itemsByEntryID = new Map<string, CmsItem>()
    for (const collection of snapshot.collection.collections) {
        const slug = lastSegment(collection.slugPath)
        const groupSettings = settingsBySlug.get(slug)
        const accent = text(groupSettings, 'accent') as Accent
        groups.push({
            slug,
            title: text(groupSettings, 'title') || collection.name,
            tag: text(groupSettings, 'tag'),
            blurb: text(groupSettings, 'blurb'),
            accent: ACCENTS.includes(accent) ? accent : 'blue',
            order: groups.length + 1,
        })

        const entries = await Promise.all(
            collection.entries.map((summary) =>
                get<Entry>('/content/entries/get', {
                    ...at,
                    entryID: summary.id,
                    contentFormat: 'mdx',
                }),
            ),
        )
        entries.forEach((entry, index) => {
            const item: CmsItem = {
                group: slug,
                slug: lastSegment(entry.slugPath),
                title: entry.name,
                description: text(entry, 'description'),
                order: index + 1,
                updatedAt: entry.version.createdAt,
            }
            if (text(entry, 'kind') === 'file') {
                const asset = sourceAsset(entry, text(entry, 'file'))
                if (!asset) {
                    console.warn(
                        `[resources] ${slug}/${item.slug}: file item has no uploaded file, skipped.`,
                    )
                    return
                }
                item.file = {
                    url: asset.url,
                    name: asset.filename || `${item.slug}.${asset.format}`,
                    type: asset.format,
                    byteSize: asset.byteSize,
                }
            } else {
                item.body = bodyMarkdown(entry.mdx ?? '')
            }
            items.push(item)
            itemsByEntryID.set(entry.id, item)
        })
    }
    const shortLinks = await loadShortLinks(at, items, itemsByEntryID)
    return { groups, items, shortLinks }
}

/** Short links are checked again here: the CMS only checks at publish, and the link is printed. */
async function loadShortLinks(
    at: { snapshotID: string },
    items: CmsItem[],
    itemsByEntryID: Map<string, CmsItem>,
): Promise<CmsShortLink[]> {
    let page: { data: Entry[]; pagination?: { hasMore: boolean } }
    try {
        page = await get('/content/entries', {
            ...at,
            collectionSlugPath: '/short-links',
            includeContent: 'true',
            limit: '100',
        })
    } catch (error) {
        if (error instanceof ApiError && error.status === 404) {
            console.warn(
                '[resources] Andesine has no /short-links collection, so there are no short links.',
            )
            return []
        }
        throw error
    }
    // 100 is the API's page limit. Dropping a printed link silently would be worse than failing.
    if (page.pagination?.hasMore) {
        throw new Error(
            'More than 100 short links: page through /content/entries.',
        )
    }

    const { links, problems } = parseShortLinks(
        page.data,
        items,
        itemsByEntryID,
    )
    if (problems.length > 0) {
        const message = `Short links:\n  ${problems.join('\n  ')}`
        if (STRICT) throw new ContentError(message)
        console.warn(`[resources] ${message}\nThose links are skipped.`)
    }
    return links
}

/**
 * Each entry's `slug` property is the public slug (never its slugPath, which moves on rename),
 * and `destination` says which of its `file`, `resource` or `url` fields to send people to.
 */
export function parseShortLinks(
    entries: Entry[],
    items: CmsItem[],
    itemsByEntryID: Map<string, CmsItem>,
): { links: CmsShortLink[]; problems: string[] } {
    const links: CmsShortLink[] = []
    const problems: string[] = []
    const seen = new Set<string>()
    for (const entry of entries) {
        const slug = text(entry, 'slug')
        const label = `"${entry.name}"`
        if (!slug) {
            problems.push(`${label} has no slug.`)
            continue
        }
        if (!SHORT_LINK_SLUG.test(slug) || slug.length > 64) {
            problems.push(
                `${label}: "${slug}" is not a valid slug (lowercase letters, digits and single dashes, at most 64 characters).`,
            )
            continue
        }
        if (seen.has(slug)) {
            problems.push(
                `${label}: "${slug}" is used by more than one short link.`,
            )
            continue
        }
        seen.add(slug)
        const resolved = resolveDestination(slug, entry, items, itemsByEntryID)
        if ('problem' in resolved) {
            problems.push(`${label}: "${slug}" ${resolved.problem}.`)
        } else {
            links.push({ slug, destination: resolved.url, file: resolved.file })
        }
    }
    return { links, problems }
}

const isHttpsURL = (value: string) =>
    URL.canParse(value) && new URL(value).protocol === 'https:'

function resolveDestination(
    slug: string,
    entry: Entry,
    items: CmsItem[],
    itemsByEntryID: Map<string, CmsItem>,
): { url: string; file?: SourceFile } | { problem: string } {
    const destination = text(entry, 'destination')
    if (destination === 'file') {
        const asset = sourceAsset(entry, text(entry, 'file'))
        if (!asset || !/^https?:\/\//.test(asset.url)) {
            return { problem: 'has no uploaded file to send people to' }
        }
        const file = {
            name: asset.filename || `${slug}.${asset.format}`,
            url: asset.url,
        }
        return { url: shortLinkFileHref(slug, file), file }
    }
    if (destination === 'url') {
        const url = text(entry, 'url')
        if (!url) return { problem: 'has no URL to send people to' }
        return isHttpsURL(url)
            ? { url }
            : { problem: `sends people to "${url}", which isn't an https URL` }
    }
    if (destination !== 'resource') {
        return { problem: 'has no destination (File, Resource or URL)' }
    }

    // `entry:<id>`, picked in the CMS; older links name `<group>/<slug>`.
    const reference = text(entry, 'resource')
    const path = reference.replace(/^\/?(resources\/)?/, '').replace(/\/$/, '')
    const item = reference.startsWith('entry:')
        ? itemsByEntryID.get(reference.slice('entry:'.length))
        : items.find(
              (candidate) => `${candidate.group}/${candidate.slug}` === path,
          )
    if (!item) return { problem: 'has no published resource to send people to' }
    return {
        url: item.file
            ? fileHref(item.group, item.slug, item.file)
            : `/resources/${item.group}/${item.slug}`,
    }
}

let loaded: Promise<CmsResources> | undefined

/** Everything published, read once per build. */
export function getResources(): Promise<CmsResources> {
    loaded ??= (async () => {
        if (!API_URL || !API_KEY) {
            console.warn(
                '[resources] ANDESINE_API_URL or ANDESINE_READ_KEY is not set, so /resources has no CMS content.',
            )
            return EMPTY
        }
        try {
            return await load()
        } catch (error) {
            if (error instanceof ContentError) throw error
            const message = `Could not read Andesine at ${API_URL}: ${error instanceof Error ? error.message : error}`
            if (STRICT)
                throw new Error(`[resources] ${message}`, { cause: error })
            console.warn(`[resources] ${message}. Showing no CMS content.`)
            return EMPTY
        }
    })()
    return loaded
}
