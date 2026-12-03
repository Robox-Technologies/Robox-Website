/** The order the emails render. The delicate part is pulling the postage line back out. */

import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Stripe } from 'stripe'

import { SHIPPING_PRODUCT_MARKER } from '@/features/shop/checkout/utils/shippingLineItem'

const SHIPPING_PRODUCT_ID = 'prod_shipping'

const resolveShippingProductId = vi.fn(async () => SHIPPING_PRODUCT_ID)

vi.mock('@/utils/server/stripe/shippingProduct.server', () => ({
    resolveShippingProductId: () => resolveShippingProductId(),
}))

const { buildEmailOrderData } = await import('../buildEmailOrderData.server')

/** `expandProduct: false` reproduces a session where Stripe returns the product as an id. */
function session({
    expandProduct = true,
}: { expandProduct?: boolean } = {}): Stripe.Checkout.Session {
    const expandedShipping = {
        id: SHIPPING_PRODUCT_ID,
        metadata: {
            [SHIPPING_PRODUCT_MARKER.key]: SHIPPING_PRODUCT_MARKER.value,
        },
    } as unknown as Stripe.Product

    const expandedKit = {
        id: 'prod_kit',
        metadata: {},
    } as unknown as Stripe.Product

    const shippingProduct = expandProduct
        ? expandedShipping
        : SHIPPING_PRODUCT_ID
    const kitProduct = expandProduct ? expandedKit : 'prod_kit'

    return {
        currency: 'aud',
        amount_total: 5190,
        customer_details: { email: 'ada@example.com' },
        line_items: {
            data: [
                {
                    description: 'Ro/Box',
                    quantity: 1,
                    amount_subtotal: 3500,
                    price: { product: kitProduct },
                },
                {
                    description: 'Shipping',
                    quantity: 1,
                    amount_subtotal: 1690,
                    price: { product: shippingProduct },
                },
            ],
        },
        payment_intent: 'pi_123',
        // Recorded on the session at creation; the webhook can't read the intent.
        metadata: { shippingService: 'Express shipping' },
        livemode: true,
    } as unknown as Stripe.Checkout.Session
}

/** Name, address and card: from the webhook's charge, or recorded at a decline. */
const charge = {
    name: 'Ada Lovelace',
    address: '42 Analytical Engine Way\nMelbourne VIC 3000\nAustralia',
    billing: 'Visa\nEnding in ••••4242',
}

beforeEach(() => {
    resolveShippingProductId.mockClear()
})

describe('buildEmailOrderData', () => {
    it('bills postage as the shipping row, not as an item', async () => {
        const data = await buildEmailOrderData(session(), charge)

        expect(data.items).toEqual([
            { name: 'Ro/Box', quantity: 1, subtotal: 'AU$35.00' },
        ])
        expect(data.shipping).toBe('AU$16.90')
        expect(data.shippingMethod).toBe('Express shipping')
        expect(data.total).toBe('AU$51.90')
    })

    it('does the same when the product was not expanded', async () => {
        const data = await buildEmailOrderData(
            session({ expandProduct: false }),
            charge,
        )

        expect(data.items).toEqual([
            { name: 'Ro/Box', quantity: 1, subtotal: 'AU$35.00' },
        ])
        expect(data.shipping).toBe('AU$16.90')
        expect(resolveShippingProductId).toHaveBeenCalled()
    })

    it('does not go looking for the product id when it does not need it', async () => {
        await buildEmailOrderData(session(), charge)
        expect(resolveShippingProductId).not.toHaveBeenCalled()
    })

    it('passes the billing details through', async () => {
        const data = await buildEmailOrderData(session(), charge)
        expect(data.name).toBe('Ada Lovelace')
        expect(data.billing).toBe('Visa\nEnding in ••••4242')
    })

    it('takes the order id from the session', async () => {
        const data = await buildEmailOrderData(session(), charge)
        expect(data.orderId).toBe('pi_123')
    })

    it('marks a sandbox payment', async () => {
        const live = await buildEmailOrderData(session(), charge)
        expect(live.testMode).toBe(false)

        const sandbox = { ...session(), livemode: false }
        expect((await buildEmailOrderData(sandbox, charge)).testMode).toBe(true)
    })
})
