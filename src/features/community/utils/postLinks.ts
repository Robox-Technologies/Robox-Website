import { COMMUNITY_ROOT, type CommunityPost } from '../types/communityPost'

export function postHref(post: CommunityPost) {
    switch (post.kind) {
        case 'article':
            return `${COMMUNITY_ROOT}/${post.slug}`
        case 'file':
            return post.file.url
        case 'url':
            return post.url
    }
}

/** URL posts leave the site, so they open in a new tab. */
export const opensNewTab = (post: CommunityPost) => post.kind === 'url'

export const formatPostedAt = (date: Date) =>
    date.toLocaleDateString('en-AU', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    })
