/** The decline record kept on session metadata until the session expires. */

import { describe, expect, it } from 'vitest'

import { parseBilling, serializeBilling } from '../resolveBilling.server'

const billing = {
    name: 'Ada Lovelace',
    address: '42 Analytical Engine Way\nMelbourne VIC 3000\nAustralia',
    billing: 'Visa\nEnding in ••••4242\nExpires on 4/29',
}

describe('decline record', () => {
    it('round-trips through metadata', () => {
        expect(parseBilling(serializeBilling(billing))).toEqual(billing)
    })

    it('fits in a Stripe metadata value, dropping the address first', () => {
        const long = { ...billing, address: 'x'.repeat(600) }
        const stored = serializeBilling(long)
        expect(stored.length).toBeLessThanOrEqual(500)
        expect(parseBilling(stored)).toEqual({ ...billing, address: '' })
    })

    it('reads nothing usable as null', () => {
        expect(parseBilling(undefined)).toBeNull()
        expect(parseBilling('')).toBeNull()
        expect(parseBilling('not json')).toBeNull()
    })
})
