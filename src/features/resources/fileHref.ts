// Extensions we copy into the build. Anything else (HTML, SVG) stays on Andesine, so an upload
// can't run script on our origin.
const SELF_HOSTED =
    /\.(pdf|png|jpe?g|gif|webp|txt|csv|docx|xlsx|pptx|zip|stl)$/i

export const isSelfHosted = (name: string) =>
    SELF_HOSTED.test(name) && !name.includes('/')

/** Our build-time copy of a file item, served by `pages/resources/[category]/[slug]/[file].ts`. */
export const fileHref = (
    group: string,
    slug: string,
    file: { name: string; url: string },
) =>
    isSelfHosted(file.name)
        ? `/resources/${group}/${slug}/${encodeURIComponent(file.name)}`
        : file.url
