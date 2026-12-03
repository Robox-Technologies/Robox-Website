import { SummaryPrimaryAction } from '@/components/shop/summary/SummaryCard'
import { formatShipDate } from '@/features/catalog/utils/formatShipDate'

export default function CartSummaryFooter({
    shipDate,
    waits,
}: {
    /** When the order ships (`YYYY-MM`), or `null` if it has no pre-orders. */
    shipDate: string | null
    /** Whether in-stock items are being held back for the pre-orders. */
    waits: boolean
}) {
    return (
        <div className="mt-auto pt-6">
            <div className="flex flex-col gap-4">
                
                <p className="mb-0 text-sm text-gray-600">
                    Shipping calculated at checkout.
                </p>
                {/* Prices are AUD; Stripe converts at checkout via Adaptive
                    Pricing. The storefront can't show the converted figure
                    because that rate is only fixed once a session exists. */}
                <p className="mb-0 text-sm text-gray-600">
                    Prices in AUD - pay in your local currency at checkout!
                </p>
                <p className="mb-0 text-sm text-gray-600">
                    Bulk order? Please email us at{' '}
                    <a
                        href="mailto:hello@robox.com.au"
                        className="font-semibold text-blue hover:underline"
                    >
                        hello@robox.com.au
                    </a>{' '}
                    for invoicing.
                </p>
                {shipDate ? (
                    // Beside the checkout button, so it's read before paying.
                    // Plain text, larger than the notes below it, rather than a
                    // box: the summary is already a card.
                    <p className="mb-0 text-lg font-semibold leading-snug text-blue">
                        {waits
                            ? `Your order includes pre-orders, so everything will ship together in ${formatShipDate(shipDate)}.`
                            : `Your order ships in ${formatShipDate(shipDate)}.`}
                    </p>
                ) : null}
                <SummaryPrimaryAction href="/shop/checkout">
                    Proceed to Checkout
                </SummaryPrimaryAction>
                <a
                    href="/shop"
                    className="text-center text-base font-semibold text-gray hover:underline"
                >
                    Continue Shopping
                </a>
            </div>
        </div>
    )
}
