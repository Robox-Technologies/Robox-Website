/**
 * Shared plumbing for build-time reads of Andesine's content API. Unset credentials load nothing;
 * callers throw on a failed read in production (`STRICT`) so a deploy never ships empty sections.
 */
const API_URL = process.env.ANDESINE_API_URL?.replace(/\/$/, '')
const API_KEY = process.env.ANDESINE_READ_KEY

export const ANDESINE_URL = API_URL
export const STRICT = process.env.NODE_ENV === 'production'
export const isAndesineConfigured = () => Boolean(API_URL && API_KEY)

type Property = { value: unknown }
export type Asset = {
    assetID: string
    variant: string
    format: string
    byteSize: number
    width?: number
    height?: number
    filename?: string
    url: string
}
type TreeEntry = { id: string; slugPath: string; name: string }
export type TreeCollection = {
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
export type Snapshot = { snapshotID: string }

export class ApiError extends Error {
    constructor(
        path: string,
        readonly status: number,
    ) {
        super(`${path} responded ${status}`)
    }
}

/** Content an editor has to fix, as opposed to Andesine being unreachable. */
export class ContentError extends Error {}

export async function get<T>(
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

/** The published tree under `collectionSlugPath`; pin later reads to its `snapshotID`. */
export const getTree = (collectionSlugPath: string) =>
    get<Snapshot & { collection: TreeCollection }>('/content/tree', {
        collectionSlugPath,
        channel: 'published',
    })

export const getEntry = (at: Snapshot, entryID: string) =>
    get<Entry>('/content/entries/get', {
        ...at,
        entryID,
        contentFormat: 'mdx',
    })

export const lastSegment = (slugPath: string) =>
    slugPath.split('/').filter(Boolean).pop() ?? ''

export function text(entry: Entry | undefined, key: string): string {
    const value = entry?.properties[key]?.value
    if (Array.isArray(value)) return String(value[0] ?? '').trim()
    return value === undefined || value === null ? '' : String(value).trim()
}

/** The asset an `asset:<id>` (or bare id) property points at. */
export function assetFor(
    entry: Entry,
    ref: string,
    variant = 'source',
): Asset | undefined {
    const assetID = ref.replace(/^asset:/, '')
    if (!assetID) return undefined
    return entry.assets.find(
        (candidate) =>
            candidate.assetID === assetID && candidate.variant === variant,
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

/** Andesine's copy of a file, as a build-time static file. Throws so a build never ships a broken link. */
export async function copyFile(url: string): Promise<Response> {
    const upstream = await fetch(url, { signal: AbortSignal.timeout(60_000) })
    if (!upstream.ok) {
        throw new Error(`[andesine] ${url} responded ${upstream.status}`)
    }
    // Only used by the dev server; the built file is typed by its extension.
    const type =
        upstream.headers.get('content-type') ?? 'application/octet-stream'
    return new Response(await upstream.arrayBuffer(), {
        headers: { 'Content-Type': type },
    })
}
