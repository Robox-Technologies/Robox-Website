import type { APIRoute, GetStaticPaths } from 'astro'
import { getCollection } from 'astro:content'
import { copyFile } from '@/utils/server/andesine.server'
import { isSelfHosted } from '@/utils/selfHostedFile'

// Thumbnails and file posts, copied into the build so the site never links to Andesine directly.
export const getStaticPaths = (async () => {
    const entries = await getCollection('community')
    return entries.flatMap(({ data }) =>
        [data.thumbnail, data.file]
            .filter(
                (file): file is NonNullable<typeof file> =>
                    file !== undefined && isSelfHosted(file.name),
            )
            .map((file) => ({
                params: { slug: data.slug, file: file.name },
                props: { url: file.url },
            })),
    )
}) satisfies GetStaticPaths

export const GET: APIRoute<{ url: string }> = ({ props }) => copyFile(props.url)
