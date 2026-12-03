export type SummaryItem = {
    id: string
    name: string
    quantity: number
    /** The line's price, already formatted. */
    amount: string
}

/**
 * What is being bought, one line per product - "Ro/Box × 2" - above the
 * figures, so the totals on the checkout steps are never the only record of
 * the order (add-ons especially are easy to lose track of).
 */
export default function CheckoutSummaryItems({
    items,
}: {
    items: SummaryItem[]
}) {
    if (items.length === 0) return null

    return (
        <ul className="m-0 flex list-none flex-col gap-2 border-b border-gray-200 p-0 pb-4">
            {items.map((item) => (
                <li
                    key={item.id}
                    className="m-0 flex items-baseline justify-between gap-4 text-base text-gray-700"
                >
                    <span>
                        {item.name} × {item.quantity}
                    </span>
                    <span className="shrink-0">{item.amount}</span>
                </li>
            ))}
        </ul>
    )
}
