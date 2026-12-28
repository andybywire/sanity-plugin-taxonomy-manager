import {sites, type Question, type Routine, type ShopSettings} from '../settings.ts'
import {combinations, fitting, type Sentence} from './sentence.ts'
import {allTags, type Guide, type Product, type Shop} from './shop.ts'
import type {Concept} from './vocabulary.ts'

/** What goes beside a product: the next step in a routine, and the guides worth reading. */

export type Step = {
  /** The step after it, or for a routine's last step, the one before. */
  direction: 'next' | 'before'
  step: Concept
  /** The part of the body whose routine it is: "face". */
  place: string
  /** The concern that all of them share with it. */
  concern: Concept
  products: Product[]
}

/** Products to show for a step. */
const SHOWN = 3

/**
 * #### Next Step
 * What to use after a product, for the same concern and the same part of the body. It takes the
 * product's concerns in order, and looks along each routine that's for one, for the nearest step
 * that has something. Often there's none, and **no next step is better than a wrong one.** What
 * goes with a Fragrance-Free product has no added scent either.
 */
export function nextStep(
  {products, vocabulary}: Pick<Shop, 'products' | 'vocabulary'>,
  product: Product,
  {routines}: Pick<ShopSettings, 'routines'> = sites.shop,
): Step | undefined {
  const plain = product.tags.stand.some(({slug}) => slug === sites.shop.scentFree)
  const isAt = ({kind, tags}: Product, {step, kinds}: Routine['steps'][number]) =>
    tags.step[0]?.slug === step && kinds.includes(kind)
  const shared = (other: Product, question: 'help' | 'made') =>
    other.tags[question].filter((tag) => product.tags[question].includes(tag)).length

  for (const direction of ['next', 'before'] as const)
    for (const concern of product.tags.help) {
      const candidates = routines.flatMap(({place, concerns, steps}) => {
        const at = concerns.includes(concern.slug)
          ? steps.findIndex((one) => isAt(product, one))
          : -1
        if (at < 0) return []
        const others = direction === 'next' ? steps.slice(at + 1) : steps.slice(0, at).reverse()
        return others.flatMap((one, away) => {
          const step = vocabulary.bySlug.get(one.step)
          const found = products.filter(
            (other) =>
              isAt(other, one) &&
              other.tags.help.includes(concern) &&
              (!plain || other.scent.is !== 'added'),
          )
          return step && found.length > 0 ? [{place, step, away, found}] : []
        })
      })
      const [nearest] = candidates.sort((a, b) => a.away - b.away)
      if (nearest)
        return {
          direction,
          place: nearest.place,
          step: nearest.step,
          concern,
          products: nearest.found
            .sort(
              (a, b) =>
                shared(b, 'help') - shared(a, 'help') ||
                shared(b, 'made') - shared(a, 'made') ||
                a.title.localeCompare(b.title, 'en'),
            )
            .slice(0, SHOWN),
        }
    }
  return undefined
}

/** One tag in common is too little to call two things alike: many share Plastic-Free. */
const ENOUGH = 2

/** #### Guides Beside: those that name a product, and apart from them, those its tags find. */
export function guidesBeside(
  {guides}: Pick<Shop, 'guides'>,
  product: Product,
): {byHand: Guide[]; byTags: {guide: Guide; shared: Concept[]}[]} {
  const own = new Set(allTags(product))
  return {
    byHand: guides.filter(({products}) => products.includes(product)),
    byTags: guides
      .filter(({products}) => !products.includes(product))
      .map((guide) => ({guide, shared: allTags(guide).filter((tag) => own.has(tag))}))
      .filter(({shared}) => shared.length >= ENOUGH)
      .sort((a, b) => b.shared.length - a.shared.length)
      .slice(0, SHOWN),
  }
}

/** #### By Step: products under the routine step each has, in the vocabulary's order. */
export function byStep(
  {answers}: Pick<Shop, 'answers'>,
  products: readonly Product[],
): {step: Concept | undefined; products: Product[]}[] {
  const steps = [...answers.step.tops, undefined]
  return steps
    .map((step) => ({step, products: products.filter(({tags}) => tags.step[0] === step)}))
    .filter((group) => group.products.length > 0)
}

/** What matters most to keep when looking for others like something. */
const KEEP = ['help', 'made', 'step', 'stand'] as const satisfies readonly Question[]

/**
 * #### Others Like
 * As much of a product's own sentence as something else fits too. All of it usually finds only
 * the product itself.
 */
export function othersLike(
  shop: Pick<Shop, 'products'>,
  product: Product,
): {sentence: Sentence; count: number} | undefined {
  const filled = KEEP.filter((question) => product.tags[question].length > 0)
  for (let size = filled.length; size > 0; size--)
    for (const kept of combinations(filled, size)) {
      const choices = Object.fromEntries(kept.map((one) => [one, product.tags[one][0]]))
      const sentence: Sentence = {choices, noScent: false}
      const count = fitting(shop, sentence).length - 1
      if (count > 0) return {sentence, count}
    }
  return undefined
}
