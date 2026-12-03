/** The shipping product is looked up read-only: the server's Stripe key can't write products. */

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { SHIPPING_LINE_ITEM_NAME } from '@/features/shop/checkout/utils/shippingLineItem'

const search = vi.fn()

vi.mock('../index.server', () => ({
    stripeAPI: {
        // Only `search`: any write would fail against the restricted key, so the mock has none.
        products: {
            search: (...args: unknown[]) => search(...args),
        },
    },
}))

/** The resolver caches module-level, so each case needs a fresh copy of the module. */
async function freshResolver() {
    vi.resetModules()
    const module = await import('../shippingProduct.server')
    return module.resolveShippingProductId
}

beforeEach(() => {
    search.mockReset()
    vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('resolveShippingProductId', () => {
    it('returns a correctly named product', async () => {
        search.mockResolvedValue({
            data: [{ id: 'prod_shipping', name: SHIPPING_LINE_ITEM_NAME }],
        })

        expect(await (await freshResolver())()).toBe('prod_shipping')
        expect(console.error).not.toHaveBeenCalled()
    })

    it('reports a product that drifted in the dashboard, without trying to fix it', async () => {
        search.mockResolvedValue({
            data: [{ id: 'prod_shipping', name: 'Postage & handling' }],
        })

        expect(await (await freshResolver())()).toBe('prod_shipping')
        expect(console.error).toHaveBeenCalledWith(
            expect.stringContaining('stripe-setup-shipping-product'),
        )
    })

    it('fails with the setup command when there is none', async () => {
        search.mockResolvedValue({ data: [] })

        await expect((await freshResolver())()).rejects.toThrow(
            /stripe-setup-shipping-product/,
        )
    })

    it('only looks the product up once', async () => {
        search.mockResolvedValue({
            data: [{ id: 'prod_shipping', name: SHIPPING_LINE_ITEM_NAME }],
        })

        const resolve = await freshResolver()
        await resolve()
        await resolve()

        expect(search).toHaveBeenCalledTimes(1)
    })
})
