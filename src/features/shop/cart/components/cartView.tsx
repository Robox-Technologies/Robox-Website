import CartEmptyState from './cartEmptyState'
import CartItemsSection from './CartItemsSection'
import CartAddonsSection from './CartAddonsSection'
import SummaryCard from '@/components/shop/summary/SummaryCard'
import SummaryLineList from '@/components/shop/summary/SummaryLineList'
import { useCartEntries } from '../../hooks/useCartEntries'
import { useCartTotals } from '../../hooks/useCartTotals'
import type { Product } from '@/types/shop'
import CartSummaryFooter from './CartSummaryFooter'
import { orderShipDate } from '../utils/shipDate'

export default function CartView({
    products,
    imageSrcById,
}: {
    products: Product[]
    imageSrcById: Record<string, string>
}) {
    const { entries, addons, updateQuantity, removeItem } =
        useCartEntries(products)
    const subtotalCents = useCartTotals(products)
    const showSummaryContent = entries.length > 0
    // The original lists preorder items under their own heading so it's clear
    // which part of the order ships later. Add-ons get a section of their own.
    const productEntries = entries.filter(
        ({ product }) => product.kind === 'product',
    )
    const availableEntries = productEntries.filter(
        ({ product }) => product.status !== 'preorder',
    )
    const preorderEntries = productEntries.filter(
        ({ product }) => product.status === 'preorder',
    )
    // Subtotal only: postage depends on the address, so a "Total" here would
    // just repeat the subtotal and understate the order. The footer says
    // shipping is added at checkout, where the real total first exists.
    const summaryLines = [
        {
            id: 'subtotal',
            label: 'Subtotal',
            amountCents: subtotalCents,
        },
    ]

    // An empty cart replaces the whole two-column layout in the original,
    // rather than sitting beside a summary with nothing to summarise.
    if (!showSummaryContent) {
        return <CartEmptyState />
    }

    return (
        // `#main-content`: a row that stacks below 900px, with the item list
        // growing and the summary a fixed column beside it. The list itself
        // carries no card chrome in the original — each row provides its own.
        <div className="flex flex-col gap-[50px] min-[1200px]:flex-row min-[1200px]:items-start">
            <div className="flex w-full flex-1 flex-col gap-8">
                <CartItemsSection
                    items={availableEntries}
                    imageSrcById={imageSrcById}
                    onInputChange={updateQuantity}
                    onRemove={removeItem}
                />
                <CartItemsSection
                    title="Pre-orders"
                    items={preorderEntries}
                    imageSrcById={imageSrcById}
                    onInputChange={updateQuantity}
                    onRemove={removeItem}
                />
                <CartAddonsSection
                    addons={addons}
                    imageSrcById={imageSrcById}
                    onInputChange={updateQuantity}
                    onRemove={removeItem}
                />
            </div>

            <div className="w-full min-[1200px]:w-96 min-[1200px]:shrink-0">
                <SummaryCard title="Order Summary" className="w-full">
                    <SummaryLineList lines={summaryLines} />
                    <CartSummaryFooter
                        shipDate={orderShipDate(
                            entries.map(({ product }) => product),
                        )}
                        // Anything not on pre-order, add-ons included, is
                        // being held back for the pre-orders.
                        waits={entries.some(
                            ({ product }) => product.status !== 'preorder',
                        )}
                    />
                </SummaryCard>
            </div>
        </div>
    )
}
