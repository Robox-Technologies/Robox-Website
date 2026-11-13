import type { APIRoute, GetStaticPaths } from 'astro'
import { getCollection } from 'astro:content'
import { copyFile } from '@/utils/server/andesine.server'
import { isSelfHosted } from '@/utils/selfHostedFile'

// Andesine sends every asset as an attachment, which forces a download. Copying files into the
// build lets the host serve them by extension, so the browser's viewer opens them.
export const getStaticPaths = (async () => {
    const articles = await getCollection('resources')
    return articles.flatMap((article) => {
        const { file } = article.data
        if (!file || !isSelfHosted(file.name)) return []
        const [category, slug] = article.id.split('/')
        return [
            {
                params: { category, slug, file: file.name },
                props: { url: file.url },
            },
        ]
    })
}) satisfies GetStaticPaths

export const GET: APIRoute<{ url: string }> = ({ props }) => copyFile(props.url)
