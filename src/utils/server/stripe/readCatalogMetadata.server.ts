import type { Stripe } from 'stripe'
import type { ProductKind } from '@/types/shop'

const PRODUCT_KINDS: readonly ProductKind[] = ['product', 'addon']

function isProductKind(value: string): value is ProductKind {
    return (PRODUCT_KINDS as readonly string[]).includes(value)
}

/**
 * `kind` is optional and defaults to `product`, so every product that predates
 * add-ons reads as it always has. Anything other than the known kinds throws,
 * which the catalog turns into "skip and log": a typo in the dashboard must not
 * quietly put an add-on on the shop as a standalone product.
 */
export function readKind(product: Stripe.Product): ProductKind {
    const raw = product.metadata.kind?.trim().toLowerCase()
    if (!raw) return 'product'

    if (!isProductKind(raw)) {
        throw new Error(
            `Invalid kind for product ${product.name}: expected "product" or "addon", got ${raw}`,
        )
    }
    return raw
}
