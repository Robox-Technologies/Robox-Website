import { useStore } from '@nanostores/react'
import { useEffect, useRef } from 'react'
import type { Product } from '@/types/shop'
import { useCartTotals } from '@/features/shop/hooks/useCartTotals'
import { checkoutStep } from '../state/checkoutStore'
import CheckoutAddressSection from './address/CheckoutAddressSection'
import CheckoutRow from './CheckoutRow'
import CheckoutPaymentStep from './payment/CheckoutPaymentStep'
import CheckoutStatePanel from './payment/CheckoutStatePanel'
import CheckoutSummaryCard from './summary/CheckoutSummaryCard'

/** Stripe's floor for a charge; below it there is nothing to collect. */
const MINIMUM_CHARGE_CENTS = 50

/**
 * The whole checkout, as one island.
 *
 * It owns both columns rather than the page doing so, because the payment step
 * wraps them in a single `CheckoutElementsProvider` - the summary's totals come
 * from the Checkout Session, and React context cannot cross an island boundary.
 *
 * The empty-cart check sits here because it applies to both steps, and asking
 * for an address before mentioning there is nothing to buy is the wrong order.
 */
export default function CheckoutView({ products }: { products: Product[] }) {
    const step = useStore(checkoutStep)
    const subtotalCents = useCartTotals(products)

    // Each step replaces the other in place, so the page stayed wherever the
    // customer had scrolled to reach its button - the payment step opened at
    // the bottom with its heading off-screen. Not on first render: that's
    // the page load, and the browser owns that scroll.
    const previousStep = useRef(step)
    useEffect(() => {
        if (previousStep.current === step) return
        previousStep.current = step
        window.scrollTo({ top: 0 })
    }, [step])

    if (subtotalCents < MINIMUM_CHARGE_CENTS) {
        return (
            <section className="relative flex w-full flex-1 flex-col min-h-[675px]">
                <CheckoutStatePanel heading="Nothing to check out">
                    Your cart doesn&apos;t have anything to pay for yet. Add a
                    product and come back.
                </CheckoutStatePanel>
            </section>
        )
    }

    if (step === 'payment') {
        return <CheckoutPaymentStep />
    }

    return (
        <CheckoutRow>
            <CheckoutAddressSection products={products} />
            <CheckoutSummaryCard products={products} />
        </CheckoutRow>
    )
}
