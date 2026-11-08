export const RESOURCES_ROOT = '/resources'

export type Accent = 'blue' | 'green' | 'yellow' | 'red'

export const ACCENT_BG: Record<Accent, string> = {
    blue: 'bg-blue',
    green: 'bg-green',
    yellow: 'bg-yellow',
    red: 'bg-red',
}

export type ResourcePage = {
    title: string
    slug: string
}

export type ResourceCategory = {
    /** Anchor on the index page, and the URL segment for its articles. */
    id: string
    title: string
    tag: string
    blurb: string
    accent: Accent
    pages: ResourcePage[]
}

// Order here is the order on the index page.
export const RESOURCE_CATEGORIES: ResourceCategory[] = [
    {
        id: 'lesson-plans',
        title: 'Lesson Plans',
        tag: 'Teach',
        blurb: 'Classroom-ready lessons for teaching robotics and coding with Ro/Box.',
        accent: 'red',
        pages: [],
    },
    {
        id: 'instructions',
        title: 'Instructions',
        tag: 'Set up',
        blurb: 'Assembling, connecting and looking after your Ro/Box.',
        accent: 'yellow',
        pages: [],
    },
    {
        id: 'python-guides',
        title: 'Python Guides',
        tag: 'Learn',
        blurb: 'Short, hands-on lessons that teach Python by making your robot do things.',
        accent: 'green',
        pages: [],
    },
    {
        id: 'python-reference',
        title: 'Library Reference',
        tag: 'Look it up',
        blurb: 'Every class and method in roboxlib, with parameters and examples.',
        accent: 'blue',
        pages: [],
    },
]

export const href = (slug: string) => `${RESOURCES_ROOT}/${slug}`
