# Catalog metadata: kinds, add-ons and pre-orders

The shop's products are defined in Stripe. This covers the metadata that
decides **what a product is**, **which add-ons it offers** and **when a
pre-order ships**. For weight, packaging and bundles (`combo`), see
[packaging.md](packaging.md).

- Code: [`src/utils/server/stripe/readCatalogMetadata.server.ts`](../src/utils/server/stripe/readCatalogMetadata.server.ts)
- Add-on rules: [`src/features/shop/cart/utils/addons.ts`](../src/features/shop/cart/utils/addons.ts)
- Pre-order dates: [`src/features/catalog/utils/formatShipDate.ts`](../src/features/catalog/utils/formatShipDate.ts), [`src/features/shop/cart/utils/shipDate.ts`](../src/features/shop/cart/utils/shipDate.ts)
- Tests: [`readCatalogMetadata.test.ts`](../src/utils/server/stripe/__tests__/readCatalogMetadata.test.ts), [`addons.test.ts`](../src/features/shop/cart/utils/__tests__/addons.test.ts), [`shipDate.test.ts`](../src/features/shop/cart/utils/__tests__/shipDate.test.ts)

Set these in **Stripe Dashboard → Products → Metadata**, in **both test and
live mode**, because metadata isn't copied between them.

---

## `kind`

| Value                | Means                                                                                                            |
| -------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `product` (or unset) | Sold on its own: a shop card, a product page, the homepage kit cards.                                            |
| `addon`              | Only sold alongside a product that offers it. No shop card and no product page; `/shop/product/<slug>` is a 404. |

Any other value **skips the product** from the catalog and logs
`[catalog] skipping product …`. A typo can't accidentally put an add-on on the
shop as a standalone product.

### What an add-on needs

Everything a product needs for checkout and shipping (a default price,
`status`, `weight`, packaging keys from [packaging.md](packaging.md)), plus:

- **A thumbnail at `src/images/shop/products/<slug>/thumbnail.jpg`.** The slug
  is the product name, lowercased and hyphenated (`Toolbox` → `toolbox`). The
  cart page **fails the build** without it. Add-ons use local photos like the
  kits, never Stripe's product images.
- **No `.mdx`.** Add-ons have no product page.
- **A Description** (the product's own Description field in Stripe, not
  metadata). Keep it to a short "what's in the box" line: it's shown under the
  add-on in the cart and on the product page's add-on checkbox, and Stripe
  Checkout shows it under the line item too.

---

## `addons`

Set on a **product** (including bundles) to offer add-ons with it.

| Key      | Example               | Notes                                                                                                                                               |
| -------- | --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `addons` | `prod_RtA1b2C3d4E5f6` | Comma-separated Stripe **product ids** of `kind=addon` products. Ids rather than names, like `combo`, so renaming an add-on doesn't break the link. |

**Set it on bundles too.** The 10-Pack doesn't inherit the Ro/Box's add-ons;
it needs its own `addons` entry.

### The one-per-robot rule

An add-on is capped at **one per robot** offering it in the cart:

- A product counts as **1** robot.
- A bundle counts as the **sum of its `combo` quantities**, so a 10-Pack with
  `combo={"prod_<robox>":10}` counts as 10.
- Products with `status=not-available` don't count.
- The cap is also held to the cart's 99-per-line limit.

So Ro/Box × 2 + 10-Pack × 1 allows up to 12 Toolboxes. With no robot offering
it, an add-on can't be bought at all.

The same functions enforce this in the browser and on the server, so they
can't disagree:

- **Cart:** any change that leaves too many add-ons (lowering or removing a
  robot, or a saved cart from before the rule) brings them down and shows a
  toast.
- **Checkout:** a request with too many, or an add-on with no robot, is
  refused, so a hand-crafted request can't get round the cart.

### What gets warned and dropped

These don't fail the catalog. The bad link is dropped, so the add-on just
isn't offered, and the server logs a `[catalog]` warning naming what to fix:

| Mistake                                                                          | Warning                                                                      |
| -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| An id that isn't an active product (typo, archived, or skipped for bad metadata) | `<product> lists add-on <id>, which is not an active product in the catalog` |
| An id whose product isn't `kind=addon`                                           | `<product> lists <name> as an add-on, but it is not kind=addon`              |
| `addons` set on an add-on                                                        | `<add-on> is an add-on, so its addons metadata is ignored`                   |

---

## Pre-orders: `status=preorder` and `shipDate`

A pre-order is bought like any other product and **charged in full at
checkout**. Everywhere it appears, the customer is told it's a pre-order and the
month it ships.

