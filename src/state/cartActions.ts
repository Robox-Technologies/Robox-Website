import { cartItems } from './cartStore'
import { clampQuantity, toQuantity } from '@/features/shop/cart/utils/quantity'
import {
    findAddonExcess,
    reconcileAddons,
    type AddonExcess,
} from '@/features/shop/cart/utils/addons'
import { toast } from '@/libs/ui/toast'
import type { CartItems } from '@/features/shop/cart/types/cart'
import type { Product } from '@/types/shop'

/**
 * Every cart change goes through here, so add-ons can never be left holding
 * more than the cart's products allow - lowering or removing a product brings
 * its add-ons down with it, and the customer is told.
 */
function commit(next: CartItems, products: Product[]) {
    const excess = findAddonExcess(next, products)
    const reconciled = reconcileAddons(next, products)

    if (reconciled !== cartItems.get()) {
        cartItems.set(reconciled)
    }
    notifyAddonExcess(excess, products)
}

function notifyAddonExcess(excess: AddonExcess[], products: Product[]) {
    for (const { addon, max } of excess) {
        const name =
            products.find(({ internalName }) => internalName === addon)?.name ??
            addon

        if (max === 0) {
            const offeredBy = products
                .filter((product) => product.addons.includes(addon))
                .map((product) => product.name)
            toast.informative({
                title: `${name} removed`,
                message:
                    offeredBy.length > 0
                        ? `${name} can only be bought with ${offeredBy.join(' or ')}.`
                        : `${name} can't be bought on its own.`,
            })
        } else {
            toast.informative({
                title: `${name} reduced to ${max}`,
                message: `You can have one ${name} for each product it goes with.`,
            })
        }
    }
}

/**
 * Adds every line in one write, so a product and the add-ons chosen with it
 * are checked against the add-on rules together: the add-ons count the
 * product being added, and anything already in the cart.
 */
export function addToCart(
    lines: { productId: string; quantity: number }[],
    products: Product[],
) {
    const next = { ...cartItems.get() }

    for (const { productId, quantity } of lines) {
        const nextQuantity = clampQuantity(
            (next[productId]?.quantity || 0) + toQuantity(quantity),
            { min: 0 },
        )
        if (nextQuantity === 0) {
            delete next[productId]
        } else {
            next[productId] = { quantity: nextQuantity }
        }
    }

    commit(next, products)
}

export function setCartQuantity(
    productId: string,
    quantity: number,
    products: Product[],
) {
    // Down to 0 rather than a line's usual 1, so an add-on stepped down to
    // nothing leaves the cart.
    const nextQuantity = clampQuantity(quantity, { min: 0 })
    if (nextQuantity === 0) {
        removeFromCart(productId, products)
        return
    }

    commit(
        { ...cartItems.get(), [productId]: { quantity: nextQuantity } },
        products,
    )
}

export function removeFromCart(productId: string, products: Product[]) {
    const next = { ...cartItems.get() }
    delete next[productId]
    commit(next, products)
}

/**
 * Brings a cart that was saved before the catalog changed - a product gone
 * unavailable, or a cart from before an add-on rule existed - back within the
 * add-on rules.
 */
export function reconcileCart(products: Product[]) {
    commit(cartItems.get(), products)
}

export function clearCart() {
    cartItems.set({})
}
