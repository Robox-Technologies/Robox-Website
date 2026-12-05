// Extensions we copy into the build. Anything else (HTML, SVG) stays on Andesine, so an upload
// can't run script on our origin.
const SELF_HOSTED =
    /\.(pdf|png|jpe?g|gif|webp|txt|csv|docx|xlsx|pptx|zip|stl)$/i

export type SourceFile = { name: string; url: string }

export const isSelfHosted = (name: string) =>
    SELF_HOSTED.test(name) && !name.includes('/')

/** Our build-time copy of `file` under `path`, or Andesine's URL when we don't host that type. */
export const selfHostedHref = (path: string, file: SourceFile) =>
    isSelfHosted(file.name)
        ? `${path}/${encodeURIComponent(file.name)}`
        : file.url
