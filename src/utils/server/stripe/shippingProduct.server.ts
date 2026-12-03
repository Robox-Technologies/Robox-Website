import { stripeAPI } from './index.server'
import {
    SHIPPING_LINE_ITEM_NAME,
    SHIPPING_PRODUCT_MARKER,
} from '@/features/shop/checkout/utils/shippingLineItem'

/**
 * The Stripe Product postage is billed through, found by its marker metadata. Inline
 * `product_data` would mint a new Product on every checkout.
 *
 * Read-only on purpose: the server's restricted key has Products: Read, not Write, so a
 * leaked key can't edit the catalogue. The product is created (or renamed back) once with
 * `node scripts/stripe-setup-shipping-product.mjs`, run from a laptop with a full key.
 */
let cachedProductId: string | null = null

export async function resolveShippingProductId(): Promise<string> {
    if (cachedProductId) return cachedProductId

    // `products.search` is eventually consistent, but the product is made once at setup.
    const existing = await stripeAPI.products.search({
        query: `metadata['${SHIPPING_PRODUCT_MARKER.key}']:'${SHIPPING_PRODUCT_MARKER.value}'`,
        limit: 1,
    })

    const found = existing.data[0]
    if (!found) {
        throw new Error(
            `[shipping-product] no Stripe product with metadata ${SHIPPING_PRODUCT_MARKER.key}=${SHIPPING_PRODUCT_MARKER.value}. ` +
                'Run `node scripts/stripe-setup-shipping-product.mjs` once with a full-access key.',
        )
    }

    if (found.name !== SHIPPING_LINE_ITEM_NAME) {
        // The browser summary matches postage on the name. The server can't fix it (no
        // write access), so say loudly how to.
        console.error(
            `[shipping-product] ${found.id} is named "${found.name}", but the checkout summary matches on "${SHIPPING_LINE_ITEM_NAME}". ` +
                'Rename it in the dashboard or re-run scripts/stripe-setup-shipping-product.mjs.',
        )
    }

    cachedProductId = found.id
    return found.id
}
