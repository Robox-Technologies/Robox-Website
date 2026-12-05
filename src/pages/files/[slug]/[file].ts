import type { APIRoute, GetStaticPaths } from 'astro'
import { getCollection } from 'astro:content'
import { copyFile } from '@/utils/server/andesine.server'
import { isSelfHosted } from '@/utils/selfHostedFile'

// Files that short links point at directly, copied into the build like resource files.
export const getStaticPaths = (async () => {
    const links = await getCollection('shortLinks')
    return links.flatMap(({ data }) =>
        data.file && isSelfHosted(data.file.name)
            ? [
                  {
                      params: { slug: data.slug, file: data.file.name },
                      props: { url: data.file.url },
                  },
              ]
            : [],
    )
}) satisfies GetStaticPaths

export const GET: APIRoute<{ url: string }> = ({ props }) => copyFile(props.url)
