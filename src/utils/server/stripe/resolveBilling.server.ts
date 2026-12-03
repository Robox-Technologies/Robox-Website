import type { Stripe } from 'stripe'

import { readPaymentMethod } from '@/utils/server/stripe/readPayment.server'
import { titleCase } from '@/utils/titleCase'
import iso3311a2 from 'iso-3166-1-alpha-2'

export interface ResolvedBilling {
    /** Customer name, or null if no source has one. */
    name: string | null
    /** Newline-separated delivery address. */
    address: string
    /** Newline-separated payment-method details. */
    billing: string
}

function formatAddress(address: Stripe.Address | null | undefined): string {
    if (!address) return ''

    const lines: string[] = []

    if (address.line1) lines.push(address.line1)
    if (address.line2) lines.push(address.line2)

    const cityStateZip = [address.city, address.state, address.postal_code]
        .filter(Boolean)
        .join(' ')
    if (cityStateZip) lines.push(cityStateZip)

    if (address.country) {
        const countryName = iso3311a2.getCountry(address.country)
        if (countryName) lines.push(countryName)
    }

    return lines.join('\n')
}

/**
 * The charge's payment-method details share the per-type field names `readPaymentMethod`
 * reads (`card.brand`, `card.last4`, `au_becs_debit.last4`, ...), so they go through it as is.
 * Fields a PaymentMethod has but a charge doesn't (e.g. `link.email`) just come back empty.
 */
function readChargePaymentMethod(
    details: Stripe.Charge.PaymentMethodDetails,
): ReturnType<typeof readPaymentMethod> {
    return readPaymentMethod(details as unknown as Stripe.PaymentMethod)
}

/**
 * Customer name, delivery address and payment-method details for the order emails, taken
 * from the webhook's charge rather than fetched: the server's restricted Stripe key has no
 * PaymentIntents, PaymentMethods or Customers access. The address is the charge's
 * `shipping`, copied from the PaymentIntent's, which is the authoritative copy (the session
 * never collects one).
 */
export function resolveBilling(
    session: Stripe.Checkout.Session,
    charge: Stripe.Charge,
): ResolvedBilling {
    const billingDetails = charge.billing_details
    const collectedShipping = session.collected_information?.shipping_details

    const name =
        charge.shipping?.name ||
        collectedShipping?.name ||
        session.customer_details?.name ||
        billingDetails?.name ||
        null

    const address = formatAddress(
        charge.shipping?.address ??
            collectedShipping?.address ??
            billingDetails?.address,
    )

    const billingLines: string[] = []

    if (charge.payment_method_details) {
        const paymentType = readChargePaymentMethod(
            charge.payment_method_details,
        )

        if (paymentType.name) billingLines.push(titleCase(paymentType.name))
        if (paymentType.userID) billingLines.push(paymentType.userID)
        if (paymentType.last4) {
            billingLines.push(`Ending in ••••${paymentType.last4}`)
        }
        if (paymentType.exp_month && paymentType.exp_year) {
            billingLines.push(
                `Expires on ${paymentType.exp_month}/${paymentType.exp_year % 1000}`,
            )
        }
    }

    return { name, address, billing: billingLines.join('\n') }
}

/**
 * Where a declined attempt's name, address and payment method are kept until the session
 * expires (see the webhook). Session metadata, because the server's key can write Checkout
 * Sessions but can't read charges back later.
 */
export const DECLINED_BILLING_KEY = 'declinedBilling'

/** Stripe caps a metadata value at 500 characters. */
const METADATA_VALUE_LIMIT = 500

/** `ResolvedBilling` as a metadata value; the address is dropped first if it won't fit. */
export function serializeBilling(billing: ResolvedBilling): string {
    const full = JSON.stringify(billing)
    if (full.length <= METADATA_VALUE_LIMIT) return full
    const withoutAddress = JSON.stringify({ ...billing, address: '' })
    return withoutAddress.length <= METADATA_VALUE_LIMIT
        ? withoutAddress
        : JSON.stringify({ name: null, address: '', billing: '' })
}

/** Reads back what `serializeBilling` stored, or null if there's nothing usable. */
export function parseBilling(
    value: string | null | undefined,
): ResolvedBilling | null {
    if (!value) return null
    try {
        const parsed = JSON.parse(value) as Partial<ResolvedBilling>
        return {
            name: typeof parsed.name === 'string' ? parsed.name : null,
            address: typeof parsed.address === 'string' ? parsed.address : '',
            billing: typeof parsed.billing === 'string' ? parsed.billing : '',
        }
    } catch {
        return null
    }
}
