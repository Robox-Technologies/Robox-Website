#!/usr/bin/env node
/**
 * One-off: creates the Stripe Product that postage is billed through, or renames it back.
 * The website's own key is read-only for products, so this runs from a laptop instead.
 *
 *   STRIPE_SETUP_KEY=sk_test_... node scripts/stripe-setup-shipping-product.mjs
 *   STRIPE_SETUP_KEY=sk_live_... node scripts/stripe-setup-shipping-product.mjs
 *
 * Use a full secret key (or a restricted key with Products: Write) from the dashboard,
 * run it once per mode (test and live), and don't save the key anywhere.
 */
import Stripe from 'stripe'

// Keep in step with src/features/shop/checkout/utils/shippingLineItem.ts
const MARKER = { key: 'robox', value: 'shipping' }
const { SHIPPING_LINE_ITEM_NAME: NAME } =
    await import('../src/features/shop/checkout/utils/shippingLineItem.ts').catch(
        () => ({ SHIPPING_LINE_ITEM_NAME: process.env.SHIPPING_NAME }),
    )

const key = process.env.STRIPE_SETUP_KEY
if (!key) {
    console.error('Set STRIPE_SETUP_KEY to a key with Products: Write.')
    process.exit(1)
}
if (!NAME) {
    console.error(
        'Could not read SHIPPING_LINE_ITEM_NAME; run with SHIPPING_NAME="..." instead.',
    )
    process.exit(1)
}

const stripe = new Stripe(key)
const mode = key.includes('_live_') ? 'LIVE' : 'test'
const { data } = await stripe.products.search({
    query: `metadata['${MARKER.key}']:'${MARKER.value}'`,
    limit: 1,
})

if (data[0]) {
    if (data[0].name !== NAME) {
        await stripe.products.update(data[0].id, { name: NAME })
        console.log(`[${mode}] renamed ${data[0].id} to "${NAME}"`)
    } else {
        console.log(`[${mode}] ${data[0].id} already set up as "${NAME}"`)
    }
} else {
    const created = await stripe.products.create({
        name: NAME,
        description: 'Postage and packaging',
        metadata: { [MARKER.key]: MARKER.value },
    })
    console.log(`[${mode}] created ${created.id} "${NAME}"`)
}
