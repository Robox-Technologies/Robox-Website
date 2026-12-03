import type { Stripe } from 'stripe'
import { isShipDate, shipsWhen } from '@/features/catalog/utils/formatShipDate'
import type {
    BannerColor,
    Product,
    ProductKind,
    ProductStatus,
} from '@/types/shop'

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

const BANNER_COLORS: readonly BannerColor[] = ['green', 'blue']

function isBannerColor(value: string): value is BannerColor {
    return (BANNER_COLORS as readonly string[]).includes(value)
}

/**
 * `bannerColor` is optional and defaults to `green`, the colour every banner
 * had before it was configurable. An unknown colour warns and falls back
 * rather than throwing: it's cosmetic, so a typo shouldn't take the product
 * off the shop the way a bad `kind` or `shipDate` does.
 */
export function readBannerColor(product: Stripe.Product): BannerColor {
    const raw = product.metadata.bannerColor?.trim().toLowerCase()
    if (!raw) return 'green'

    if (!isBannerColor(raw)) {
        warn(
            `${product.name} has bannerColor ${raw}, expected ${BANNER_COLORS.join(' or ')} - using green`,
        )
        return 'green'
    }
    return raw
}

/**
 * The month a pre-order ships, as `YYYY-MM`, or `null` for anything that isn't
 * a pre-order.
 *
 * A pre-order without a valid `shipDate` throws, which the catalog turns into
 * "skip and log": a pre-order with no date is exactly what this field exists to
 * prevent, so it's better off the shop than on it undated.
 *
 * Only a month, not a day: it's a promise to the customer, and a month is one
 * that rarely needs walking back.
 */
export function readShipDate(
    product: Stripe.Product,
    status: ProductStatus,
    now: Date = new Date(),
): string | null {
    const raw = product.metadata.shipDate?.trim()

    if (status !== 'preorder') {
        // Left in place while a product moves between preorder and available,
        // so it's harmless - but worth a mention in case it was meant to apply.
        if (raw) {
            warn(
                `${product.name} has shipDate ${raw} but status=${status}, so it is ignored`,
            )
        }
        return null
    }

    if (!raw) {
        throw new Error(
            `Product ${product.name} is a preorder but has no shipDate metadata (expected YYYY-MM)`,
        )
    }
    if (!isShipDate(raw)) {
        throw new Error(
            `Invalid shipDate for product ${product.name}: expected YYYY-MM, got ${raw}`,
        )
    }

    // Kept - customers read it as "shipping soon" once it has passed (see
    // `shipsWhen`) - but a past month on a live pre-order means someone forgot
    // to push the date or flip the status.
    // Compared as strings, which works because both are zero-padded YYYY-MM.
    const currentMonth = now.toISOString().slice(0, 7)
    if (raw < currentMonth) {
        warn(
            `${product.name} is a preorder shipping ${raw}, which has passed - update shipDate or set status=available`,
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

/**
 * The product page banner, as markdown, and its colour.
 *
 * A hand-written `banner` wins, coloured by `bannerColor`. Without one, a
 * pre-order gets a blue banner written from its `shipDate`, so moving the date
 * moves the banner too - a hand-typed month was easy to leave behind.
 */
export function readBanner(
    product: Stripe.Product,
    shipDate: string | null,
): { markdown: string | undefined; color: BannerColor } {
    const written = product.metadata.banner?.trim()
    if (written) {
        return { markdown: written, color: readBannerColor(product) }
    }
    if (shipDate) {
        return {
            markdown: `**Pre-order:** ships ${shipsWhen(shipDate)}.`,
            color: 'blue',
        }
    }
    return { markdown: undefined, color: readBannerColor(product) }
}

/**
 * Each message once per server process. The catalog is re-read on a 60 s
 * cache, so a standing problem (a passed shipDate, say) otherwise re-logged
 * every minute and buried everything else in the log.
 */
const warned = new Set<string>()

function warn(message: string) {
    if (warned.has(message)) return
    warned.add(message)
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
