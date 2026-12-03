import { formatPrice } from '@/utils/formatPrice'
import type { Product } from '@/types/shop'

/**
 * One checkbox per add-on the product offers, unticked so nothing is chosen
 * for the customer. Ticking one adds an add-on for every robot being added,
 * so the count follows the quantity; a different number can be set in the
 * cart.
 */
export default function AddonPicker({
    addons,
    selected,
    count,
    onToggle,
}: {
    addons: Product[]
    selected: Record<string, boolean>
    /** How many of each add-on a tick adds: one per robot. */
    count: number
    onToggle: (addon: string, checked: boolean) => void
}) {
    return (
        <div className="flex flex-col gap-3">
            {addons.map((addon) => {
                const id = `addon-${addon.internalName}`
                return (
                    <div
                        key={addon.internalName}
                        className="flex items-start gap-2"
                    >
                        <input
                            type="checkbox"
                            id={id}
                            checked={selected[addon.internalName] ?? false}
                            onChange={(event) =>
                                onToggle(
                                    addon.internalName,
                                    event.currentTarget.checked,
                                )
                            }
                            className="mt-1.5 h-4 w-4 shrink-0"
                        />
                        <label htmlFor={id} className="flex flex-col">
                            <span className="text-lg">
                                Add a {addon.name} for each robot{' '}
                                <span className="font-bold">
                                    +{formatPrice(addon.price * count)}
                                </span>
                            </span>
                            {addon.description ? (
                                <span className="text-sm">
                                    {addon.description}
                                </span>
                            ) : null}
                        </label>
                    </div>
                )
            })}
        </div>
    )
}
