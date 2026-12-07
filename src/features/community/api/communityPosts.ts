import { getCollection, type CollectionEntry } from 'astro:content'
import { selfHostedHref } from '@/utils/selfHostedFile'
import { COMMUNITY_ROOT, type CommunityPost } from '../types/communityPost'

type CommunityEntry = CollectionEntry<'community'>

/** Where a post's copied files live, served by `pages/community/[slug]/[file].ts`. */
export const postFilesPath = (slug: string) => `${COMMUNITY_ROOT}/${slug}`

export function toCommunityPost({ data }: CommunityEntry): CommunityPost {
    const base = {
        slug: data.slug,
        title: data.title,
        description: data.description || undefined,
        author: data.author || undefined,
        organisation: data.organisation || undefined,
        postedAt: new Date(data.updatedAt),
        thumbnail: data.thumbnail && {
            src: selfHostedHref(postFilesPath(data.slug), data.thumbnail),
            width: data.thumbnail.width,
            height: data.thumbnail.height,
        },
    }
    if (data.kind === 'file' && data.file) {
        return {
            ...base,
            kind: 'file',
            fileHref: selfHostedHref(postFilesPath(data.slug), data.file),
        }
    }
    if (data.kind === 'url' && data.url)
        return { ...base, kind: 'url', url: data.url }
    return { ...base, kind: 'article' }
}

/** Every published post, in CMS order. */
export async function getCommunityPostList(): Promise<CommunityPost[]> {
    const entries = await getCollection('community')
    return entries
        .sort((a, b) => a.data.order - b.data.order)
        .map(toCommunityPost)
}
