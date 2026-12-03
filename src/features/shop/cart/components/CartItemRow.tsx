import AddQuantity from '@/components/shop/purchase/AddQuantity'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faTrash } from '@fortawesome/free-solid-svg-icons'
import { formatPrice } from '@/utils/formatPrice'
import { formatStatus } from '@/features/catalog/utils/formatStatus'
import type { Product } from '@/types/shop'
import { twMerge } from 'tailwind-merge'

/**
 * Mirrors the original's `.cart-item`: a 100px-tall row of thumbnail, then a
 * name / line-total / unit-price stack, with the delete button and the quantity
 * stepper pinned to the right edge. The card background is this site's own
 * addition — the original separated rows with a rule instead.
 *
 * The row is at least 100px and grows when a description needs the room,
 * with the thumbnail centred beside it. A row at quantity 0 (an add-on not added yet) hides its bin, as
 * there is nothing to remove.
 */
export default function CartItemRow({
    item,
    quantity,
    imageSrc,
    quantityNote,
    description,
    min,
    max,
    onInputChange,
    onRemove,
}: {
    item: Product
    quantity: number
    imageSrc: string
    /** A short line over the stepper, such as an add-on's allowance. */
    quantityNote?: string
    /** A sentence or two on what the item is, such as what an add-on holds. */
    description?: string
    /** The stepper's bounds; a product line's 1-99 when left out. */
    min?: number
    max?: number
    onInputChange: (value: number) => void
    onRemove: () => void
}) {
    return (
        <div className="rounded-lg border border-black/10 p-4 bg-white">
            <div className="flex min-h-25 flex-row gap-5 max-[600px]:flex-col">
                <img
                    src={imageSrc}
                    // Decorative: the row names the product right beside it.
                    alt=""
                    className="h-25 aspect-video shrink-0 self-center rounded-[5px] object-cover max-[600px]:h-auto max-[600px]:w-full"
                />
                <div className="flex min-w-0 flex-1 flex-row justify-between gap-4">
                    {/* `min-w-0` on both columns: without it each one holds its
                        min-content width and the stepper and bin overhang the
                        card on a phone. */}
                    <div className="flex min-w-0 flex-col items-start justify-between gap-2">
                        <div>
                            <p className="mb-0! text-lg">{item.name}</p>
                            {item.status === 'preorder' ? (
                                <p className="mb-0! text-sm font-semibold text-blue">
                                    {formatStatus(item).text}
                                </p>
                            ) : null}
                            {description ? (
                                <p className="mb-0! text-sm">{description}</p>
                            ) : null}
                        </div>
                        {/* At 0 (an add-on not added yet) a line total would
                            read "AU$0", so the headline is what one costs. */}
                        <p className="mb-0! text-3xl font-bold">
                            {formatPrice(
                                quantity === 0
                                    ? item.price
                                    : item.price * quantity,
                            )}
                        </p>
                        <p className="mb-0! text-sm">
                            {quantity === 0
                                ? 'each'
                                : `${formatPrice(item.price)}/each`}
                        </p>
                    </div>

                    <div className="flex min-w-0 flex-col items-end justify-between gap-6">
                        <button
                            type="button"
                            aria-label={`Remove ${item.name} from cart`}
                            className={twMerge(
                                'button-interactive text-red',
                                // `invisible` rather than unmounting, so the
                                // stepper doesn't jump when the line is added.
                                quantity === 0 && 'invisible',
                            )}
                            onClick={onRemove}
                        >
                            <FontAwesomeIcon
                                icon={faTrash}
                                className="text-[25px]"
                            />
                        </button>

                        <div className="flex min-w-0 flex-col items-center gap-1">
                            {quantityNote ? (
                                <p className="mb-0! text-sm text-gray-600">
                                    {quantityNote}
                                </p>
                            ) : null}
                            <AddQuantity
                                quantity={quantity}
                                min={min}
                                max={max}
                                setQuantity={(nextValue) => {
                                    const resolvedValue =
                                        typeof nextValue === 'function'
                                            ? nextValue(quantity)
                                            : nextValue
                                    onInputChange(resolvedValue)
                                }}
                            />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
