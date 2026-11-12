import { getCollection } from 'astro:content'
import { fileHref } from './fileHref'

export const RESOURCES_ROOT = '/resources'

export type Accent = 'blue' | 'green' | 'yellow' | 'red'

export const ACCENT_BG: Record<Accent, string> = {
    blue: 'bg-blue',
    green: 'bg-green',
    yellow: 'bg-yellow',
    red: 'bg-red',
}

export const ACCENT_BORDER: Record<Accent, string> = {
    blue: 'border-blue',
    green: 'border-green',
    yellow: 'border-yellow',
    red: 'border-red',
}

/** Text colour that's readable on the accent. */
export const ACCENT_INK: Record<Accent, string> = {
    blue: 'text-white',
    red: 'text-white',
    green: 'text-black',
    yellow: 'text-black',
}

export type ResourcePage = {
    title: string
    /** `<category>/<name>`, as used in the URL. */
    slug: string
    blurb: string
    /** Where links go: the file itself for downloads, otherwise the article page. */
    url: string
}

type CategoryInfo = {
    /** Group slug: anchor on the index page and the URL segment. */
    id: string
    title: string
    tag: string
    blurb: string
    accent: Accent
}

export type ResourceCategory = CategoryInfo & { pages: ResourcePage[] }

// Built in the repo, not the CMS (which reserves this slug), and always listed last.
const LIBRARY_REFERENCE: CategoryInfo = {
    id: 'python-reference',
    title: 'Library Reference',
    tag: 'Look it up',
    blurb: 'Every class and method in roboxlib, with parameters and examples.',
    accent: 'blue',
}

// Add a page here and create src/pages/resources/python-reference/<name>.astro.
const LIBRARY_REFERENCE_PAGES: ResourcePage[] = []

/** CMS groups in CMS order, then the Library Reference. */
export async function getResourceCategories(): Promise<ResourceCategory[]> {
    const [groupEntries, items] = await Promise.all([
        getCollection('resourceGroups'),
        getCollection('resources'),
    ])
    const groups = groupEntries
        .map((entry) => entry.data)
        .sort((a, b) => a.order - b.order)
    const articles = items.sort((a, b) => a.data.order - b.data.order)
    const cmsCategories = groups.map((group) => ({
        id: group.slug,
        title: group.title,
        tag: group.tag,
        blurb: group.blurb,
        accent: group.accent,
        pages: articles
            .filter((article) => article.data.group === group.slug)
            .map((article) => ({
                title: article.data.title,
                slug: article.id,
                blurb: article.data.description,
                url: article.data.file
                    ? fileHref(
                          article.data.group,
                          article.data.slug,
                          article.data.file,
                      )
                    : href(article.id),
            })),
    }))
    return [
        ...cmsCategories,
        { ...LIBRARY_REFERENCE, pages: LIBRARY_REFERENCE_PAGES },
    ]
}

export const href = (slug: string) => `${RESOURCES_ROOT}/${slug}`

/** The page for `slug`, every category (for the sidebar), and its neighbours within the same category. */
export async function findPage(slug: string) {
    const categories = await getResourceCategories()
    const flat = categories.flatMap((category) =>
        category.pages.map((page) => ({ ...page, category })),
    )
    const index = flat.findIndex((page) => page.slug === slug)
    if (index === -1) throw new Error(`Unknown resources page: ${slug}`)
    const page = flat[index]
    const sibling = (offset: number) => {
        const other = flat[index + offset]
        return other?.category.id === page.category.id ? other : undefined
    }
    return { categories, page, prev: sibling(-1), next: sibling(1) }
}
