import { getAllProducts } from '@/utils/server/stripe/getAllProducts.server'
import type { CartItems } from '@/features/shop/cart/types/cart'
import { findAddonExcess } from '@/features/shop/cart/utils/addons'
import { CART_MAX_QUANTITY } from '@/features/shop/cart/utils/quantity'
import type { Product } from '@/types/shop'
import {
    estimateFor,
    quoteShipmentServices,
    type DeliveryEstimateDays,
    type ShippingServiceId,
} from './auspost.server'
import {
    expandToPackingUnits,
    planShipment,
    type Shipment,
} from './packaging.server'
import { applyShippingSurcharge } from './shippingCost.server'

const MIN_CHARGE_CENTS = 50
const DOMESTIC_COUNTRY_CODE = 'AU'

export type ShippingInfo = {
    country: string
    postcode: string
}

/** One postage choice, priced for this cart and destination. */
export type ShippingOption = {
    id: ShippingServiceId
    label: string
    amountCents: number
    estimateDays: DeliveryEstimateDays
}

export type CheckoutTotals = {
    subtotalCents: number
    /**
     * The cheapest option's postage. The customer picks a service on the
     * payment step, against the Checkout Session - before that there is nothing
     * to have chosen, so totals quote the cheapest and the summary says "from".
     */
    shippingCents: number
    /** Every service Australia Post will carry, cheapest first. */
    shippingOptions: ShippingOption[]
    totalCents: number
    /**
     * What is physically being sent. Recorded on the payment so an Australia
     * Post consignment can be raised from the order without re-deriving it.
     */
    shipment: Shipment | null
}

export type ResolvedEntry = {
    itemId: string
    /** Stripe Price id, so a Checkout Session can name the price rather than an amount. */
    priceId: string
    quantity: number
    unitPriceCents: number
    weight: number
    /** The catalog entry, so packing can read its packaging and combo. */
    product: Product
}

type CartLike = Record<string, number> | CartItems

/**
 * A cart quantity, whatever shape the client sent it in - the store holds
 * `{ quantity }` but older payloads sent a bare number. Anything non-finite
 * becomes 0 and is dropped, so a hand-crafted request can't smuggle in a NaN.
 */
/**
 * A checkout request that can't be priced as sent: an unknown or unavailable
 * product, more of an add-on than the order allows, a missing postcode. The
 * customer's request is at fault, not the server, so the actions report it as
 * a 400 with this message rather than a 500.
 *
 * Its own class rather than Astro's `ActionError` so this module stays free of
 * `astro:actions` and can be unit-tested on its own.
 */
export class CheckoutInputError extends Error {
    override name = 'CheckoutInputError'
}

function readQuantity(value: number | { quantity: number }): number {
    const quantity = typeof value === 'number' ? value : value.quantity
    return Number.isFinite(quantity) ? Math.floor(quantity) : 0
}

function sanitizeCart(
    cart: CartLike,
): Array<{ productKey: string; quantity: number }> {
    return Object.entries(cart)
        .map(([productKey, value]) => ({
            productKey,
            quantity: readQuantity(value),
        }))
        .filter((entry) => entry.quantity > 0)
}

async function resolveEntries(cart: CartLike): Promise<ResolvedEntry[]> {
    const allProducts = await getAllProducts()

    const byInternalName = new Map(
        allProducts.map((product) => [product.internalName, product]),
    )
    const byItemId = new Map(
        allProducts.map((product) => [product.item_id, product]),
    )

    const sanitized = sanitizeCart(cart)
    if (sanitized.length === 0) {
        throw new CheckoutInputError('At least one product is required')
    }

    const entries = sanitized.map(({ productKey, quantity }) => {
        const product =
            byInternalName.get(productKey) ?? byItemId.get(productKey)

        if (!product) {
            throw new CheckoutInputError(`Unknown product ${productKey}`)
        }

        if (product.status === 'not-available') {
            throw new CheckoutInputError(
                `Product ${product.internalName} is unavailable`,
            )
        }

        return {
            itemId: product.item_id,
            priceId: product.priceId,
            quantity,
            unitPriceCents: product.price,
            weight: product.weight,
            product,
        }
    })

    assertQuantitiesAllowed(entries)
    assertAddonsAllowed(entries, allProducts)
    return entries
}

/**
 * Refuses more than the cart's per-line limit of any one product. The cart
 * stepper stops at the same number, so only a hand-crafted request gets here -
 * and without this, one could price thousands of units and have each turned
 * into parcels and Australia Post quotes.
 *
 * Totalled per product rather than per line, so the same product sent under
 * both its cart key and its Stripe id can't get twice the limit.
 */
function assertQuantitiesAllowed(entries: ResolvedEntry[]) {
    const totals = new Map<string, { product: Product; quantity: number }>()
    for (const { product, quantity } of entries) {
        const total = totals.get(product.item_id)
        totals.set(product.item_id, {
            product,
            quantity: (total?.quantity ?? 0) + quantity,
        })
    }

    for (const { product, quantity } of totals.values()) {
        if (quantity > CART_MAX_QUANTITY) {
            throw new CheckoutInputError(
                `${product.name} x ${quantity} exceeds the ${CART_MAX_QUANTITY} allowed per order. For larger orders, email hello@robox.com.au`,
            )
        }
    }
}

