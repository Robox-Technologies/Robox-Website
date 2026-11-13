import type { CommunityPost } from '../types/communityPost'
import article1 from '@/images/index/article1.png'
import article2 from '@/images/index/article2.png'
import article3 from '@/images/index/article3.png'
import about1 from '@/images/about/article1.png'
import about2 from '@/images/about/article2.png'
import about3 from '@/images/about/article3.png'
import about4 from '@/images/about/article4.png'

// Design-only stand-ins until posts are wired to the CMS. Delete with the wiring.
const author = { name: 'Craig Doughty', role: 'Head of DT' }
const organisation = { name: 'Port Melbourne Secondary School' }
const postedAt = new Date('2025-03-27')
const short =
    "Recently we built several Ro/Box kits at our school, and we're loving them!"

export const PLACEHOLDER_POSTS: CommunityPost[] = [
    {
        kind: 'article',
        slug: 'placeholder-article',
        title: 'Building Our Ro/Box Kits!',
        thumbnail: article1,
        description: `${short} ${short}`,
        author,
        organisation,
        postedAt,
    },
    {
        kind: 'file',
        slug: 'placeholder-file',
        title: 'Our Year 8 Unit Plan',
        thumbnail: about1,
        description: 'A term of Ro/Box lessons, ready to adapt for your class.',
        file: { name: 'unit-plan.pdf', url: '#' },
        organisation,
        postedAt,
    },
    {
        kind: 'url',
        slug: 'placeholder-url',
        title: 'Line Following at the Regional Expo',
        thumbnail: article2,
        url: 'https://example.com',
        author: { name: 'Craig Doughty' },
        postedAt,
    },
    {
        kind: 'article',
        slug: 'placeholder-article-long',
        title: 'Building Our Ro/Box Kits!',
        thumbnail: about2,
        description: `${short} ${short} ${short} ${short}`,
        author,
        organisation,
        postedAt,
    },
    {
        kind: 'article',
        slug: 'placeholder-article-short',
        title: 'Building Our Ro/Box Kits!',
        thumbnail: article3,
        description: 'We love typing',
        author,
        organisation,
        postedAt,
    },
    {
        kind: 'url',
        slug: 'placeholder-url-org',
        title: 'Coding Club Showcase',
        thumbnail: about3,
        description: short,
        url: 'https://example.com',
        organisation,
        postedAt,
    },
    {
        kind: 'file',
        slug: 'placeholder-file-2',
        title: 'Classroom Build Checklist',
        thumbnail: about4,
        file: { name: 'checklist.pdf', url: '#' },
        author,
        organisation,
        postedAt,
    },
    {
        kind: 'article',
        slug: 'placeholder-article-3',
        title: 'Building Our Ro/Box Kits!',
        thumbnail: article1,
        description: `${short} ${short}`,
        author,
        postedAt,
    },
]
