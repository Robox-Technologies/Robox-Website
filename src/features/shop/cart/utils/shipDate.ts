import type { Product } from '@/types/shop'

/**
 * When an order ships, as `YYYY-MM`, or `null` when nothing in it is a
 * pre-order and it goes out as usual.
 *
 * An order ships as one parcel run, so it waits for its latest pre-order. Shared
 * by the cart (which tells the customer) and checkout (which records it on the
 * payment), so the two can't name different months.
 */
export function orderShipDate(
    products: Pick<Product, 'status' | 'shipDate'>[],
): string | null {
    let latest: string | null = null
    for (const { status, shipDate } of products) {
        if (status !== 'preorder' || !shipDate) continue
        // Zero-padded `YYYY-MM` sorts as a string.
        if (latest === null || shipDate > latest) latest = shipDate
    }
    return latest
}

export type OrderPreorder = {
    /** When the whole order ships, `YYYY-MM`. */
    shipDate: string
    /** Whether an in-stock product is held back to ship with it. */
    waits: boolean
}

/**
 * What the customer needs telling about an order with pre-orders in it, or
 * `null` when it ships as usual.
 */
export function orderPreorder(
    products: Pick<Product, 'status' | 'shipDate' | 'kind'>[],
): OrderPreorder | null {
    const shipDate = orderShipDate(products)
    if (!shipDate) return null
    return {
        shipDate,
        // Add-ons don't count: one packs inside the robot it's bought for
        // (`packagingType=inside`), so it travels with it either way - and
        // telling a customer whose only "in stock" line is a pre-order's own
        // Toolbox that "everything" is waiting read as something held back.
        waits: products.some(
            ({ status, kind }) => kind === 'product' && status !== 'preorder',
        ),
    }
}
