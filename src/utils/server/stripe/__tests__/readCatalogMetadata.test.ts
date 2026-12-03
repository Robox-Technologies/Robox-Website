import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Stripe } from 'stripe'

import type { Product } from '@/types/shop'
import {
    readAddonIds,
    readBanner,
    readBannerColor,
    readKind,
    readShipDate,
    withAddons,
    type CatalogEntry,
} from '../readCatalogMetadata.server'

/** Only the fields the readers look at; the rest of a Stripe Product is noise here. */
function stripeProduct(name: string, metadata: Stripe.Metadata = {}) {
    return { name, metadata } as Stripe.Product
}

describe('readKind', () => {
    it('defaults to product when kind is absent, so existing products are unchanged', () => {
        expect(readKind(stripeProduct('Ro/Box'))).toBe('product')
    })

    it('treats a blank kind as absent', () => {
        expect(readKind(stripeProduct('Ro/Box', { kind: '  ' }))).toBe(
            'product',
        )
    })

    it('reads an add-on', () => {
        expect(readKind(stripeProduct('Toolbox', { kind: 'addon' }))).toBe(
            'addon',
        )
    })

    it('ignores case and surrounding whitespace from the dashboard', () => {
        expect(readKind(stripeProduct('Toolbox', { kind: ' Addon ' }))).toBe(
            'addon',
        )
    })

    it('throws on an unknown kind, naming the product', () => {
        expect(() =>
            readKind(stripeProduct('Toolbox', { kind: 'add-on' })),
        ).toThrow(/Invalid kind for product Toolbox: .*got add-on/)
    })
})

describe('readBannerColor', () => {
    let warnSpy: ReturnType<typeof vi.spyOn>

    beforeEach(() => {
        warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    })
    afterEach(() => {
        warnSpy.mockRestore()
    })

    it('defaults to green, so existing banners are unchanged', () => {
        expect(readBannerColor(stripeProduct('Ro/Box 10-Pack'))).toBe('green')
        expect(warnSpy).not.toHaveBeenCalled()
    })

    it('reads blue, ignoring case and whitespace', () => {
        expect(
            readBannerColor(stripeProduct('Ro/Box', { bannerColor: ' Blue ' })),
        ).toBe('blue')
    })

    it('falls back to green on an unknown colour, with a warning', () => {
        expect(
            readBannerColor(stripeProduct('Ro/Box', { bannerColor: 'purple' })),
        ).toBe('green')
        expect(warnSpy).toHaveBeenCalledWith(
            expect.stringMatching(/Ro\/Box has bannerColor purple/),
        )
    })
})

describe('readShipDate', () => {
    // A fixed "today" so the past-month warning doesn't depend on when the
    // suite runs.
    const NOW = new Date('2026-12-03T00:00:00Z')
    let warnSpy: ReturnType<typeof vi.spyOn>

    beforeEach(() => {
        warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    })
    afterEach(() => {
        warnSpy.mockRestore()
    })

    it('reads a preorder month', () => {
        expect(
            readShipDate(
                stripeProduct('Ro/Box V2', { shipDate: '2027-03' }),
                'preorder',
                NOW,
            ),
        ).toBe('2027-03')
        expect(warnSpy).not.toHaveBeenCalled()
    })

    it('trims whitespace from the dashboard', () => {
        expect(
            readShipDate(
                stripeProduct('Ro/Box V2', { shipDate: ' 2027-03 ' }),
                'preorder',
                NOW,
            ),
        ).toBe('2027-03')
    })

    it('accepts the current month without warning', () => {
        expect(
            readShipDate(
                stripeProduct('Ro/Box V2', { shipDate: '2026-12' }),
                'preorder',
                NOW,
            ),
        ).toBe('2026-12')
        expect(warnSpy).not.toHaveBeenCalled()
    })

    it('throws when a preorder has no shipDate, naming the product', () => {
        expect(() =>
            readShipDate(stripeProduct('Ro/Box V2'), 'preorder', NOW),
        ).toThrow(/Ro\/Box V2 is a preorder but has no shipDate/)
    })

    it('treats a blank shipDate on a preorder as missing', () => {
        expect(() =>
            readShipDate(
                stripeProduct('Ro/Box V2', { shipDate: '  ' }),
                'preorder',
                NOW,
            ),
        ).toThrow(/has no shipDate/)
    })

    it.each([
        '2027-3',
        '2027-13',
        '2027-00',
        '03-2027',
        '2027-03-15',
        'March 2027',
    ])('throws on the malformed shipDate %s', (shipDate) => {
        expect(() =>
            readShipDate(
                stripeProduct('Ro/Box V2', { shipDate }),
                'preorder',
                NOW,
            ),
        ).toThrow(/Invalid shipDate for product Ro\/Box V2/)
    })

    it('still returns a past month, but warns', () => {
        expect(
            readShipDate(
                stripeProduct('Ro/Box V2', { shipDate: '2026-11' }),
                'preorder',
                NOW,
            ),
        ).toBe('2026-11')
        expect(warnSpy).toHaveBeenCalledWith(
            expect.stringMatching(/Ro\/Box V2 .*2026-11, which has passed/),
        )
    })

    it('warns about the same problem only once per process', () => {
        // A name no other test uses, as the once-only memory is module-wide.
        const product = stripeProduct('Ro/Box Once', { shipDate: '2026-10' })
        readShipDate(product, 'preorder', NOW)
        readShipDate(product, 'preorder', NOW)
        expect(
            warnSpy.mock.calls.filter(([message]: unknown[]) =>
                String(message).includes('Ro/Box Once'),
            ),
        ).toHaveLength(1)
    })

    it('is null for a product that is not a preorder', () => {
        expect(
            readShipDate(stripeProduct('Ro/Box'), 'available', NOW),
        ).toBeNull()
        expect(warnSpy).not.toHaveBeenCalled()
    })

    it('ignores a leftover shipDate on a non-preorder, with a warning', () => {
        expect(
            readShipDate(
                stripeProduct('Ro/Box', { shipDate: '2027-03' }),
                'available',
                NOW,
            ),
        ).toBeNull()
        expect(warnSpy).toHaveBeenCalledWith(
            expect.stringMatching(
                /Ro\/Box has shipDate 2027-03 but status=available/,
            ),
        )
    })

    it('does not validate a leftover shipDate on a non-preorder', () => {
        expect(
            readShipDate(
                stripeProduct('Ro/Box', { shipDate: 'soon' }),
                'not-available',
                NOW,
            ),
        ).toBeNull()
    })
})

