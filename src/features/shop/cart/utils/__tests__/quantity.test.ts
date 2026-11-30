import { describe, expect, it } from 'vitest'

import {
    clampQuantity,
    decrementQuantity,
    incrementQuantity,
} from '../quantity'

describe('clampQuantity', () => {
    it('holds a cart line to 1-99 by default', () => {
        expect(clampQuantity(0)).toBe(1)
        expect(clampQuantity(150)).toBe(99)
        expect(clampQuantity(5)).toBe(5)
    })

    it('floors fractions and reads numeric strings', () => {
        expect(clampQuantity(2.7)).toBe(2)
        expect(clampQuantity('7')).toBe(7)
    })

    it('treats anything non-numeric as 0, then clamps', () => {
        expect(clampQuantity('abc')).toBe(1)
        expect(clampQuantity(Number.NaN, { min: 0 })).toBe(0)
    })

    it('respects custom bounds', () => {
        expect(clampQuantity(0, { min: 0 })).toBe(0)
        expect(clampQuantity(12, { min: 0, max: 10 })).toBe(10)
    })
})

describe('incrementQuantity / decrementQuantity', () => {
    it('steps within the default bounds', () => {
        expect(incrementQuantity(98)).toBe(99)
        expect(incrementQuantity(99)).toBe(99)
        expect(decrementQuantity(1)).toBe(1)
    })

    it('steps within custom bounds', () => {
        expect(decrementQuantity(1, { min: 0 })).toBe(0)
        expect(incrementQuantity(3, { min: 0, max: 3 })).toBe(3)
    })
})
