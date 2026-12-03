import Button from '@/components/button'
import { faMinus, faPlus } from '@fortawesome/free-solid-svg-icons'
import {
    CART_MAX_QUANTITY,
    CART_MIN_QUANTITY,
    clampQuantity,
    decrementQuantity,
    incrementQuantity,
} from '@/features/shop/cart/utils/quantity'
import { twMerge } from 'tailwind-merge'
import type { HTMLAttributes } from 'react'

/**
 * A -/+ quantity stepper. It only edits the number: what that number is for -
 * adding to the cart, or changing a cart line - is up to whoever renders it.
 *
 * Held to `min`-`max` (a cart line's 1-99 by default), with each button
 * disabled once it has nowhere left to go, so a capped quantity reads as capped
 * rather than as a button that does nothing.
 */
export default function AddQuantity({
    quantity,
    setQuantity,
    min = CART_MIN_QUANTITY,
    max = CART_MAX_QUANTITY,
    className,
    ...props
}: HTMLAttributes<HTMLDivElement> & {
    quantity: number
    setQuantity: React.Dispatch<React.SetStateAction<number>>
    min?: number
    max?: number
}) {
    const bounds = { min, max }
    const onChangeHandler = (e: React.ChangeEvent<HTMLInputElement>) => {
        setQuantity(clampQuantity(e.target.value, bounds))
    }
    const increment = () => {
        setQuantity((prev) => incrementQuantity(prev, bounds))
    }
    const decrement = () => {
        setQuantity((prev) => decrementQuantity(prev, bounds))
    }
    return (
        <div
            {...props}
            className={twMerge(
                /*
                 * The original's `.cart-quantity-button` is a flat 200px wide.
                 * Here it also has to survive a 393px-wide cart row, so 200px
                 * is the preferred width and `max-w-full` lets it give ground:
                 * the +/- buttons keep their 30px and the field between them
                 * takes up the slack (see `flex-1 min-w-0` on the input).
                 */
                `flex flex-row items-center gap-0 w-50 max-w-full h-[37px]`,
                className,
            )}
        >
            <Button
                type="button"
                icon={faMinus}
                iconStyle="text-black text-sm"
                className="rounded-l-full! rounded-r-none! bg-white border-2 border-r-0 p-0! w-[30px] border-black flex items-center justify-center h-full"
                aria-label="Decrease quantity"
                disabled={quantity <= min}
                onClick={decrement}
            />
            <input
                type="number"
                className="w-35 min-w-0 flex-1 text-xl text-center text-black border-2 border-black h-full no-spinner"
                value={quantity.toString()}
                min={min}
                max={max}
                onChange={onChangeHandler}
            />
            <Button
                type="button"
                icon={faPlus}
                iconStyle="text-black text-sm"
                className="rounded-r-full! rounded-l-none! bg-white border-2 border-l-0 border-black p-0! w-[30px] flex text-center items-center justify-center h-full"
                aria-label="Increase quantity"
                disabled={quantity >= max}
                onClick={increment}
            />
        </div>
    )
}
