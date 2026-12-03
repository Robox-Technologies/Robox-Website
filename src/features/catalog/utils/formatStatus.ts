import type { Product } from '@/types/shop'
import { formatShipDate } from './formatShipDate'

export function formatStatus(product: Pick<Product, 'status' | 'shipDate'>): {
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
                // The catalog never lets a pre-order through without a date;
                // the fallback is only for the type.
                text: product.shipDate
                    ? `Pre-order · Ships ${formatShipDate(product.shipDate)}`
                    : 'Pre-order',
                color: 'text-blue text-lg',
            }
        case 'not-available':
            return {
                text: 'Not Available',
                color: 'text-[#df1b41] text-lg',
            }
    }
}
