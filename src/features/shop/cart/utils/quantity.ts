export const CART_MIN_QUANTITY = 1
export const CART_MAX_QUANTITY = 99

/**
 * The range a quantity is held to. Defaults to a cart line's 1-99; an add-on
 * can go down to 0 and is capped by what the cart allows.
 */
export type QuantityBounds = {
    min?: number
    max?: number
}

export function toQuantity(value: unknown): number {
    if (typeof value === 'number') {
        return Number.isFinite(value) ? value : 0
    }

    if (typeof value === 'string') {
        const parsed = Number(value)
        return Number.isFinite(parsed) ? parsed : 0
    }

    return 0
}

export function clampQuantity(
    value: unknown,
    { min = CART_MIN_QUANTITY, max = CART_MAX_QUANTITY }: QuantityBounds = {},
): number {
    const quantity = Math.floor(toQuantity(value))
    return Math.min(Math.max(quantity, min), max)
}

export function incrementQuantity(
    value: unknown,
    bounds: QuantityBounds = {},
): number {
    return clampQuantity(toQuantity(value) + 1, bounds)
}

export function decrementQuantity(
    value: unknown,
    bounds: QuantityBounds = {},
): number {
    return clampQuantity(toQuantity(value) - 1, bounds)
}
