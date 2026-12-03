export const prerender = false
import type { APIRoute } from 'astro'
import { Stripe } from 'stripe'
import { stripeAPI } from '@/utils/server/stripe/index.server'
import { sendOrderEmail } from '@/features/emails/utils/sendOrderEmail.server'

const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET

/**
 * The session, with everything the order emails read.
 *
 * Always re-fetched rather than taken from the event payload: the payload is
 * rendered at the endpoint's configured API version and carries no expansions,
 * so `line_items` — which is where the item names and charged amounts now come
 * from — would be missing.
 */
function loadSession(id: string): Promise<Stripe.Checkout.Session> {
    return stripeAPI.checkout.sessions.retrieve(id, {
        expand: [
            'line_items',
            // The receipt tells postage from the order's items by a marker on
            // the line's product, so the product has to come back whole, not
            // as an id. Four levels, which is Stripe's limit on a retrieve.
            'line_items.data.price.product',
            'payment_intent',
            'payment_intent.payment_method',
        ],
    })
}

/**
 * Whether the customer tried to pay for this session and was declined.
 *
 * Read off the intent's charges rather than its `last_payment_error`: expiring
 * the session cancels the intent, and Stripe clears that error as it does, so
 * by the time `checkout.session.expired` arrives it is always empty. The
 * failed charge stays.
 */
async function hadDeclinedPayment(
    session: Stripe.Checkout.Session,
): Promise<boolean> {
    const intent = session.payment_intent
    if (!intent) return false
    const charges = await stripeAPI.charges.list({
        payment_intent: typeof intent === 'string' ? intent : intent.id,
        limit: 1,
    })
    return charges.data.some((charge) => charge.status === 'failed')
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
            // The customer finished checkout. For an immediate method the money
            // is already there; for a delayed one this is the order being
            // placed, and `async_payment_*` closes it out later.
            case 'checkout.session.completed':
            case 'checkout.session.async_payment_succeeded': {
                const session = await loadSession(event.data.object.id)
                if (session.payment_status === 'unpaid') {
                    // A delayed method still clearing. Saying "thank you, it's
                    // paid" now would be wrong; the async event follows.
                    console.log(
                        '[stripe-webhook] session unpaid, awaiting async result',
                    )
                    break
                }
                await sendOrderEmail(session, true)
                break
            }

            case 'checkout.session.async_payment_failed': {
                await sendOrderEmail(
                    await loadSession(event.data.object.id),
                    false,
                )
                break
            }

            // A declined card. Not emailed: the payment form already says so,
            // and the customer usually fixes the card and pays a moment
            // later - a "Payment failed" email arriving beside the receipt
            // read as if the order hadn't gone through. Whether they gave up
            // is only known when the session expires, below.
            case 'payment_intent.payment_failed':
                break

            // A session closed unpaid, 24 hours on. Most are abandoned carts:
            // nothing was charged or promised, so nothing to say. One with a
            // declined payment on it is a customer who tried to pay and
            // didn't get there - that's who the "Payment failed" email is for.
            case 'checkout.session.expired': {
                const session = await loadSession(event.data.object.id)
                if (await hadDeclinedPayment(session)) {
                    await sendOrderEmail(session, false)
                }
                break
            }
        }
    } catch (error) {
        console.error('[stripe-webhook] error processing email:', error)
        // Answer with a failure so Stripe retries. An order email that didn't
        // send is worth another attempt - a Resend outage is transient, and the
        // alternative is a customer who paid and heard nothing. Stripe backs
        // off and eventually gives up, so a permanently failing send can't loop.
        return new Response('Error processing webhook', { status: 500 })
    }

    return new Response(null, { status: 200 })
}) satisfies APIRoute
