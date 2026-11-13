export const COMMUNITY_ROOT = '/community'

export type Thumbnail = {
    src: string
    width?: number
    height?: number
}

type PostBase = {
    slug: string
    title: string
    thumbnail?: Thumbnail
    description?: string
    author?: string
    organisation?: string
    postedAt: Date
}

export type CommunityArticlePost = PostBase & { kind: 'article' }
export type CommunityFilePost = PostBase & {
    kind: 'file'
    /** Our build-time copy where we host the type, otherwise Andesine's. */
    fileHref: string
}
export type CommunityUrlPost = PostBase & { kind: 'url'; url: string }

export type CommunityPost =
    CommunityArticlePost | CommunityFilePost | CommunityUrlPost

export type CommunityPostKind = CommunityPost['kind']
