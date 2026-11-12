// Extensions we copy into the build. Anything else (HTML, SVG) stays on Andesine, so an upload
// can't run script on our origin.
const SELF_HOSTED =
    /\.(pdf|png|jpe?g|gif|webp|txt|csv|docx|xlsx|pptx|zip|stl)$/i

export type SourceFile = { name: string; url: string }

export const isSelfHosted = (name: string) =>
    SELF_HOSTED.test(name) && !name.includes('/')

const copied = (path: string, file: SourceFile) =>
    isSelfHosted(file.name)
        ? `${path}/${encodeURIComponent(file.name)}`
        : file.url

/** A file item's build-time copy, served by `pages/resources/[category]/[slug]/[file].ts`. */
export const fileHref = (group: string, slug: string, file: SourceFile) =>
    copied(`/resources/${group}/${slug}`, file)

/** A file short link's build-time copy, served by `pages/files/[slug]/[file].ts`. */
export const shortLinkFileHref = (slug: string, file: SourceFile) =>
    copied(`/files/${slug}`, file)
