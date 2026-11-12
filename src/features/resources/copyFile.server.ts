/** Andesine's copy of a file, as a build-time static file. Throws so a build never ships a broken link. */
export async function copyFile(url: string): Promise<Response> {
    const upstream = await fetch(url, { signal: AbortSignal.timeout(60_000) })
    if (!upstream.ok) {
        throw new Error(`[resources] ${url} responded ${upstream.status}`)
    }
    // Only used by the dev server; the built file is typed by its extension.
    const type =
        upstream.headers.get('content-type') ?? 'application/octet-stream'
    return new Response(await upstream.arrayBuffer(), {
        headers: { 'Content-Type': type },
    })
}
