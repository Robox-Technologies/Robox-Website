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
