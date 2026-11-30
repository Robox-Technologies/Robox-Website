import { describe, expect, it } from 'vitest'
import type { Stripe } from 'stripe'

import { readKind } from '../readCatalogMetadata.server'

/** Only the fields the readers look at; the rest of a Stripe Product is noise here. */
function stripeProduct(name: string, metadata: Stripe.Metadata = {}) {
    return { name, metadata } as Stripe.Product
}

describe('readKind', () => {
    it('defaults to product when kind is absent, so existing products are unchanged', () => {
        expect(readKind(stripeProduct('Ro/Box'))).toBe('product')
    })

    it('treats a blank kind as absent', () => {
        expect(readKind(stripeProduct('Ro/Box', { kind: '  ' }))).toBe(
            'product',
        )
    })

    it('reads an add-on', () => {
        expect(readKind(stripeProduct('Toolbox', { kind: 'addon' }))).toBe(
            'addon',
        )
    })

    it('ignores case and surrounding whitespace from the dashboard', () => {
        expect(readKind(stripeProduct('Toolbox', { kind: ' Addon ' }))).toBe(
            'addon',
        )
    })

    it('throws on an unknown kind, naming the product', () => {
        expect(() =>
            readKind(stripeProduct('Toolbox', { kind: 'add-on' })),
        ).toThrow(/Invalid kind for product Toolbox: .*got add-on/)
    })
})
