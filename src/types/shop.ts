export type Product = {
    name: string
    internalName: string
    description: string
    /** Promo line from `banner` metadata, rendered to HTML; empty when unset. */
    banner: string
    /** Background of the product page banner, from `bannerColor` metadata. */
    bannerColor: BannerColor
    /** Unit amount in the base (settlement) currency's minor units. */
    price: number
    /** Lowercase ISO 4217 code of the base price. */
    currency: string
    /** Stripe Price id, so a Checkout Session can use `line_items[].price` instead of an amount. */
    priceId: string
    /**
     * Manual prices from the Price's `currency_options`, keyed by lowercase ISO 4217
     * code; always contains `currency`. Anything absent is converted by Adaptive Pricing.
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
    /** For a bundle, its contents keyed by Stripe product id. Packing only — `weight` already covers them. */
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

/** How many of this product fit each shop-standard satchel; `null` means it doesn't fit. */
export type BagCapacity = {
    small: number | null
    medium: number | null
    large: number | null
}

/**
 * Boxed products carry their own carton and cost; bagged ones only their per-satchel capacity.
 * `inside` ones travel inside the product they are sold with, adding only weight.
 */
export type ProductPackaging =
    | { type: 'box'; dimensions: Packaging; packagingCents: number }
    | { type: 'bag'; capacity: BagCapacity }
    | { type: 'inside' }
