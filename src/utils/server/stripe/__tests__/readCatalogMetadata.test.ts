import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Stripe } from 'stripe'

import type { Product } from '@/types/shop'
import {
    readAddonIds,
    readKind,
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
            price: 1000,
            currency: 'aud',
            priceId: `price_${id}`,
            prices: { aud: 1000 },
            item_id: id,
            kind,
            status: 'available',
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
