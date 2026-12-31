import {nextStep} from '../../lib/alongside.ts'
import {openShops} from '../../lib/open.ts'
import {sites} from '../../settings.ts'

/**
 * Every product and what its page suggests using after it, or before it, for someone else to read
 * as a shopkeeper would. It fails only if a suggestion leaves the routine the product is in, which
 * the rules shouldn't allow. Needs no running site.
 */
const {reviewed: shop} = await openShops(sites.shop)
const total = {next: 0, before: 0, none: 0}
const wrong: string[] = []
const byKind = [...shop.products].sort(
  (a, b) => a.kind.localeCompare(b.kind, 'en') || a.title.localeCompare(b.title, 'en'),
)
for (const product of byKind) {
  const {title, kind, tags} = product
  const found = nextStep(shop, product)
  total[found?.direction ?? 'none'] += 1
  const about = tags.help.map(({label}) => label).join(', ') || 'no concern'
  const says = found
    ? `${found.direction === 'next' ? 'next' : 'before it'}, for ${found.concern.label}, ${found.step.label} (${found.place}): ${found.products.map((one) => `${one.title} [${one.kind}]`).join('; ')}`
    : 'nothing'
  console.log(`${title} [${kind}; ${tags.step[0]?.label ?? 'no step'}; ${about}]: ${says}`)
  const kinds = sites.shop.routines
    .find(({place}) => place === found?.place)
    ?.steps.flatMap((step) => step.kinds)
  for (const one of found?.products ?? [])
    if (!kinds?.includes(kind) || !kinds.includes(one.kind))
      wrong.push(`${title} and ${one.title} aren't both for the ${found?.place}`)
}
console.log(
  `${total.next} have a next step, ${total.before} the step before, and ${total.none} nothing`,
)
console.log(wrong.length > 0 ? wrong.join('\n') : 'Each stays with one part of the body')
process.exitCode = wrong.length > 0 ? 1 : 0
