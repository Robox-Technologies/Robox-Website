import { describe, expect, it } from 'vitest'

import type { Product } from '@/types/shop'
import type { CartItems } from '../../types/cart'
import {
    addonAllowances,
    addonLines,
    findAddonExcess,
    reconcileAddons,
    productCount,
} from '../addons'

function product(
    internalName: string,
    overrides: Partial<Product> = {},
): Product {
    return {
        name: internalName,
        internalName,
        description: '',
        banner: '',
        bannerColor: 'green',
        price: 1000,
        currency: 'aud',
        priceId: `price_${internalName}`,
        prices: { aud: 1000 },
        item_id: `prod_${internalName}`,
        kind: 'product',
        addons: [],
        status: 'available',
        shipDate: null,
        weight: 200,
        packaging: {
            type: 'bag',
            capacity: { small: 1, medium: 3, large: 10 },
        },
        combo: null,
        ...overrides,
    }
}

const TOOLBOX = product('toolbox', { kind: 'addon' })
const CABLE = product('cable', { kind: 'addon' })
const ROBOX = product('robox', { addons: ['toolbox'] })
const TEN_PACK = product('robox-10-pack', {
    addons: ['toolbox'],
    combo: { prod_robox: 10 },
})
const SPARES = product('spares')
const CATALOG = [TOOLBOX, CABLE, ROBOX, TEN_PACK, SPARES]

function cart(lines: Record<string, number>): CartItems {
    return Object.fromEntries(
        Object.entries(lines).map(([key, quantity]) => [key, { quantity }]),
    )
}

describe('productCount', () => {
    it('counts a product as one', () => {
        expect(productCount(ROBOX)).toBe(1)
    })

    it('counts a bundle as everything its combo holds', () => {
        expect(productCount(TEN_PACK)).toBe(10)
        expect(productCount(product('mixed', { combo: { a: 2, b: 3 } }))).toBe(
            5,
        )
    })
})

describe('addonAllowances', () => {
    it('sums products across every line that offers the add-on', () => {
        expect(
            addonAllowances(cart({ robox: 2, 'robox-10-pack': 1 }), CATALOG),
        ).toEqual({ toolbox: 12 })
    })

    it('ignores products that do not offer the add-on', () => {
        expect(addonAllowances(cart({ robox: 1, spares: 5 }), CATALOG)).toEqual(
            { toolbox: 1 },
        )
    })

    it('keeps add-ons apart when a product offers several', () => {
        const robox = product('robox', { addons: ['toolbox', 'cable'] })
        expect(
            addonAllowances(cart({ robox: 3 }), [TOOLBOX, CABLE, robox]),
        ).toEqual({ toolbox: 3, cable: 3 })
    })

    it('does not count an unavailable product', () => {
        const unavailable = { ...ROBOX, status: 'not-available' as const }
        expect(
            addonAllowances(cart({ robox: 2 }), [TOOLBOX, unavailable]),
        ).toEqual({})
    })

    it('does count a preorder product', () => {
        const preorder = {
            ...ROBOX,
            status: 'preorder' as const,
            shipDate: '2027-03',
        }
        expect(
            addonAllowances(cart({ robox: 2 }), [TOOLBOX, preorder]),
        ).toEqual({ toolbox: 2 })
    })

    it('ignores cart keys that are not in the catalog', () => {
        expect(addonAllowances(cart({ retired: 4 }), CATALOG)).toEqual({})
    })
})

describe('findAddonExcess', () => {
    it('is empty for a valid cart', () => {
        expect(
            findAddonExcess(cart({ robox: 2, toolbox: 2 }), CATALOG),
        ).toEqual([])
    })

    it('reports an add-on over its allowance', () => {
        expect(
            findAddonExcess(cart({ robox: 2, toolbox: 5 }), CATALOG),
        ).toEqual([{ addon: 'toolbox', quantity: 5, max: 2 }])
    })

    it('reports an add-on with no product offering it as max 0', () => {
        expect(findAddonExcess(cart({ toolbox: 1 }), CATALOG)).toEqual([
            { addon: 'toolbox', quantity: 1, max: 0 },
        ])
    })

    it('caps an add-on at the per-line cart cap, not the product count', () => {
        expect(
            findAddonExcess(
                cart({ 'robox-10-pack': 10, toolbox: 100 }),
                CATALOG,
            ),
        ).toEqual([{ addon: 'toolbox', quantity: 100, max: 99 }])
    })

    it('never reports a product line, however many there are', () => {
        expect(findAddonExcess(cart({ robox: 99 }), CATALOG)).toEqual([])
    })
})

describe('reconcileAddons', () => {
    it('returns the same cart when nothing needs changing', () => {
        const valid = cart({ robox: 2, toolbox: 1 })
        expect(reconcileAddons(valid, CATALOG)).toBe(valid)
    })

    it('clamps an add-on down when a product is reduced', () => {
        expect(
            reconcileAddons(cart({ robox: 3, toolbox: 12 }), CATALOG),
        ).toEqual(cart({ robox: 3, toolbox: 3 }))
    })

    it('removes an add-on once the last product offering it is gone', () => {
        expect(
            reconcileAddons(cart({ spares: 1, toolbox: 2 }), CATALOG),
        ).toEqual(cart({ spares: 1 }))
    })

    it('does not modify the cart it was given', () => {
        const original = cart({ toolbox: 2 })
        reconcileAddons(original, CATALOG)
        expect(original).toEqual(cart({ toolbox: 2 }))
    })

    it('leaves an empty cart alone', () => {
        expect(reconcileAddons({}, CATALOG)).toEqual({})
    })
})

describe('addonLines', () => {
    it('offers an add-on at 0 before any has been added', () => {
        expect(
            addonLines(cart({ robox: 2, 'robox-10-pack': 1 }), CATALOG),
        ).toEqual([{ product: TOOLBOX, quantity: 0, max: 12 }])
    })

    it('reads the quantity already in the cart', () => {
        expect(addonLines(cart({ robox: 2, toolbox: 1 }), CATALOG)).toEqual([
            { product: TOOLBOX, quantity: 1, max: 2 },
        ])
    })

    it('caps the max at the per-line cart cap', () => {
        expect(addonLines(cart({ 'robox-10-pack': 10 }), CATALOG)[0].max).toBe(
            99,
        )
    })

    it('never shows more than the max, even for an unreconciled cart', () => {
        expect(
            addonLines(cart({ robox: 1, toolbox: 5 }), CATALOG)[0].quantity,
        ).toBe(1)
    })

    it('lists nothing when no product in the cart offers an add-on', () => {
        expect(addonLines(cart({ spares: 3, toolbox: 1 }), CATALOG)).toEqual([])
    })

    it('lists add-ons in catalog order', () => {
        const robox = product('robox', { addons: ['toolbox', 'cable'] })
        expect(
            addonLines(cart({ robox: 1 }), [CABLE, TOOLBOX, robox]).map(
                ({ product }) => product.internalName,
            ),
        ).toEqual(['cable', 'toolbox'])
    })
})
