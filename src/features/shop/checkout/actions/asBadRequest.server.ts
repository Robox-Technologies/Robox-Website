import { ActionError } from 'astro:actions'
import { CheckoutInputError } from '../utils/checkoutPricing.server'

/**
 * Runs a pricing step and reports a `CheckoutInputError` as a 400, carrying its
 * message to the customer. Anything else is left to fail as a 500: that one is
 * ours, not theirs.
 */
export async function asBadRequest<T>(step: () => Promise<T>): Promise<T> {
    try {
        return await step()
    } catch (error) {
        if (error instanceof CheckoutInputError) {
            throw new ActionError({
                code: 'BAD_REQUEST',
                message: error.message,
            })
        }
        throw error
    }
}
