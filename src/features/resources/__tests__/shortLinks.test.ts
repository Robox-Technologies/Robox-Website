import { describe, it, expect } from 'vitest'
import { parseShortLinks, type CmsItem } from '@/features/resources/api.server'
import type { Entry } from '@/utils/server/andesine.server'

const article: CmsItem = {
    group: 'python-guides',
    slug: 'intro',
    title: 'Intro',
    description: '',
    order: 1,
    updatedAt: '2026-11-01T00:00:00Z',
    body: '# Hi',
}
const fileItem: CmsItem = {
    group: 'lesson-plans',
    slug: 'worksheet',
    title: 'Worksheet',
    description: '',
    order: 1,
    updatedAt: '2026-11-01T00:00:00Z',
    file: {
        url: 'https://cdn.example.com/worksheet.pdf',
        name: 'worksheet.pdf',
        type: 'pdf',
        byteSize: 1000,
    },
}
const items = [article, fileItem]
const byID = new Map([
    ['ent_article', article],
    ['ent_file', fileItem],
])

function link(
    properties: Record<string, string>,
    assets: Entry['assets'] = [],
): Entry {
    return {
        id: 'ent_link',
        name: 'Box lid',
        slugPath: '/short-links/box-lid-label',
        version: { createdAt: '2026-11-01T00:00:00Z' },
        properties: Object.fromEntries(
            Object.entries(properties).map(([key, value]) => [key, { value }]),
        ),
        assets,
    }
}

const parse = (...entries: Entry[]) => parseShortLinks(entries, items, byID)

describe('parseShortLinks', () => {
    it('sends a URL link to its https URL', () => {
        const { links, problems } = parse(
            link({
                slug: 'box-lid',
                destination: 'url',
                url: 'https://example.com/x',
            }),
        )
        expect(problems).toEqual([])
        expect(links).toEqual([
            { slug: 'box-lid', destination: 'https://example.com/x' },
        ])
    })

    it('rejects a URL that is not https', () => {
        const { links, problems } = parse(
            link({
                slug: 'box-lid',
                destination: 'url',
                url: 'http://example.com',
            }),
        )
        expect(links).toEqual([])
        expect(problems).toEqual([
            '"Box lid": "box-lid" sends people to "http://example.com", which isn\'t an https URL.',
        ])
    })

    it('sends a resource link to the article page', () => {
        const { links } = parse(
            link({
                slug: 'box-lid',
                destination: 'resource',
                resource: 'entry:ent_article',
            }),
        )
        expect(links[0].destination).toBe('/resources/python-guides/intro')
    })

    it('sends a resource link to a file item to our inline copy of it', () => {
        const { links } = parse(
            link({
                slug: 'box-lid',
                destination: 'resource',
                resource: 'entry:ent_file',
            }),
        )
        expect(links[0].destination).toBe(
            '/resources/lesson-plans/worksheet/worksheet.pdf',
        )
    })

    it.each(['python-guides/intro', '/resources/python-guides/intro/'])(
        'accepts the legacy reference %s',
        (resource) => {
            const { links } = parse(
                link({ slug: 'box-lid', destination: 'resource', resource }),
            )
            expect(links[0].destination).toBe('/resources/python-guides/intro')
        },
    )

    it('reports a resource that is not published', () => {
        const { links, problems } = parse(
            link({
                slug: 'box-lid',
                destination: 'resource',
                resource: 'entry:ent_missing',
            }),
        )
        expect(links).toEqual([])
        expect(problems).toEqual([
            '"Box lid": "box-lid" has no published resource to send people to.',
        ])
    })

    it('sends a file link to our copy of its source asset', () => {
        const { links } = parse(
            link({ slug: 'box-lid', destination: 'file', file: 'ast_1' }, [
                {
                    assetID: 'ast_1',
                    variant: 'thumbnail',
                    format: 'png',
                    byteSize: 1,
                    url: 'https://cdn.example.com/thumb.png',
                },
                {
                    assetID: 'ast_1',
                    variant: 'source',
                    format: 'pdf',
                    byteSize: 1,
                    url: 'https://cdn.example.com/manual.pdf',
                },
            ]),
        )
        expect(links[0]).toEqual({
            slug: 'box-lid',
            destination: '/files/box-lid/box-lid.pdf',
            file: {
                name: 'box-lid.pdf',
                url: 'https://cdn.example.com/manual.pdf',
            },
        })
    })

    it('reports a file link with no file', () => {
        const { problems } = parse(
            link({ slug: 'box-lid', destination: 'file' }),
        )
        expect(problems).toEqual([
            '"Box lid": "box-lid" has no uploaded file to send people to.',
        ])
    })

    it('reports a link with no destination', () => {
        const { problems } = parse(link({ slug: 'box-lid' }))
        expect(problems).toEqual([
            '"Box lid": "box-lid" has no destination (File, Resource or URL).',
        ])
    })

    it('keeps the first of two links with the same slug', () => {
        const first = link({
            slug: 'box-lid',
            destination: 'url',
            url: 'https://example.com/1',
        })
        const second = {
            ...link({
                slug: 'box-lid',
                destination: 'url',
                url: 'https://example.com/2',
            }),
            name: 'Box lid copy',
        }
        const { links, problems } = parse(first, second)
        expect(links).toEqual([
            { slug: 'box-lid', destination: 'https://example.com/1' },
        ])
        expect(problems).toEqual([
            '"Box lid copy": "box-lid" is used by more than one short link.',
        ])
    })

    it.each(['Box Lid', 'box--lid', '-box', 'a'.repeat(65)])(
        'rejects the slug %s',
        (slug) => {
            const { links, problems } = parse(
                link({ slug, destination: 'url', url: 'https://example.com' }),
            )
            expect(links).toEqual([])
            expect(problems[0]).toContain('is not a valid slug')
        },
    )

    it('reads the slug property, never the slugPath', () => {
        const { links, problems } = parse(
            link({ destination: 'url', url: 'https://example.com' }),
        )
        expect(links).toEqual([])
        expect(problems).toEqual(['"Box lid" has no slug.'])
    })
})
