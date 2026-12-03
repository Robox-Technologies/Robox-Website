#!/usr/bin/env node
/**
 * Scaffolds the local files a new shop product needs, then prints the Stripe metadata to set.
 *
 *   npm run new:product -- "Ro/Box Mini"
 *   npm run new:product -- "Sensor Pack" --addon
 */

import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import slugify from 'slugify'

const args = process.argv.slice(2)
const isAddon = args.includes('--addon')
const name = args.find((arg) => !arg.startsWith('--'))?.trim()

if (!name) {
    console.error(
        'Usage: npm run new:product -- "<Stripe product name>" [--addon]',
    )
    process.exit(1)
}

// Must match getAllProducts.server.ts, which derives the slug from the Stripe name.
const slug = slugify(name, { lower: true, strict: true })
const imageDir = join('src/images/shop/products', slug)
const mdxPath = join('src/data/products', `${slug}.mdx`)

const taken = [imageDir, ...(isAddon ? [] : [mdxPath])].filter((path) =>
    existsSync(path),
)
if (taken.length > 0) {
    console.error(`Already exists: ${taken.join(', ')}`)
    process.exit(1)
}

mkdirSync(imageDir, { recursive: true })
copyFileSync(
    'src/images/shop/products/robox/thumbnail.jpg',
    join(imageDir, 'thumbnail.jpg'),
)

if (!isAddon) {
    writeFileSync(
        mdxPath,
        `---
# Meta description for this product's page. Keep it under 125 characters:
# past that the Open Graph validators truncate it. Without one, the page
# falls back to trimming the Stripe copy, which reads worse.
description: TODO
---

import '@/styles/markdown.css'

## TODO heading

TODO: what it is and who it's for.

## What's in the ${name}:

- TODO
`,
    )
}

const created = [
    `${imageDir}/thumbnail.jpg (placeholder: a copy of the Ro/Box photo)`,
]
if (!isAddon) created.push(mdxPath)

const metadata = isAddon
    ? [
          ['kind', 'addon'],
          ['status', 'available'],
          ['weight', '<grams as shipped>'],
          ['packagingType', 'inside | bag | box'],
      ]
    : [
          ['status', 'available | not-available | preorder'],
          ['shipDate', '<YYYY-MM, only for preorder>'],
          ['weight', '<grams as shipped>'],
          ['packagingType', 'bag | box'],
          ['bagCapacitySmall/Medium/Large', '<units per satchel, for bag>'],
          ['boxDimensions / boxPackagingCents', '<LxWxH cm / cents, for box>'],
          ['addons', '<optional: comma-separated add-on product ids>'],
          ['combo', '<optional, bundles: {"prod_…": qty}>'],
      ]

const steps = [
    `Replace thumbnail.jpg with a real photo${isAddon ? '' : ', and add u1.jpg-u5.jpg for the gallery (their alt text is keyed by filename and describes a Ro/Box)'}.`,
    ...(isAddon ? [] : [`Fill in the TODOs in ${mdxPath}.`]),
    `In Stripe (test mode first, then live), create "${name}" with a default AUD price, a Description, and this metadata:\n${metadata.map(([key, value]) => `       ${key.padEnd(34)} ${value}`).join('\n')}\n     See docs/catalog.md and docs/packaging.md.`,
    ...(isAddon
        ? [
              'Add its product id to `addons` on every product that offers it, bundles included.',
          ]
        : []),
    'Check it locally, then redeploy: the shop pages are built at deploy time.',
]

console.log(`Slug: ${slug}  (page: ${isAddon ? 'none, add-ons have no page' : `/shop/product/${slug}`})

Created:
${created.map((line) => `  ${line}`).join('\n')}

Next:
${steps.map((step, i) => `  ${i + 1}. ${step}`).join('\n')}`)
