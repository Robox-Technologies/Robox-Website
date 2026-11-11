import { defineCollection } from 'astro:content'
import { z } from 'astro/zod'
import { fetchContent, fetchIssues } from '@/features/resources/api.server'

// The remark plugins recognise resource articles by path. API content has no file, so each
// body is rendered as if it lived here; the folder doesn't need to exist.
const ARTICLES_DIR = './src/features/resources/articles/'

// Entry IDs are `<group>/<slug>`, the same as the URL under /resources.
const resources = defineCollection({
    loader: {
        name: 'robox-resources',
        load: async ({ store, renderMarkdown, logger }) => {
            const items = await fetchContent()
            for (const issue of await fetchIssues()) {
                logger.warn(`${issue.severity} ${issue.target}: ${issue.message}`)
            }

            store.clear()
            for (const item of items) {
                const id = `${item.group}/${item.slug}`
                store.set({
                    id,
                    data: { ...item },
                    digest: item.updatedAt,
                    rendered: item.body
                        ? await renderMarkdown(item.body, {
                              fileURL: new URL(`${ARTICLES_DIR}${id}.md`, `file://${process.cwd()}/`),
                          })
                        : undefined,
                })
            }
        },
    },
    schema: z.object({
        kind: z.enum(['article', 'file']),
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

export const collections = { resources }
