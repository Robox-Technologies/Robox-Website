export const COMMUNITY_ROOT = '/community'

/** A bundled image, or a remote URL once posts come from the CMS. */
export type Thumbnail = ImageMetadata | string

export type CommunityAuthor = {
    name: string
    /** Shown after the organisation, e.g. "Head of DT". */
    role?: string
}

export type CommunityOrganisation = {
    name: string
    url?: string
}

type PostBase = {
    slug: string
    title: string
    thumbnail: Thumbnail
    /** Empty when the thumbnail is purely decorative. */
    thumbnailAlt?: string
    description?: string
    author?: CommunityAuthor
    organisation?: CommunityOrganisation
    postedAt: Date
}

export type CommunityArticlePost = PostBase & { kind: 'article' }
export type CommunityFilePost = PostBase & {
    kind: 'file'
    file: { name: string; url: string }
}
export type CommunityUrlPost = PostBase & { kind: 'url'; url: string }

export type CommunityPost =
    CommunityArticlePost | CommunityFilePost | CommunityUrlPost

export type CommunityPostKind = CommunityPost['kind']
