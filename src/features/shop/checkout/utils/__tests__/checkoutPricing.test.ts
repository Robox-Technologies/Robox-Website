import { describe, expect, it, vi } from 'vitest'

import type { Product } from '@/types/shop'

const catalog: Product[] = []

vi.mock('@/utils/server/stripe/getAllProducts.server', () => ({
    getAllProducts: async () => catalog,
}))

const { describeCartForHumans, resolveCartEntries } =
    await import('../checkoutPricing.server')

function product(
    internalName: string,
    name: string,
    overrides: Partial<Product> = {},
): Product {
    return {
        name,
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

catalog.push(
    product('toolbox', 'Toolbox', { kind: 'addon' }),
    product('robox', 'Ro/Box', { addons: ['toolbox'] }),
    product('robox-10-pack', 'Ro/Box 10-Pack', {
        addons: ['toolbox'],
        combo: { prod_robox: 10 },
    }),
    product('spares', 'Spares'),
    product('robox-v2', 'Ro/Box V2', {
        status: 'preorder',
        shipDate: '2027-03',
    }),
)

function cart(lines: Record<string, number>) {
    return Object.fromEntries(
        Object.entries(lines).map(([key, quantity]) => [key, { quantity }]),
    )
}

describe('resolveCartEntries add-on rules', () => {
    it('accepts add-ons within what the cart allows', async () => {
        const entries = await resolveCartEntries(
            cart({ robox: 2, 'robox-10-pack': 1, toolbox: 12 }),
        )
        expect(entries.map((entry) => entry.quantity)).toEqual([2, 1, 12])
    })

    it('refuses more of an add-on than the cart allows', async () => {
        await expect(
            resolveCartEntries(cart({ robox: 3, toolbox: 5 })),
        ).rejects.toThrow('Toolbox x 5 exceeds the 3 allowed for this order')
    })

    it('refuses an add-on on its own, naming what it can be bought with', async () => {
        await expect(
            resolveCartEntries(cart({ spares: 1, toolbox: 1 })),
        ).rejects.toThrow(
            'Toolbox can only be bought with Ro/Box or Ro/Box 10-Pack',
        )
    })

    it('counts an add-on sent under both its cart key and its Stripe id', async () => {
        await expect(
            resolveCartEntries(cart({ robox: 1, toolbox: 1, prod_toolbox: 1 })),
        ).rejects.toThrow('Toolbox x 2 exceeds the 1 allowed for this order')
    })

    it('leaves carts without add-ons alone', async () => {
        const entries = await resolveCartEntries(cart({ robox: 50, spares: 3 }))
        expect(entries).toHaveLength(2)
    })
})

describe('resolveCartEntries quantity limit', () => {
    it('accepts the cart limit', async () => {
        const entries = await resolveCartEntries(cart({ spares: 99 }))
        expect(entries[0]?.quantity).toBe(99)
    })

    it('refuses more than the cart limit, pointing at bulk orders', async () => {
        await expect(
            resolveCartEntries(cart({ spares: 5000 })),
        ).rejects.toThrow(
            'Spares x 5000 exceeds the 99 allowed per order. For larger orders, email hello@robox.com.au',
        )
    })

    it('counts a product sent under both its cart key and its Stripe id', async () => {
        await expect(
            resolveCartEntries(cart({ spares: 60, prod_spares: 60 })),
        ).rejects.toThrow('Spares x 120 exceeds the 99 allowed per order')
    })

    it('is a customer error, so the action answers 400', async () => {
        const { CheckoutInputError } = await import('../checkoutPricing.server')
        await expect(
            resolveCartEntries(cart({ spares: 100 })),
        ).rejects.toBeInstanceOf(CheckoutInputError)
    })
})

describe('describeCartForHumans', () => {
    it('marks pre-order lines with the month they ship', async () => {
        expect(
            await describeCartForHumans(cart({ robox: 2, 'robox-v2': 1 })),
        ).toBe('Ro/Box x 2, Ro/Box V2 x 1 (pre-order, ships 2027-03)')
    })
})

describe('checkout input errors', () => {
    it('marks a bad request as the customer’s, so the action answers 400', async () => {
        const { CheckoutInputError } = await import('../checkoutPricing.server')
        await expect(
            resolveCartEntries(cart({ nonsense: 1 })),
        ).rejects.toBeInstanceOf(CheckoutInputError)

        await expect(
            resolveCartEntries(cart({ robox: 1, toolbox: 2 })),
        ).rejects.toBeInstanceOf(CheckoutInputError)
    })
})