describe('readAddonIds', () => {
    it('is empty when addons is absent', () => {
        expect(readAddonIds(stripeProduct('Ro/Box'))).toEqual([])
    })

    it('splits a comma-separated list, trimming and dropping blanks and repeats', () => {
        expect(
            readAddonIds(
                stripeProduct('Ro/Box', {
                    addons: ' prod_toolbox, ,prod_cable,prod_toolbox ',
                }),
            ),
        ).toEqual(['prod_toolbox', 'prod_cable'])
    })
})

function entry(
    id: string,
    {
        kind = 'product',
        addonIds = [],
    }: { kind?: Product['kind']; addonIds?: string[] } = {},
): CatalogEntry {
    return {
        product: {
            name: id,
            internalName: id,
            description: '',
            banner: '',
            bannerColor: 'green',
            price: 1000,
            currency: 'aud',
            priceId: `price_${id}`,
            prices: { aud: 1000 },
            item_id: id,
            kind,
            status: 'available',
            shipDate: null,
            weight: 200,
            packaging: {
                type: 'bag',
                capacity: { small: 1, medium: 3, large: 10 },
            },
            combo: null,
        },
        addonIds,
    }
}

function addonsById(entries: CatalogEntry[]) {
    return Object.fromEntries(
        withAddons(entries).map((product) => [product.item_id, product.addons]),
    )
}

const TOOLBOX = entry('toolbox', { kind: 'addon' })
const CABLE = entry('cable', { kind: 'addon' })

describe('withAddons', () => {
    let warnSpy: ReturnType<typeof vi.spyOn>

    beforeEach(() => {
        warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    })
    afterEach(() => {
        warnSpy.mockRestore()
    })

    it('resolves the add-ons a product lists', () => {
        const result = addonsById([
            TOOLBOX,
            CABLE,
            entry('robox', { addonIds: ['toolbox', 'cable'] }),
        ])
        expect(result.robox).toEqual(['toolbox', 'cable'])
        expect(warnSpy).not.toHaveBeenCalled()
    })

    it('names add-ons by internalName, the key the cart uses', () => {
        const toolbox = entry('prod_toolbox', { kind: 'addon' })
        toolbox.product.internalName = 'toolbox'
        const result = addonsById([
            toolbox,
            entry('robox', { addonIds: ['prod_toolbox'] }),
        ])
        expect(result.robox).toEqual(['toolbox'])
    })

    it('gives products without addons an empty list', () => {
        const result = addonsById([TOOLBOX, entry('spares')])
        expect(result.toolbox).toEqual([])
        expect(result.spares).toEqual([])
    })

    it('drops an id that is not in the catalog, with a warning', () => {
        const result = addonsById([
            entry('robox', { addonIds: ['prod_archived'] }),
        ])
        expect(result.robox).toEqual([])
        expect(warnSpy).toHaveBeenCalledWith(
            expect.stringContaining('prod_archived'),
        )
    })

    it('drops an id that names a product rather than an add-on', () => {
        const result = addonsById([
            entry('spares'),
            entry('robox', { addonIds: ['spares'] }),
        ])
        expect(result.robox).toEqual([])
        expect(warnSpy).toHaveBeenCalledWith(
            expect.stringContaining('not kind=addon'),
        )
    })

    it('ignores addons listed on an add-on', () => {
        const result = addonsById([
            CABLE,
            entry('toolbox', { kind: 'addon', addonIds: ['cable'] }),
        ])
        expect(result.toolbox).toEqual([])
        expect(warnSpy).toHaveBeenCalledWith(
            expect.stringContaining('is an add-on'),
        )
    })
})

describe('readBanner', () => {
    it('writes a blue banner for a pre-order from its shipDate', () => {
        expect(readBanner(stripeProduct('Ro/Box V2'), '2099-03')).toEqual({
            markdown: '**Pre-order:** ships in March 2099.',
            color: 'blue',
        })
    })

    it('keeps a hand-written banner and its colour', () => {
        expect(
            readBanner(
                stripeProduct('Ro/Box V2', {
                    banner: 'Save 5%',
                    bannerColor: 'green',
                }),
                '2099-03',
            ),
        ).toEqual({ markdown: 'Save 5%', color: 'green' })
    })

    it('has no banner for a product with neither', () => {
        expect(readBanner(stripeProduct('Ro/Box'), null)).toEqual({
            markdown: undefined,
            color: 'green',
        })
    })
})
