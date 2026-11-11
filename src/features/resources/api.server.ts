import type { Accent } from './categories'

/**
 * Build-time read of the published resources, straight from Andesine's content API.
 *
 * - Groups are the collections under /resources; their tag, blurb and accent come from the
 *   matching entry in /resource-groups.
 * - Articles come back as MDX: the Body fragment is plain Markdown apart from <Callout>, which is
 *   turned into the `> [!TIP]` form the remark plugin styles.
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
    /** File items: the download. */
    file?: CmsFile
}

export type CmsResources = { groups: CmsGroup[]; items: CmsItem[] }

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
type Entry = {
    id: string
    name: string
    slugPath: string
    version: { createdAt: string }
    properties: Record<string, Property>
    assets: Asset[]
    mdx?: string
}

const EMPTY: CmsResources = { groups: [], items: [] }
const ACCENTS: Accent[] = ['red', 'yellow', 'green', 'blue']

async function get<T>(
    path: string,
    params: Record<string, string>,
): Promise<T> {
    const url = `${API_URL}${path}?${new URLSearchParams(params)}`
    const response = await fetch(url, {
        headers: { Authorization: `Bearer ${API_KEY}` },
    })
    if (!response.ok) throw new Error(`${path} responded ${response.status}`)
    return (await response.json()) as T
}

const lastSegment = (slugPath: string) =>
    slugPath.split('/').filter(Boolean).pop() ?? ''

function text(entry: Entry | undefined, key: string): string {
    const value = entry?.properties[key]?.value
    if (Array.isArray(value)) return String(value[0] ?? '').trim()
    return value === undefined || value === null ? '' : String(value).trim()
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
                const assetID = text(entry, 'file').replace(/^asset:/, '')
                const asset = entry.assets.find(
                    (candidate) =>
                        candidate.assetID === assetID &&
                        candidate.variant === 'source',
                )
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
        })
    }
    return { groups, items }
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
            const message = `Could not read Andesine at ${API_URL}: ${error instanceof Error ? error.message : error}`
            if (STRICT)
                throw new Error(`[resources] ${message}`, { cause: error })
            console.warn(`[resources] ${message}. Showing no CMS content.`)
            return EMPTY
        }
    })()
    return loaded
}
