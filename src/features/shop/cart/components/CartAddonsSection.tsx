import CartItemRow from './CartItemRow'
import type { AddonLine } from '../utils/addons'

/**
 * Every add-on the cart's robots allow, including ones not added yet, which
 * show at 0 so the customer can add them here. Stepping a line down to 0
 * takes it out of the cart but keeps the row, as the robots still allow it.
 */
export default function CartAddonsSection({
    addons,
    imageSrcById,
    onInputChange,
    onRemove,
}: {
    addons: AddonLine[]
    imageSrcById: Record<string, string>
    onInputChange: (productId: string, value: number) => void
    onRemove: (productId: string) => void
}) {
    if (addons.length === 0) {
        return null
    }

    return (
        <section>
            <h2 className="mt-0 mb-8 text-[25px] font-medium">Add-ons</h2>
            <div className="flex flex-col gap-8">
                {addons.map(({ product, quantity, max }) => (
                    <CartItemRow
                        key={product.internalName}
                        item={product}
                        quantity={quantity}
                        imageSrc={imageSrcById[product.internalName]}
                        quantityNote={`One per robot, up to ${max}`}
                        description={product.description || undefined}
                        min={0}
                        max={max}
                        onInputChange={(value) =>
                            onInputChange(product.internalName, value)
                        }
                        onRemove={() => onRemove(product.internalName)}
                    />
                ))}
            </div>
        </section>
    )
}
