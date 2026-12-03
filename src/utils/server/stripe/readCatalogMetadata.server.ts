import type { Stripe } from 'stripe'
import type { Product, ProductKind } from '@/types/shop'

const PRODUCT_KINDS: readonly ProductKind[] = ['product', 'addon']

function isProductKind(value: string): value is ProductKind {
    return (PRODUCT_KINDS as readonly string[]).includes(value)
}

/**
 * `kind` is optional and defaults to `product`, so every product that predates
 * add-ons reads as it always has. Anything other than the known kinds throws,
 * which the catalog turns into "skip and log": a typo in the dashboard must not
 * quietly put an add-on on the shop as a standalone product.
 */
export function readKind(product: Stripe.Product): ProductKind {
    const raw = product.metadata.kind?.trim().toLowerCase()
    if (!raw) return 'product'

    if (!isProductKind(raw)) {
        throw new Error(
            `Invalid kind for product ${product.name}: expected "product" or "addon", got ${raw}`,
        )
    }
    return raw
}

/**
 * A product as read on its own, before the catalog-wide add-on pass. The
 * `addons` ids are kept raw because whether they name a real add-on can only
 * be known once every product has been read.
 */
export type CatalogEntry = {
    product: Omit<Product, 'addons'>
    addonIds: string[]
}

/**
 * `addons` is a comma-separated list of Stripe product ids -
 * "prod_123, prod_456" - matching how `combo` refers to products by id, so
 * renaming an add-on in the dashboard doesn't break the link.
 */
export function readAddonIds(product: Stripe.Product): string[] {
    const ids = (product.metadata.addons ?? '')
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean)
    return [...new Set(ids)]
}

function warn(message: string) {
    console.warn(`[catalog] ${message}`)
}

/**
 * Resolves each product's raw `addons` ids to the add-ons' `internalName`s.
 *
 * Anything that doesn't fit is dropped with a warning rather than failing the
 * catalog: the cost of a bad `addons` value is an add-on not being offered,
 * which is the safe direction.
 */
export function withAddons(entries: CatalogEntry[]): Product[] {
    const byId = new Map(
        entries.map(({ product }) => [product.item_id, product]),
    )

    return entries.map(({ product, addonIds }) => {
        if (product.kind === 'addon' && addonIds.length > 0) {
            warn(
                `${product.name} is an add-on, so its addons metadata is ignored`,
            )
            return { ...product, addons: [] }
        }

        if (product.kind === 'product' && product.packaging.type === 'inside') {
            warn(
                `${product.name} has packagingType=inside but is sold on its own, so an order of just it has nothing to pack it in - inside is for add-ons`,
            )
        }

        const addons = addonIds.flatMap((id) => {
            const addon = byId.get(id)
            if (!addon) {
                warn(
                    `${product.name} lists add-on ${id}, which is not an active product in the catalog`,
                )
                return []
            }
            if (addon.kind !== 'addon') {
                warn(
                    `${product.name} lists ${addon.name} as an add-on, but it is not kind=addon`,
                )
                return []
            }
            return [addon.internalName]
        })

        return { ...product, addons }
    })
}
