import {
    ANDESINE_URL,
    ApiError,
    STRICT,
    assetFor,
    bodyMarkdown,
    getEntry,
    getTree,
    isAndesineConfigured,
    lastSegment,
    text,
    type Entry,
} from '@/utils/server/andesine.server'
import type { SourceFile } from '@/utils/selfHostedFile'

/**
 * Build-time read of the published /community collection. Every entry is a post whose Kind is
 * `article` (Body), `file` (File) or `url` (URL), with an optional Thumbnail, Description, Author
 * and Organisation. An entry missing what its kind needs is skipped with a warning.
 */
export type CmsCommunityFile = SourceFile & { type: string }

export type CmsCommunityPost = {
    slug: string
    kind: 'article' | 'file' | 'url'
    title: string
    description: string
    author: string
    organisation: string
    /** Position in the CMS, lowest first. */
    order: number
    updatedAt: string
    /** Andesine's display variant; copied into the build like files. */
    thumbnail?: CmsCommunityFile & { width?: number; height?: number }
    body?: string
    file?: CmsCommunityFile
    url?: string
}

const KINDS = ['article', 'file', 'url'] as const
const isKind = (value: string): value is CmsCommunityPost['kind'] =>
    (KINDS as readonly string[]).includes(value)

const isHttpsURL = (value: string) =>
    URL.canParse(value) && new URL(value).protocol === 'https:'

function toPost(entry: Entry, order: number): CmsCommunityPost | string {
    const slug = lastSegment(entry.slugPath)
    const kind = text(entry, 'kind') || 'article'
    if (!isKind(kind)) return `${slug}: unknown kind "${kind}"`

    const post: CmsCommunityPost = {
        slug,
        kind,
        title: entry.name,
        description: text(entry, 'description'),
        author: text(entry, 'author'),
        organisation: text(entry, 'organisation'),
        order,
        updatedAt: entry.version.createdAt,
    }

    const thumbnail = assetFor(entry, text(entry, 'thumbnail'), 'display')
    if (thumbnail) {
        post.thumbnail = {
            name: `thumbnail-${thumbnail.assetID}.${thumbnail.format}`,
            url: thumbnail.url,
            type: thumbnail.format,
            width: thumbnail.width,
            height: thumbnail.height,
        }
    }

    if (kind === 'file') {
        const asset = assetFor(entry, text(entry, 'file'))
        if (!asset) return `${slug}: file post has no uploaded file`
        post.file = {
            name: asset.filename || `${slug}.${asset.format}`,
            url: asset.url,
            type: asset.format,
        }
    } else if (kind === 'url') {
        const url = text(entry, 'url')
        if (!isHttpsURL(url)) return `${slug}: url post needs an https URL`
        post.url = url
    } else {
        post.body = bodyMarkdown(entry.mdx ?? '')
    }
    return post
}

async function load(): Promise<CmsCommunityPost[]> {
    let snapshot: Awaited<ReturnType<typeof getTree>>
    try {
        snapshot = await getTree('/community')
    } catch (error) {
        if (error instanceof ApiError && error.status === 404) {
            console.warn(
                '[community] Andesine has no published /community collection, so there are no posts.',
            )
            return []
        }
        throw error
    }
    const at = { snapshotID: snapshot.snapshotID }
    const entries = await Promise.all(
        snapshot.collection.entries.map((summary) => getEntry(at, summary.id)),
    )
    const posts: CmsCommunityPost[] = []
    entries.forEach((entry, index) => {
        const post = toPost(entry, index + 1)
        if (typeof post === 'string')
            console.warn(`[community] ${post}, skipped.`)
        else posts.push(post)
    })
    return posts
}

let loaded: Promise<CmsCommunityPost[]> | undefined

/** Everything published under /community, read once per build. */
export function getCommunityPosts(): Promise<CmsCommunityPost[]> {
    loaded ??= (async () => {
        if (!isAndesineConfigured()) {
            console.warn(
                '[community] ANDESINE_API_URL or ANDESINE_READ_KEY is not set, so /community has no posts.',
            )
            return []
        }
        try {
            return await load()
        } catch (error) {
            const message = `Could not read Andesine at ${ANDESINE_URL}: ${error instanceof Error ? error.message : error}`
            if (STRICT)
                throw new Error(`[community] ${message}`, { cause: error })
            console.warn(`[community] ${message}. Showing no posts.`)
            return []
        }
    })()
    return loaded
}
