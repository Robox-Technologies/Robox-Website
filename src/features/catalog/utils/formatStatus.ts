import type { Product } from '@/types/shop'
import { formatShipDate, hasShipDatePassed } from './formatShipDate'

export function formatStatus(
    product: Pick<Product, 'status' | 'shipDate'>,
    now: Date = new Date(),
): {
    text: string
    color: string
} {
    switch (product.status) {
        case 'available':
            return {
                text: 'Available for Purchase',
                color: 'text-[#4AA21E] text-lg',
            }
        case 'preorder':
            return {
                text: preorderText(product, now),
                color: 'text-blue text-lg',
            }
        case 'not-available':
            return {
                text: 'Not Available',
                color: 'text-[#df1b41] text-lg',
            }
    }
}

function preorderText(
    { shipDate }: Pick<Product, 'shipDate'>,
    now: Date,
): string {
    // The catalog never lets a pre-order through without a date; the
    // fallback is only for the type.
    if (!shipDate) return 'Pre-order'
    if (hasShipDatePassed(shipDate, now)) return 'Pre-order · Shipping soon'
    return `Pre-order · Ships ${formatShipDate(shipDate)}`
}
