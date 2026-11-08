import { getCollection } from 'astro:content'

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
}

type CategoryInfo = {
    /** Folder under src/features/resources/articles, anchor on the index page, and the URL segment. */
    id: string
    title: string
    tag: string
    blurb: string
    accent: Accent
}

export type ResourceCategory = CategoryInfo & { pages: ResourcePage[] }

// Order here is the order on the index page and in the sidebar.
const CATEGORIES: CategoryInfo[] = [
    {
        id: 'lesson-plans',
        title: 'Lesson Plans',
        tag: 'Teach',
        blurb: 'Classroom-ready lessons for teaching robotics and coding with Ro/Box.',
        accent: 'red',
    },
    {
        id: 'instructions',
        title: 'Instructions',
        tag: 'Set up',
        blurb: 'Assembling, connecting and looking after your Ro/Box.',
        accent: 'yellow',
    },
    {
        id: 'python-guides',
        title: 'Python Guides',
        tag: 'Learn',
        blurb: 'Short, hands-on lessons that teach Python by making your robot do things.',
        accent: 'green',
    },
    {
        id: 'python-reference',
        title: 'Library Reference',
        tag: 'Look it up',
        blurb: 'Every class and method in roboxlib, with parameters and examples.',
        accent: 'blue',
    },
]

export async function getResourceCategories(): Promise<ResourceCategory[]> {
    const articles = (await getCollection('resources')).sort((a, b) => a.data.order - b.data.order)
    return CATEGORIES.map((category) => ({
        ...category,
        pages: articles
            .filter((article) => article.id.split('/')[0] === category.id)
            .map((article) => ({
                title: article.data.title,
                slug: article.id,
                blurb: article.data.description,
            })),
    }))
}

export const href = (slug: string) => `${RESOURCES_ROOT}/${slug}`

/** The page for `slug`, every category (for the sidebar), and its neighbours within the same category. */
export async function findPage(slug: string) {
    const categories = await getResourceCategories()
    const flat = categories.flatMap((category) => category.pages.map((page) => ({ ...page, category })))
    const index = flat.findIndex((page) => page.slug === slug)
    if (index === -1) throw new Error(`Unknown resources page: ${slug}`)
    const page = flat[index]
    const sibling = (offset: number) => {
        const other = flat[index + offset]
        return other?.category.id === page.category.id ? other : undefined
    }
    return { categories, page, prev: sibling(-1), next: sibling(1) }
}
