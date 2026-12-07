import { selfHostedHref, type SourceFile } from '@/utils/selfHostedFile'

/** A file item's build-time copy, served by `pages/resources/[category]/[slug]/[file].ts`. */
export const fileHref = (group: string, slug: string, file: SourceFile) =>
    selfHostedHref(`/resources/${group}/${slug}`, file)

/** A file short link's build-time copy, served by `pages/files/[slug]/[file].ts`. */
export const shortLinkFileHref = (slug: string, file: SourceFile) =>
    selfHostedHref(`/files/${slug}`, file)
