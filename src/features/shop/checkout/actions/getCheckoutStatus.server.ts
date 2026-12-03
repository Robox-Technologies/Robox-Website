import { defineAction } from 'astro:actions'
import { z } from 'astro/zod'
import { stripeAPI } from '@/utils/server/stripe/index.server'
import { enforceRateLimit } from '@/utils/server/rateLimit.server'
import {
    CHECKOUT_OWNER_KEY,
    readCheckoutOwner,
} from '@/utils/server/checkoutSession.server'

export type CheckoutOutcome = 'processing' | 'succeeded' | 'failed' | 'expired'

/**
 * Reports how a Checkout Session ended. The session id isn't a secret, so the email
 * is only returned when the caller's checkout cookie matches the recorded owner.
 */
export const getCheckoutStatus = defineAction({
    input: z.object({
        sessionId: z.string().trim().min(1).max(200),
    }),
    async handler({ sessionId }, context) {
        enforceRateLimit(context, { name: 'getCheckoutStatus', max: 90 })

        // Not expanded: the server's restricted key reads Checkout Sessions only, with no
        // PaymentIntents access, so the outcome is worked out from the session itself.
        const session = await stripeAPI.checkout.sessions.retrieve(sessionId)

        const owner = readCheckoutOwner(context)
        const isOwner =
            Boolean(owner) && session.metadata?.[CHECKOUT_OWNER_KEY] === owner

        let outcome: CheckoutOutcome
        if (session.status === 'expired') {
            outcome = 'expired'
        } else if (session.status === 'complete') {
            // `unpaid` on a complete session is a delayed payment method still
            // clearing, not a failure - the webhook finishes that by email.
            outcome =
                session.payment_status === 'paid' ||
                session.payment_status === 'no_payment_required'
                    ? 'succeeded'
                    : 'processing'
        } else {
            // Still open at the return URL: a redirect method (bank, wallet) came back
            // without completing, so the attempt failed or was cancelled. A payment that
            // goes through completes the session before Stripe redirects back here. Card
            // declines are reported inline by `confirm` and never reach this page.
            outcome = 'failed'
        }

        return {
            outcome,
            email: isOwner ? (session.customer_details?.email ?? null) : null,
        }
    },
})
