import CheckoutSummaryRow from './CheckoutSummaryRow'
import { formatPrice } from '@/utils/formatPrice'

/**
 * The summary before a Checkout Session exists - a preview of what the order
 * will cost, from our own quote.
 *
 * There is no voucher field here on purpose: a code is applied against the
 * session, which only exists on the payment step. Showing one earlier would
 * mean computing a discount ourselves, and that is exactly the disagreement
 * with Stripe's arithmetic this migration removes.
 */
function describeShipping({
    shippingCents,
    shippingLoading,
    shippingError,
}: {
    shippingCents: number | null
    shippingLoading: boolean
    shippingError: string | null
}): string {
    // The full error sits beside the address form; repeating it here
    // squeezed a sentence from Australia Post into a narrow figure column.
    if (shippingError) return 'Unavailable'
    if (shippingLoading) return 'Calculating...'
    if (shippingCents === null) return 'Enter your address'
    return formatPrice(shippingCents, true)
}

export default function CheckoutSummaryBody({
    subtotalCents,
    shippingCents,
    shippingLoading,
    shippingError,
    shippingLabel,
}: {
    subtotalCents: number
    shippingCents: number | null
    shippingLoading: boolean
    shippingError: string | null
    /** The chosen service, e.g. "Express shipping", once one is priced. */
    shippingLabel?: string | null
}) {
    return (
        <div className="flex flex-1 flex-col gap-4">
            <CheckoutSummaryRow
                label="Subtotal"
                value={formatPrice(subtotalCents, true)}
            />
            <CheckoutSummaryRow
                label={shippingLabel ?? 'Shipping'}
                value={describeShipping({
                    shippingCents,
                    shippingLoading,
                    shippingError,
                })}
            />

            {/* No total until postage is known: subtotal alone would be a
                "total" the customer can't actually pay. */}
            {shippingCents !== null && !shippingLoading && !shippingError ? (
                <div className="mt-auto">
                    <hr className="mb-4 border-t border-gray-200" />
                    <CheckoutSummaryRow
                        label="Total"
                        value={formatPrice(subtotalCents + shippingCents, true)}
                        emphasized
                    />
                </div>
            ) : null}
        </div>
    )
}
