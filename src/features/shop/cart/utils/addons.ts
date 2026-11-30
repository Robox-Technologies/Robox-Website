import type { Product } from '@/types/shop'
import type { CartItems } from '../types/cart'
import { CART_MAX_QUANTITY } from './quantity'

/**
 * Add-on rules for a cart, shared by the browser (which clamps) and the server
 * (which refuses), so the two can never disagree about what is allowed.
 *
 * The rule: one of each add-on per product. A product counts as one and a
 * bundle as everything its `combo` holds, and only products that list the
 * add-on in their `addons` count towards it.
 */

export type AddonExcess = {
    /** The add-on's `internalName`, which is also its cart key. */
    addon: string
    quantity: number
    max: number
}

/** How many products one unit is: 1, or everything a bundle's `combo` holds. */
export function productCount(product: Product): number {
    if (!product.combo) return 1
    return Object.values(product.combo).reduce((sum, count) => sum + count, 0)
}

/**
 * How many of each add-on the cart's products allow, keyed by add-on.
 * Unavailable products don't count: checkout would refuse them anyway, and
 * counting them would let a cart hold add-ons for products it can't buy.
 */
export function addonAllowances(
    cart: CartItems,
    products: Product[],
): Record<string, number> {
    const allowances: Record<string, number> = {}

    for (const [key, { quantity }] of Object.entries(cart)) {
        const product = products.find(
            ({ internalName }) => internalName === key,
        )
        if (
            !product ||
            product.kind !== 'product' ||
            product.status === 'not-available'
        ) {
            continue
        }

        const count = quantity * productCount(product)
        for (const addon of product.addons) {
            allowances[addon] = (allowances[addon] ?? 0) + count
        }
    }

    return allowances
}

/**
 * Every add-on line holding more than the cart's products allow. An add-on
 * with no product offering it is the `max: 0` case.
 */
export function findAddonExcess(
    cart: CartItems,
    products: Product[],
): AddonExcess[] {
    const allowances = addonAllowances(cart, products)

    return Object.entries(cart).flatMap(([key, { quantity }]) => {
        const product = products.find(
            ({ internalName }) => internalName === key,
        )
        if (product?.kind !== 'addon') return []

        const max = Math.min(allowances[key] ?? 0, CART_MAX_QUANTITY)
        return quantity > max ? [{ addon: key, quantity, max }] : []
    })
}

/**
 * The cart with every add-on brought within its allowance: clamped down, or
 * removed once nothing allows it. Returns the same cart object when nothing
 * needed changing.
 */
export function reconcileAddons(
    cart: CartItems,
    products: Product[],
): CartItems {
    const excess = findAddonExcess(cart, products)
    if (excess.length === 0) return cart

    const next: CartItems = { ...cart }
    for (const { addon, max } of excess) {
        if (max === 0) {
            delete next[addon]
        } else {
            next[addon] = { quantity: max }
        }
    }
    return next
}
