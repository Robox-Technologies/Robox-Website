import { useState, useRef, type Dispatch, type SetStateAction } from 'react'
import AddToCartButton from './AddToCartButton'
import AddonPicker from './AddonPicker'
import Dialog, {
    DialogBody,
    DialogFooter,
    DialogHeader,
} from '@/components/dialog'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faShoppingCart } from '@fortawesome/free-solid-svg-icons'
import type { Product } from '@/types/shop'
import AddQuantity from './AddQuantity'
import { formatPrice } from '@/utils/formatPrice'
import { formatStatus } from '@/features/catalog/utils/formatStatus'
import Button from '@/components/button'
import type { ImageMetadata } from 'astro'
import { addToCart } from '@/state/cartActions'
import { toast } from '@/libs/ui/toast'
import { productCount } from '@/features/shop/cart/utils/addons'
import { CART_MAX_QUANTITY } from '@/features/shop/cart/utils/quantity'

type Line = { product: Product; quantity: number }

export default function ProductCartModal({
    product,
    products,
    image,
}: {
    product: Product
    /** The whole catalog, which adding to the cart checks add-on rules against. */
    products: Product[]
    image: ImageMetadata
}) {
    const [quantity, setQuantity] = useState(1)
    const [selectedAddons, setSelectedAddons] = useState<
        Record<string, boolean>
    >({})
    const dialogRef = useRef<HTMLDialogElement>(null)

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
    const total = lines.reduce(
        (sum, line) => sum + line.product.price * line.quantity,
        0,
    )

    return (
        <Dialog
            ref={dialogRef}
            trigger={(setIsOpen) => (
                <OpenElement
                    buttonLabel={
                        product.status === 'preorder'
                            ? 'Pre-order'
                            : 'Add to Cart'
                    }
                    quantity={quantity}
                    setQuantity={setQuantity}
                    setIsOpen={setIsOpen}
                    lines={lines}
                    products={products}
                    picker={
                        addons.length > 0 ? (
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
                        ) : null
                    }
                />
            )}
        >
            <DialogHeader className="flex-row">
                <FontAwesomeIcon
                    icon={faShoppingCart}
                    className="text-black mr-2"
                />
                <h2 className="mb-0! text-2xl! font-bold">Added to Cart</h2>
            </DialogHeader>
            {/*
             * The image is a thumbnail rather than half the dialog: at half
             * width it squeezed the text column down to a few characters per
             * line on a phone.
             */}
            <DialogBody className="flex flex-row items-center gap-4 p-4">
                <img
                    src={image.src}
                    // Decorative: the heading beside it names the product.
                    alt=""
                    className="aspect-square w-28 shrink-0 rounded-lg object-cover sm:w-40"
                />
                <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
                    <h3 className="mb-0! text-xl! font-semibold sm:text-2xl!">
                        {product.name}
                    </h3>
                    {product.status === 'preorder' && (
                        // Same wording and colour as the shop card and product
                        // page, so it reads as the same promise everywhere.
                        <p className="mb-0! text-blue text-base! font-semibold">
                            {formatStatus(product).text}
                        </p>
                    )}
                    <p className="mb-0! text-black text-base!">
                        Qty: {quantity}
                    </p>
                    <p className="mb-0! text-black text-xl! font-bold sm:text-2xl!">
                        {formatPrice(product.price)}/each
                    </p>
                    {lines.slice(1).map((line) => (
                        <p
                            key={line.product.internalName}
                            className="mb-0! text-black text-base!"
                        >
                            + {line.product.name} (Qty: {line.quantity}),{' '}
                            {formatPrice(line.product.price * line.quantity)}
                        </p>
                    ))}
                    <p className="mb-0! text-black text-base!">
                        Total: {formatPrice(total)}
                    </p>
                </div>
            </DialogBody>
            <DialogFooter className="flex-row items-end gap-4">
                <Button
                    onClick={() => {
                        if (dialogRef && dialogRef.current) {
                            dialogRef.current.close()
                        }
                    }}
                    className="bg-black text-white! ml-auto"
                >
                    Continue Shopping
                </Button>
                <Button href="/shop/cart" className="bg-blue text-white">
                    View Cart
                </Button>
            </DialogFooter>
        </Dialog>
    )
}

function OpenElement({
    buttonLabel,
    quantity,
    setQuantity,
    setIsOpen,
    lines,
    products,
    picker,
}: {
    buttonLabel: string
    quantity: number
    setQuantity: Dispatch<SetStateAction<number>>
    setIsOpen: Dispatch<SetStateAction<boolean>>
    lines: Line[]
    products: Product[]
    picker: React.ReactNode
}) {
    const onSubmit = (e: React.SubmitEvent<HTMLFormElement>) => {
        e.preventDefault()
        addToCart(
            lines.map((line) => ({
                productId: line.product.internalName,
                quantity: line.quantity,
            })),
            products,
        )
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
            {picker}
            <AddToCartButton
                label={buttonLabel}
                type="submit"
                form="add-to-cart"
                setIsOpen={setIsOpen}
            />
        </div>
    )
}
