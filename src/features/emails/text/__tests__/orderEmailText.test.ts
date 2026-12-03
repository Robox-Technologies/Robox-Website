import { describe, expect, it } from 'vitest'

import { buildReceiptText, type OrderEmailTextData } from '../orderEmailText'

const ORDER: OrderEmailTextData = {
    name: 'Ada',
    date: '3 December 2026',
    orderId: 'pi_test',
    items: [{ name: 'Ro/Box', quantity: 1, subtotal: 'AU$35.00' }],
    shipping: 'AU$9.95',
    total: 'AU$44.95',
    address: '1 Test Street',
    billing: 'Visa',
}

describe('buildReceiptText', () => {
    it('says when a pre-order ships', () => {
        expect(
            buildReceiptText({ ...ORDER, shipsWhen: 'in March 2027' }),
        ).toContain(
            'Thank you for your purchase! Your order includes pre-orders, so it will ship in March 2027. Please see your order details below.',
        )
    })

    it('leaves a normal order as it was', () => {
        expect(buildReceiptText(ORDER)).toContain(
            'Thank you for your purchase! Please see your order details below.',
        )
    })
})
