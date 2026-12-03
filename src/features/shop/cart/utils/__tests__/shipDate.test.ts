import { describe, expect, it } from 'vitest'

import { orderPreorder, orderShipDate } from '../shipDate'

const AVAILABLE = { status: 'available' as const, shipDate: null }

describe('orderShipDate', () => {
    it('is null for an order with no pre-orders', () => {
        expect(orderShipDate([AVAILABLE, AVAILABLE])).toBeNull()
    })

    it('is null for an empty order', () => {
        expect(orderShipDate([])).toBeNull()
    })

    it("is a lone pre-order's month", () => {
        expect(
            orderShipDate([
                AVAILABLE,
                { status: 'preorder', shipDate: '2027-03' },
            ]),
        ).toBe('2027-03')
    })

    it('waits for the latest pre-order, across a year boundary', () => {
        expect(
            orderShipDate([
                { status: 'preorder', shipDate: '2027-01' },
                { status: 'preorder', shipDate: '2026-12' },
                { status: 'preorder', shipDate: '2027-03' },
            ]),
        ).toBe('2027-03')
    })

    it('ignores a ship date on anything that is not a pre-order', () => {
        expect(
            orderShipDate([{ status: 'available', shipDate: '2027-03' }]),
        ).toBeNull()
    })
})

describe('orderPreorder', () => {
    const PREORDER = {
        status: 'preorder' as const,
        shipDate: '2027-03',
        kind: 'product' as const,
    }
    const IN_STOCK = { ...AVAILABLE, kind: 'product' as const }
    const ADDON = { ...AVAILABLE, kind: 'addon' as const }

    it('is null when nothing is on pre-order', () => {
        expect(orderPreorder([IN_STOCK])).toBeNull()
    })

    it("doesn't wait when everything is on pre-order", () => {
        expect(orderPreorder([PREORDER])).toEqual({
            shipDate: '2027-03',
            waits: false,
        })
    })

    it('waits when something in stock is held back for it', () => {
        expect(orderPreorder([PREORDER, IN_STOCK])).toEqual({
            shipDate: '2027-03',
            waits: true,
        })
    })

    it("doesn't count an add-on as held back: it travels with its robot", () => {
        expect(orderPreorder([PREORDER, ADDON])).toEqual({
            shipDate: '2027-03',
            waits: false,
        })
    })

    it('still waits for an in-stock robot alongside add-ons', () => {
        expect(orderPreorder([PREORDER, IN_STOCK, ADDON])).toEqual({
            shipDate: '2027-03',
            waits: true,
        })
    })
})
