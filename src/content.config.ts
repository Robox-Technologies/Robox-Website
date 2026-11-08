import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'

// Each Markdown file in src/features/resources/articles/<category>/ is one article, at /resources/<category>/<file name>.
const resources = defineCollection({
    loader: glob({ pattern: '**/*.md', base: './src/features/resources/articles' }),
    schema: z.object({
        title: z.string(),
        /** One line under the title, and the page's search description. */
        description: z.string(),
        /** Position in its category, lowest first. */
        order: z.number(),
    }),
})

export const collections = { resources }
