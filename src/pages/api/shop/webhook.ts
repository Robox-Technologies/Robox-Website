export const prerender = false
import type { APIRoute } from 'astro'
import { Stripe } from 'stripe'
import { stripeAPI } from '@/utils/server/stripe/index.server'
import { sendOrderEmail } from '@/features/emails/utils/sendOrderEmail.server'
import {
    DECLINED_BILLING_KEY,
    parseBilling,
    resolveBilling,
    serializeBilling,
} from '@/utils/server/stripe/resolveBilling.server'

const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET

/**
 * The session, with the line items the order emails list. Re-fetched rather than taken
 * from an event, which carries no expansions; `line_items.data.price.product` is four
 * levels deep, which is Stripe's cap.
 *
 * Only Checkout Sessions and Products are read here. Customer, payment-method and address
 * details come in on the webhook's charge, so the server's restricted Stripe key needs no
 * PaymentIntents, PaymentMethods, Charges or Customers access.
 */
function loadSession(id: string): Promise<Stripe.Checkout.Session> {
    return stripeAPI.checkout.sessions.retrieve(id, {
        expand: ['line_items', 'line_items.data.price.product'],
    })
}

/** The Checkout Session a charge was made through (unexpanded), or null for one made elsewhere. */
async function findSessionForCharge(
    charge: Stripe.Charge,
): Promise<Stripe.Checkout.Session | null> {
    const paymentIntentId =
        typeof charge.payment_intent === 'string'
            ? charge.payment_intent
            : charge.payment_intent?.id
    if (!paymentIntentId) return null

    const sessions = await stripeAPI.checkout.sessions.list({
        payment_intent: paymentIntentId,
        limit: 1,
    })
    return sessions.data[0] ?? null
}

export const POST = (async ({ request }) => {
    if (!endpointSecret) {
        console.error(
            '[stripe-webhook] STRIPE_WEBHOOK_SECRET is not configured',
        )
        return new Response('Stripe webhook secret not configured', {
            status: 500,
        })
    }

    const signature = request.headers.get('stripe-signature')
    let event: Stripe.Event
    try {
        if (!signature) {
            throw new Error('Stripe signature header not specified')
        }
        const body = await request.text()
        event = stripeAPI.webhooks.constructEvent(
            body,
            signature,
            endpointSecret,
        )
    } catch (err) {
        console.error(
            '[stripe-webhook] signature verification failed:',
            (err as Error).message,
        )
        return new Response('Webhook signature verification failed.', {
            status: 400,
        })
    }

    console.log(`[stripe-webhook] ${event.type}`)

    // Everything below reaches out to Stripe, and this path is public — so it
    // only runs once the signature above has been verified.
    try {
        switch (event.type) {
            // Money taken. The charge carries the payment method, billing details and
            // shipping address, so nothing else about the customer is fetched. Delayed
            // methods (e.g. BECS) only send this once the funds clear, so "thank you,
            // it's paid" is never early.
            case 'charge.succeeded': {
                const charge = event.data.object
                const found = await findSessionForCharge(charge)
                if (!found) {
                    // Not one of ours, or a charge created outside checkout.
                    console.warn(
                        '[stripe-webhook] no checkout session for charge',
                        charge.id,
                    )
                    break
                }
                const session = await loadSession(found.id)
                await sendOrderEmail(
                    session,
                    resolveBilling(session, charge),
                    true,
                )
                break
            }

            // A declined attempt. Not emailed: the payment form already says so, and
            // the customer usually fixes the card and pays a moment later - a "Payment
            // failed" email arriving beside the receipt read as if the order hadn't gone
            // through. Whether they gave up is only known when the session expires, so
            // the attempt is noted on the session for then: the server's key can't read
            // charges back later.
            case 'charge.failed': {
                const charge = event.data.object
                const session = await findSessionForCharge(charge)
                if (!session || session.status !== 'open') break
                await stripeAPI.checkout.sessions.update(session.id, {
                    metadata: {
                        [DECLINED_BILLING_KEY]: serializeBilling(
                            resolveBilling(session, charge),
                        ),
                    },
                })
                break
            }

            // A session closed unpaid, 24 hours on. Most are abandoned carts: nothing was
            // charged or promised, so nothing to say. One with a declined attempt noted on
            // it is a customer who tried to pay and didn't get there - that's who the
            // "Payment failed" email is for.
            case 'checkout.session.expired': {
                const billing = parseBilling(
                    event.data.object.metadata?.[DECLINED_BILLING_KEY],
                )
                if (!billing) break
                await sendOrderEmail(
                    await loadSession(event.data.object.id),
                    billing,
                    false,
                )
                break
            }

            // Anything else the endpoint is subscribed to needs no action.
            default:
                break
        }
    } catch (error) {
        console.error('[stripe-webhook] error processing email:', error)
        // Fail so Stripe retries; it backs off and gives up, so this can't loop.
        return new Response('Error processing webhook', { status: 500 })
    }

    return new Response(null, { status: 200 })
}) satisfies APIRoute
