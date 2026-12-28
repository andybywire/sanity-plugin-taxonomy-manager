import {openShops} from '../../lib/open.ts'
import {sites} from '../../settings.ts'
import {site} from '../browser.ts'

/**
 * What "No added scent" shows on the running site, each with its ingredient list, for someone else
 * to read. Also what it leaves out, and why. It fails only if the page and the rule disagree.
 */
const {reviewed: shop} = await openShops(sites.shop)
const html = await (await fetch(`${site}/?scent=none`)).text()
const shown = new Set([...html.matchAll(/href="\/products\/([^"?]+)"/g)].map(([, slug]) => slug))
console.log(`Shown: ${shown.size}`)
for (const {slug, title, ingredients} of shop.products)
  if (shown.has(slug)) console.log(`  ${title}: ${ingredients}`)
console.log(`Left out: ${shop.products.length - shown.size}`)
for (const {slug, title, scent, ingredients} of shop.products)
  if (!shown.has(slug))
    console.log(
      `  ${title} (${scent.is === 'added' ? scent.by.join(', ') : scent.is}): ${ingredients}`,
    )
const wrong = shop.products.filter(
  ({slug, scent}) => shown.has(slug) !== (scent.is === 'none added'),
)
console.log(
  wrong.length > 0
    ? `The page and the rule disagree on ${wrong.map(({slug}) => slug).join(', ')}`
    : 'The page follows the rule',
)
process.exitCode = wrong.length > 0 ? 1 : 0
