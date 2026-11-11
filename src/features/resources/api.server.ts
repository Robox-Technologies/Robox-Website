import type { ContentItem, Group, Issue, Redirect } from './cms-types'

/**
 * Build-time client for the Resources API. An unset URL loads nothing. A set URL that fails
 * throws in a production build, so a deploy never ships an empty Resources section; in dev it
 * warns and loads nothing, so the site still starts without the CMS running.
 */
const API = process.env.RESOURCES_API_URL
const STRICT = process.env.NODE_ENV === 'production'

const warned = new Set<string>()
function warnOnce(message: string) {
    if (warned.has(message)) return
    warned.add(message)
    console.warn(`[resources] ${message}`)
}

async function get<T>(path: string): Promise<T> {
    const url = `${API}${path}`
    let response: Response
    try {
        response = await fetch(url)
    } catch (error) {
        throw new Error(`Could not reach ${url}. Is the Resources API running?`, { cause: error })
    }
    if (!response.ok) throw new Error(`${url} responded ${response.status}`)
    return (await response.json()) as T
}

/** Fetches `path`, or `fallback` when the API is unset, or unreachable outside a production build. */
async function load<T>(path: string, fallback: T): Promise<T> {
    if (!API) {
        warnOnce('RESOURCES_API_URL is not set, so /resources has no CMS content.')
        return fallback
    }
    try {
        return await get<T>(path)
    } catch (error) {
        if (STRICT) throw new Error(`[resources] ${error instanceof Error ? error.message : error}`, { cause: error })
        warnOnce(`${error instanceof Error ? error.message : error} Showing no CMS content.`)
        return fallback
    }
}

export function fetchContent(): Promise<ContentItem[]> {
    return load<ContentItem[]>('/v1/content', [])
}

export function fetchIssues(): Promise<Issue[]> {
    return load<Issue[]>('/v1/issues', [])
}

let groups: Promise<Group[]> | undefined
/** Memoised: every page asks for the groups. */
export function fetchGroups(): Promise<Group[]> {
    groups ??= load<Group[]>('/v1/groups', [])
    return groups
}

/** Lenient everywhere: missing redirects aren't destructive, so this never fails a build. */
export async function fetchRedirects(): Promise<Redirect[]> {
    if (!API) return []
    try {
        return await get<Redirect[]>('/v1/redirects')
    } catch (error) {
        warnOnce(`${error instanceof Error ? error.message : error} Skipping CMS redirects.`)
        return []
    }
}