| Key        | Example    | Notes                                                                                            |
| ---------- | ---------- | ------------------------------------------------------------------------------------------------ |
| `status`   | `preorder` | See [packaging.md](packaging.md) for the other values.                                           |
| `shipDate` | `2027-03`  | `YYYY-MM`. **Required** with `status=preorder`. Shown as "Ships March 2027". A month, not a day. |

### What's checked

| Mistake                                         | Result                                                                                    |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `status=preorder` with no `shipDate`            | Product is **left off the shop**: `[catalog] skipping product … has no shipDate metadata` |
| A malformed `shipDate` (`2027-3`, `March 2027`) | Product is **left off the shop**: `[catalog] skipping product … Invalid shipDate`         |
| A `shipDate` month that has passed              | Still shown, but warns `… which has passed - update shipDate or set status=available`     |
| `shipDate` on a product that isn't a pre-order  | Ignored, with a warning. Safe to leave set while switching a product back and forth.      |

### Where the customer sees it

- Shop and homepage cards, and the product page: "Pre-order · Ships March 2027".
- Product page: the button says "Pre-order", with a note under it that they're
  charged at checkout.
- The "Added to Cart" dialog and each cart row.
- The cart, and both checkout steps: a notice of when the order ships.
- The order status page and the receipt email.

The product page gets a blue banner, "**Pre-order:** ships in March 2027.",
written from `shipDate`, so it moves when the date does. A hand-written
`banner` replaces it.

Once the month has passed, every one of these says "Shipping soon" / "ships
soon" instead of naming a month that's gone, and the catalog logs
`[catalog] … which has passed` (once per server). Push `shipDate` out, or set
`status=available`. Product pages are built at deploy, so they only change
with a redeploy.

### Mixed orders ship together

An order ships as one shipment, so it waits for its **latest** pre-order.
Any in-stock product in the same order is held back with it, and the cart and
checkout say so before the customer pays. Add-ons don't count as held back:
they pack inside the robot they're bought with.

### On the order

Checkout records the order's ship month on the Checkout Session **and** the
PaymentIntent as `shipsBy` (e.g. `2027-03`), and marks pre-order lines in
`productSummary` (`Ro/Box V2 x 1 (pre-order, ships 2027-03)`). **An order with
`shipsBy` is not to be posted until then.** The internal order email leads with
"Pre-order - hold this order until March 2027."

It's a snapshot: moving a product's `shipDate` later doesn't change orders
already placed. Their receipts and `shipsBy` keep the month the customer was
told. To find who to contact about a slipped date, search payments in the
dashboard by `shipsBy`.

### Going from pre-order to available

Set `status=available` (the leftover `shipDate` only warns), then redeploy.
Orders already placed keep their `shipsBy`.

---

## `banner` and `bannerColor`

An optional promo line shown above the product's name on its page, like the
10-Pack's "Save 5%". A pre-order without one gets its ship-date banner (see
Pre-orders).

| Key           | Example                                        | Notes                                                                                                                                       |
| ------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `banner`      | `**Pre-order:** this kit ships in March 2027.` | Markdown: bold, italic and links only. Raw HTML is dropped.                                                                                 |
| `bannerColor` | `blue`                                         | `green` (the default) or `blue`. Blue banners use white text. Any other value logs `[catalog] … has bannerColor …` and falls back to green. |

---

## After editing: redeploy

The shop pages (`/shop`, product pages, cart) are **built at deploy time**,
so a metadata change doesn't appear on them until the site is redeployed.

Checkout, however, reads the live catalog (cached for a minute). Until the
redeploy, the two can disagree. For example, removing an `addons` link makes
checkout refuse a Toolbox the built pages still offer. **Redeploy straight
after any change to `kind`, `addons`, `status` or `shipDate`.** Until then a
pre-order's cards and product page show the old date, while checkout records the
new one on the order.

### Adding a new add-on

`npm run new:product -- "<Stripe name>" [--addon]` creates the local files
(a placeholder thumbnail and, for a product, its `.mdx`) and prints the
metadata to set in Stripe.

1. **Test mode:** create the product with `kind=addon`, a price (and
   `currency_options` like the kits, if it should have manual prices),
   `status`, `weight`, packaging keys and a Description. If it travels inside
   the kit (like the Toolbox), use `packagingType=inside`; see
   [packaging.md](packaging.md).
2. Add `src/images/shop/products/<slug>/thumbnail.jpg`.
3. Add its id to `addons` on every product that offers it, bundles included.
   Check each bundle's `combo` while you're there, as that's what decides how
   many it allows.
4. Check `/shop/cart` and a product page locally, then do the same in live
   mode and redeploy.
