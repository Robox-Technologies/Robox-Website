import { SummaryPrimaryAction } from '@/components/shop/summary/SummaryCard'
import PreorderNotice from './PreorderNotice'
import type { OrderPreorder } from '../utils/shipDate'

export default function CartSummaryFooter({
    preorder,
}: {
    preorder: OrderPreorder | null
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
                <PreorderNotice preorder={preorder} />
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
