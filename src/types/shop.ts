export type Product = {
    name: string
    internalName: string
    description: string
    /** Promo line from `banner` metadata, rendered to HTML; empty when unset. */
    banner: string
    /** Background of the product page banner, from `bannerColor` metadata. */
    bannerColor: BannerColor
    /**
     * Unit amount in the base (settlement) currency's minor units. This is the
     * figure the catalog renders and the one every other currency is derived
     * from.
     */
    price: number
    /** Lowercase ISO 4217 code of the base price. */
    currency: string
    /**
     * The Stripe Price id, so a Checkout Session can reference the product with
     * `line_items[].price` rather than restating an amount the server would
     * then have to be trusted on.
     */
    priceId: string
    /**
     * Unit amount in minor units keyed by lowercase ISO 4217 code, read from
     * the Price's `currency_options`. Always contains `currency`.
     *
     * A currency listed here is a *manual* price: Stripe charges exactly this
     * amount and Adaptive Pricing does not convert it. That exactness is the
     * point - it's what lets the storefront show a number the checkout will
     * match. Currencies absent from this map fall back to the base currency on
     * the storefront and are converted by Adaptive Pricing at checkout.
     */
    prices: Record<string, number>
    item_id: string
    /**
     * Whether this is something the shop sells on its own (`product`) or only
     * alongside a product that offers it (`addon`). Add-ons get no shop card or
     * product page.
     */
    kind: ProductKind
    /**
     * The add-ons this product offers, by `internalName` (the key the cart
     * uses), from its `addons` metadata. One add-on per product: a bundle offers
     * as many as its `combo` holds.
     */
    addons: string[]
    status: ProductStatus
    /**
     * The month a pre-order ships, as `YYYY-MM`, from `shipDate` metadata.
     * Always set when `status` is `preorder` (the catalog skips a pre-order
     * without one) and always `null` otherwise.
     */
    shipDate: string | null
    weight: number
    /** How this product is packed, and what that implies for the parcel. */
    packaging: ProductPackaging
    /**
     * For a bundle, the products it is actually made of, keyed by Stripe product
     * id. Used for packing only - the bundle's own `weight` already accounts for
     * its contents, so expanding this for weight would double-count.
     */
    combo: Record<string, number> | null
}

export type ProductStatus = 'available' | 'not-available' | 'preorder'

export type ProductKind = 'product' | 'addon'

export type BannerColor = 'green' | 'blue'

/** Parcel dimensions in centimetres. */
export type Packaging = {
    length: number
    width: number
    height: number
}

export type PackagingType = 'box' | 'bag' | 'inside'

/**
 * How many of this product fit in each shop-standard satchel. `null` means it
 * does not fit that size at all.
 */
export type BagCapacity = {
    small: number | null
    medium: number | null
    large: number | null
}

/**
 * Boxed products carry their own carton and their own packaging cost, because
 * both vary per product. Bagged products carry only how many of them fit per
 * satchel size - the satchels themselves are shop-wide, so their dimensions and
 * cost live in `packaging.server.ts` rather than being restated per product.
 *
 * `inside` products have no packaging of their own: they travel inside the
 * product they are sold with (the Toolbox inside a Ro/Box kit), adding weight
 * to its parcel and nothing else.
 */
export type ProductPackaging =
    | { type: 'box'; dimensions: Packaging; packagingCents: number }
    | { type: 'bag'; capacity: BagCapacity }
    | { type: 'inside' }
