import { twMerge } from 'tailwind-merge'
import { shipsWhen } from '@/features/catalog/utils/formatShipDate'
import type { OrderPreorder } from '../utils/shipDate'

/**
 * The "when does my order ship" line, for the cart and both checkout steps, so
 * the customer reads the same sentence all the way to paying.
 *
 * Plain text, larger than the notes around it, rather than a box: it sits
 * inside a summary that is already a card.
 */
export default function PreorderNotice({
    preorder,
    className,
}: {
    preorder: OrderPreorder | null
    className?: string
}) {
    if (!preorder) return null

    const when = shipsWhen(preorder.shipDate)
    return (
        <p
            className={twMerge(
                'mb-0 text-lg font-semibold leading-snug text-blue',
                className,
            )}
        >
            {preorder.waits
                ? `Your order includes pre-orders, so everything will ship together ${when}.`
                : `Your order ships ${when}.`}
        </p>
    )
}
