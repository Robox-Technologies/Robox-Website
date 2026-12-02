import { cartItems } from '@/state/cartStore'
import {
    reconcileCart,
    removeFromCart,
    setCartQuantity,
} from '@/state/cartActions'
import { useStore } from '@nanostores/react'
import { useEffect } from 'react'
import type { Product } from '@/types/shop'
import type { CartEntry } from '../cart/types/cart'
import { clampQuantity } from '../cart/utils/quantity'
import { addonLines } from '../cart/utils/addons'

export function useCartEntries(products: Product[]) {
    const currentCart = useStore(cartItems)

    // A saved cart can predate the catalog it's now shown against, so bring
    // its add-ons back within the rules before anything is shown or checked out.
    useEffect(() => {
        reconcileCart(products)
    }, [products])

    const entries: CartEntry[] = Object.entries(currentCart).flatMap(
        ([productId, { quantity }]) => {
            const product = products.find(
                ({ internalName }) => internalName === productId,
            )
            if (!product) {
                return []
            }

            const safeQuantity = clampQuantity(Number(quantity || 0))
            if (safeQuantity === 0) {
                return []
            }

            return [
                {
                    product,
                    quantity: safeQuantity,
                },
            ]
        },
    )

    const addons = addonLines(currentCart, products)

    // `setCartQuantity` does its own clamping, and treats 0 as a removal.
    const updateQuantity = (productId: string, nextValue: number) => {
        setCartQuantity(productId, nextValue, products)
    }

    const removeItem = (productId: string) => {
        removeFromCart(productId, products)
    }

    return {
        entries,
        addons,
        updateQuantity,
        removeItem,
    }
}
