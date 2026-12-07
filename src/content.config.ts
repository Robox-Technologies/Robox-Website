import { defineCollection } from 'astro:content'
import { z } from 'astro/zod'
import { getResources } from '@/features/resources/api.server'
import { getCommunityPosts } from '@/features/community/api/cmsCommunity.server'

// The remark plugins recognise CMS articles by path. CMS content has no file, so each body is
// rendered as if it lived in one of these; the folders don't need to exist.
const ARTICLES_DIR = './src/features/resources/articles/'
const COMMUNITY_ARTICLES_DIR = './src/features/community/articles/'

const cmsFile = z.object({
    url: z.string(),
    name: z.string(),
    type: z.string(),
})

const resourceGroups = defineCollection({
    loader: {
        name: 'robox-resource-groups',
        load: async ({ store }) => {
            const { groups } = await getResources()

            store.clear()
            for (const group of groups)
                store.set({ id: group.slug, data: { ...group } })
        },
    },
    schema: z.object({
        slug: z.string(),
        title: z.string(),
        tag: z.string(),
        blurb: z.string(),
        accent: z.enum(['red', 'yellow', 'green', 'blue']),
        order: z.number(),
    }),
})

// Entry IDs are `<group>/<slug>`, the same as the URL under /resources.
const resources = defineCollection({
    loader: {
        name: 'robox-resources',
        load: async ({ store, renderMarkdown }) => {
            const { items } = await getResources()

            store.clear()
            for (const item of items) {
                const id = `${item.group}/${item.slug}`
                store.set({
                    id,
                    data: { ...item },
                    digest: item.updatedAt,
                    rendered: item.body
                        ? await renderMarkdown(item.body, {
                              fileURL: new URL(
                                  `${ARTICLES_DIR}${id}.md`,
                                  `file://${process.cwd()}/`,
                              ),
                          })
                        : undefined,
                })
            }
        },
    },
    schema: z.object({
        group: z.string(),
        slug: z.string(),
        title: z.string(),
        description: z.string(),
        order: z.number(),
        updatedAt: z.string(),
        body: z.string().optional(),
        file: z
            .object({
                url: z.string(),
                byteSize: z.number().nullable(),
                type: z.string(),
                name: z.string(),
            })
            .optional(),
    }),
})

// Entry IDs are the short link's slug.
const shortLinks = defineCollection({
    loader: {
        name: 'robox-short-links',
        load: async ({ store }) => {
            const { shortLinks } = await getResources()

            store.clear()
            for (const link of shortLinks)
                store.set({ id: link.slug, data: { ...link } })
        },
    },
    schema: z.object({
        slug: z.string(),
        destination: z.string(),
        file: z.object({ name: z.string(), url: z.string() }).optional(),
    }),
})

// Entry IDs are the post's slug, the same as its URL under /community.
const community = defineCollection({
    loader: {
        name: 'robox-community',
        load: async ({ store, renderMarkdown }) => {
            const posts = await getCommunityPosts()

            store.clear()
            for (const post of posts) {
                store.set({
                    id: post.slug,
                    data: { ...post },
                    digest: post.updatedAt,
                    rendered: post.body
                        ? await renderMarkdown(post.body, {
                              fileURL: new URL(
                                  `${COMMUNITY_ARTICLES_DIR}${post.slug}.md`,
                                  `file://${process.cwd()}/`,
                              ),
                          })
                        : undefined,
                })
            }
        },
    },
    schema: z.object({
        slug: z.string(),
        kind: z.enum(['article', 'file', 'url']),
        title: z.string(),
        description: z.string(),
        author: z.string(),
        organisation: z.string(),
        order: z.number(),
        updatedAt: z.string(),
        thumbnail: cmsFile
            .extend({
                width: z.number().optional(),
                height: z.number().optional(),
            })
            .optional(),
        body: z.string().optional(),
        file: cmsFile.optional(),
        url: z.string().optional(),
    }),
})

export const collections = { resourceGroups, resources, shortLinks, community }
