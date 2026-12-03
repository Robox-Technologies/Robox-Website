import { describe, expect, it } from 'vitest'

import {
    formatShipDate,
    hasShipDatePassed,
    isShipDate,
    shipsWhen,
} from '../formatShipDate'
import { formatStatus } from '../formatStatus'

describe('formatShipDate', () => {
    it('names the month', () => {
        expect(formatShipDate('2027-03')).toBe('March 2027')
    })

    it('handles both ends of the year', () => {
        expect(formatShipDate('2027-01')).toBe('January 2027')
        expect(formatShipDate('2027-12')).toBe('December 2027')
    })
})

describe('isShipDate', () => {
    it('accepts a YYYY-MM month', () => {
        expect(isShipDate('2027-03')).toBe(true)
    })

    it.each([undefined, null, 202703, '', '2027-13', '2027-3', 'March 2027'])(
        'rejects %s',
        (value) => {
            expect(isShipDate(value)).toBe(false)
        },
    )
})

const NOW = new Date('2026-12-15T00:00:00Z')

describe('hasShipDatePassed', () => {
    it('is false for this month and later', () => {
        expect(hasShipDatePassed('2026-12', NOW)).toBe(false)
        expect(hasShipDatePassed('2027-03', NOW)).toBe(false)
    })

    it('is true for an earlier month', () => {
        expect(hasShipDatePassed('2026-11', NOW)).toBe(true)
    })
})

describe('shipsWhen', () => {
    it('names a month still to come', () => {
        expect(shipsWhen('2027-03', NOW)).toBe('in March 2027')
    })

    it('says soon once the month has passed', () => {
        expect(shipsWhen('2026-11', NOW)).toBe('soon')
    })
})

describe('formatStatus', () => {
    it('says shipping soon once the month has passed', () => {
        expect(
            formatStatus({ status: 'preorder', shipDate: '2026-11' }, NOW).text,
        ).toBe('Pre-order · Shipping soon')
    })

    it('labels a pre-order with the month it ships', () => {
        expect(
            formatStatus({ status: 'preorder', shipDate: '2027-03' }, NOW).text,
        ).toBe('Pre-order · Ships March 2027')
    })

    it('still labels a pre-order without a date', () => {
        expect(formatStatus({ status: 'preorder', shipDate: null }).text).toBe(
            'Pre-order',
        )
    })

    it('leaves the other statuses as they were', () => {
        expect(formatStatus({ status: 'available', shipDate: null }).text).toBe(
            'Available for Purchase',
        )
        expect(
            formatStatus({ status: 'not-available', shipDate: null }).text,
        ).toBe('Not Available')
    })
})
