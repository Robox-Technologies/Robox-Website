import { useState } from 'react'
import AddToCartButton from './AddToCartButton'
import AddonPicker from './AddonPicker'
import type { Product } from '@/types/shop'
import AddQuantity from './AddQuantity'
import { formatPrice } from '@/utils/formatPrice'
import { addToCart } from '@/state/cartActions'
import { toast } from '@/libs/ui/toast'
import { productCount } from '@/features/shop/cart/utils/addons'
import { CART_MAX_QUANTITY } from '@/features/shop/cart/utils/quantity'

type Line = { product: Product; quantity: number }

// Opens `addedToCartDialog.astro`, rendered beside this island on the product page.
export default function ProductPurchase({
    product,
    products,
}: {
    product: Product
    /** The whole catalog, which adding to the cart checks add-on rules against. */
    products: Product[]
}) {
    const [quantity, setQuantity] = useState(1)
    const [selectedAddons, setSelectedAddons] = useState<
        Record<string, boolean>
    >({})

    const addons = product.addons.flatMap((name) => {
        const addon = products.find(
            ({ internalName, kind }) =>
                internalName === name && kind === 'addon',
        )
        return addon ? [addon] : []
    })
    // One per robot being added, so a ticked add-on follows the quantity.
    const addonCount = Math.min(
        quantity * productCount(product),
        CART_MAX_QUANTITY,
    )

    const lines: Line[] = [
        { product, quantity },
        ...addons
            .filter((addon) => selectedAddons[addon.internalName])
            .map((addon) => ({ product: addon, quantity: addonCount })),
    ]

    const showAdded = () => {
        const dialog = document.querySelector<HTMLDialogElement>(
            '#added-to-cart-dialog',
        )
        if (!dialog) return
        dialog.querySelector('.addedToCartQuantity')!.textContent =
            String(quantity)
        dialog.querySelector('.addedToCartAddons')!.replaceChildren(
            ...lines.slice(1).map((line) => {
                const row = document.createElement('p')
                row.className = 'text-base'
                row.textContent = `+ ${line.product.name} (Qty: ${line.quantity}), ${formatPrice(line.product.price * line.quantity)}`
                return row
            }),
        )
        dialog.querySelector('.addedToCartTotal')!.textContent = formatPrice(
            lines.reduce(
                (sum, line) => sum + line.product.price * line.quantity,
                0,
            ),
        )
        dialog.showModal()
    }

    const onSubmit = (e: React.SubmitEvent<HTMLFormElement>) => {
        e.preventDefault()
        addToCart(
            lines.map((line) => ({
                productId: line.product.internalName,
                quantity: line.quantity,
            })),
            products,
        )
        showAdded()
        toast.success({
            title: 'Added to Cart',
            message: `Added ${lines
                .map((line) => `${line.quantity} × ${line.product.name}`)
                .join(' and ')} to your cart.`,
            durationMs: 3500,
        })
    }

    return (
        <div className="flex flex-col gap-4">
            <form id="add-to-cart" onSubmit={onSubmit}>
                <AddQuantity quantity={quantity} setQuantity={setQuantity} />
            </form>
            {addons.length > 0 ? (
                <AddonPicker
                    addons={addons}
                    selected={selectedAddons}
                    count={addonCount}
                    onToggle={(addon, checked) =>
                        setSelectedAddons((previous) => ({
                            ...previous,
                            [addon]: checked,
                        }))
                    }
                />
            ) : null}
            <AddToCartButton
                label={product.status === 'preorder' ? 'Pre-order' : undefined}
                type="submit"
                form="add-to-cart"
            />
        </div>
    )
}
