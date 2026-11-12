import type { APIRoute, GetStaticPaths } from 'astro'
import { getCollection } from 'astro:content'
import { isSelfHosted } from '@/features/resources/fileHref'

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

export const GET: APIRoute<{ url: string }> = async ({ props }) => {
    const upstream = await fetch(props.url, {
        signal: AbortSignal.timeout(60_000),
    })
    // Thrown so a build never ships a link to a missing file.
    if (!upstream.ok) {
        throw new Error(`[resources] ${props.url} responded ${upstream.status}`)
    }
    // Only used by the dev server; the built file is typed by its extension.
    const type =
        upstream.headers.get('content-type') ?? 'application/octet-stream'
    return new Response(await upstream.arrayBuffer(), {
        headers: { 'Content-Type': type },
    })
}