/**
 * Refuses a cart holding more of an add-on than its products allow, including
 * an add-on with nothing to go with it. The cart clamps itself to the same rule
 * (`findAddonExcess` is shared), so only a stale or hand-crafted request gets
 * here - but this is the check that actually holds.
 *
 * Runs on the resolved entries rather than the raw request, so an add-on can't
 * be smuggled past it under its Stripe id instead of its cart key.
 */
function assertAddonsAllowed(entries: ResolvedEntry[], catalog: Product[]) {
    const cart: CartItems = {}
    for (const { product, quantity } of entries) {
        const key = product.internalName
        cart[key] = { quantity: (cart[key]?.quantity ?? 0) + quantity }
    }

    const [excess] = findAddonExcess(cart, catalog)
    if (!excess) return

    const name =
        catalog.find(({ internalName }) => internalName === excess.addon)
            ?.name ?? excess.addon

    if (excess.max === 0) {
        const offeredBy = catalog
            .filter((product) => product.addons.includes(excess.addon))
            .map((product) => product.name)
        throw new CheckoutInputError(
            offeredBy.length > 0
                ? `${name} can only be bought with ${offeredBy.join(' or ')}`
                : `${name} can't be bought on its own`,
        )
    }

    throw new CheckoutInputError(
        `${name} x ${excess.quantity} exceeds the ${excess.max} allowed for this order`,
    )
}

export async function calculateCheckoutTotals(
    cart: CartLike,
    shippingInfo?: ShippingInfo | null,
): Promise<CheckoutTotals> {
    const entries = await resolveEntries(cart)

    const subtotalCents = entries.reduce(
        (sum, entry) => sum + entry.unitPriceCents * entry.quantity,
        0,
    )

    let shippingCents = 0
    let shippingOptions: ShippingOption[] = []
    let shipment: Shipment | null = null
    if (shippingInfo) {
        const country = shippingInfo.country.trim().toUpperCase()
        const postcode = shippingInfo.postcode.trim()
        const requiresPostcode = country === DOMESTIC_COUNTRY_CODE

        if (!country) {
            throw new CheckoutInputError(
                'Country is required when requesting shipping',
            )
        }

        if (requiresPostcode && !postcode) {
            throw new CheckoutInputError(
                'Postcode is required for domestic shipping',
            )
        }

        const catalogById = new Map(
            (await getAllProducts()).map((product) => [
                product.item_id,
                product,
            ]),
        )
        const plan = planShipment(
            expandToPackingUnits(
                entries.map((entry) => ({
                    product: entry.product,
                    quantity: entry.quantity,
                })),
                catalogById,
            ),
        )

        const quotes = await quoteShipmentServices(
            { country, postcode },
            plan.parcels,
        )

        shippingOptions = quotes.map((quote) => ({
            id: quote.service.id,
            label: quote.service.label,
            // Packaging is added per option: the box costs the same however
            // fast it travels, and the rounding has to land on the figure the
            // customer is actually charged.
            amountCents: applyShippingSurcharge(
                quote.auspostCents,
                plan.packagingCents,
            ),
            estimateDays: estimateFor(quote.service, country),
        }))

        shippingCents = shippingOptions[0]!.amountCents
        shipment = plan
    }

    // Discounts are Stripe's now: a promotion code is applied against the
    // Checkout Session and it re-prices the order. Nothing is computed here, so
    // there is no second arithmetic to disagree with what is charged.
    const totalCents = subtotalCents + shippingCents

    if (totalCents < MIN_CHARGE_CENTS) {
        throw new CheckoutInputError(
            'Validated total is below minimum charge amount',
        )
    }

    return {
        subtotalCents,
        shippingCents,
        shippingOptions,
        shipment,
        totalCents,
    }
}

/**
 * The cart, validated against the live catalog. Exported so the Checkout
 * Session can be built from the same resolution the totals use - an amount and
 * a line item disagreeing about what is in the cart is the one failure this
 * whole module exists to prevent.
 */
export function resolveCartEntries(cart: CartLike): Promise<ResolvedEntry[]> {
    return resolveEntries(cart)
}

export async function normalizeCartMetadata(cart: CartLike): Promise<string> {
    const entries = await resolveEntries(cart)
    const products: Record<string, number> = {}
    for (const entry of entries) {
        products[entry.itemId] = entry.quantity
    }
    return JSON.stringify(products)
}

/** Stripe truncates metadata values past 500 characters. */
const METADATA_VALUE_LIMIT = 500

/**
 * The same cart written for a person rather than for code - "Ro/Box x 2,
 * Ro/Box 10-Pack x 1", with pre-orders marked "(pre-order, ships 2027-03)".
 *
 * `products` holds ids because that is what the receipt builder resolves
 * against the catalog, but an id tells you nothing when you are looking at a
 * payment in the Stripe dashboard. This is the line that does.
 */
export async function describeCartForHumans(cart: CartLike): Promise<string> {
    const entries = await resolveEntries(cart)
    const products = await getAllProducts()
    const byId = new Map(products.map((product) => [product.item_id, product]))

    const parts = entries.map((entry) => {
        const name = byId.get(entry.itemId)?.name ?? entry.itemId
        // Flagged so a pre-order line can't be mistaken for one to post today.
        const preorder =
            entry.product.status === 'preorder' && entry.product.shipDate
                ? ` (pre-order, ships ${entry.product.shipDate})`
                : ''
        return `${name} x ${entry.quantity}${preorder}`
    })

    const summary = parts.join(', ')
    return summary.length > METADATA_VALUE_LIMIT
        ? `${summary.slice(0, METADATA_VALUE_LIMIT - 1)}\u2026`
        : summary
}
