export const prerender = false
import type { APIRoute } from 'astro'
import { Stripe } from 'stripe'
import { stripeAPI } from '@/utils/server/stripe/index.server'
import { sendOrderEmail } from '@/features/emails/utils/sendOrderEmail.server'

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

/** The Checkout Session a charge was paid through, or null for a charge made elsewhere. */
async function findSessionForCharge(
    charge: Stripe.Charge,
): Promise<Stripe.Checkout.Session | null> {
    const paymentIntentId =
        typeof charge.payment_intent === 'string'
            ? charge.payment_intent
            : charge.payment_intent?.id
    if (!paymentIntentId) return null

    // Only the id: `data.line_items.data.price.product` is five levels, past Stripe's cap,
    // so `loadSession` re-reads it.
    const sessions = await stripeAPI.checkout.sessions.list({
        payment_intent: paymentIntentId,
        limit: 1,
    })

    const id = sessions.data[0]?.id
    return id ? await loadSession(id) : null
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
            // Money taken, or an attempt refused. Both carry the payment method, billing
            // details and shipping address, so nothing else about the customer is fetched.
            // Delayed methods (e.g. BECS) only send `charge.succeeded` once the funds clear,
            // so "thank you, it's paid" is never early. `charge.pending` needs no email.
            case 'charge.succeeded':
            case 'charge.failed': {
                const charge = event.data.object
                const session = await findSessionForCharge(charge)
                if (!session) {
                    // Not one of ours, or a charge created outside checkout.
                    console.warn(
                        '[stripe-webhook] no checkout session for charge',
                        charge.id,
                    )
                    break
                }
                await sendOrderEmail(
                    session,
                    charge,
                    event.type === 'charge.succeeded',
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
