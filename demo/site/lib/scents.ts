import {sites} from '../settings.ts'
import type {Product, RawProduct} from './shop.ts'

/**
 * #### Scents
 * Which products have scent added, read from their ingredient lists. **This is a fact, not a
 * tag:** the Fragrance-Free tag says a product is *about* having no scent, and far more products
 * simply have none.
 *
 * The lists are the package's own (`demo/packages/shop/scented-ingredients.md`, which has the
 * reason for each), and a test says so if the first one differs. An ingredient counts when it's an aromatic oil, or an extract or powder that's
 * there for its scent or flavor. A close call counts, because showing a scented product as
 * unscented is the worse mistake.
 */
export const SCENTED: ReadonlySet<string> = new Set([
  'lavender essential oil',
  'bergamot essential oil',
  'cedarwood essential oil',
  'chamomile essential oil',
  'german chamomile essential oil',
  'cypress essential oil',
  'eucalyptus essential oil',
  'orange essential oil',
  'peppermint essential oil',
  'rosemary essential oil',
  'sandalwood essential oil',
  'tea tree essential oil',
  'essential oils vary by bar',
  'bergamot peel oil',
  'lemon peel oil',
  'cinnamon bark oil',
  'orange blossom extract',
  'vanilla extract',
  'chamomile extract',
  'chamomile flower powder',
  'clove powder',
  'rosemary leaf powder',
])

/** An ingredient the written list hasn't caught up with, but whose name says what it is. */
const SOUNDS_SCENTED = /\b(essential oils?|fragrance|parfum|perfume)\b/

/** A list that says it isn't the whole list can't show that nothing is scented. */
const OPEN_ENDED = /\bvar(y|ies)\b|\bmay be included\b/i

const TOOL_KIND = 'Tools and Accessories'
/** Tools the shop files under another kind. "Unscented" says nothing about a razor. */
const TOOLS = new Set([
  'birch-shaving-brush',
  'double-edge-blades',
  'everyday-safety-razor',
  'beechwood-wide-comb',
])

export type Scent =
  | {is: 'none added'}
  /** With the ingredients that scent it, as its list spells them. */
  | {is: 'added'; by: string[]}
  /** Its list leaves something open, or it has no list. */
  | {is: 'unknown'}
  | {is: 'a tool'}

export function scentOf({
  slug,
  kind,
  ingredientList,
}: Pick<RawProduct, 'slug' | 'kind' | 'ingredientList'>): Scent {
  if (kind === TOOL_KIND || TOOLS.has(slug)) return {is: 'a tool'}
  // Whole parts only: "rosemary leaf extract" keeps oils fresh, and isn't there for its scent.
  const parts = (ingredientList ?? '')
    .split(/[,;]/)
    .map((part) => part.trim())
    .filter(Boolean)
  const by = parts.filter((part) => {
    const name = part.toLowerCase()
    return SCENTED.has(name) || SOUNDS_SCENTED.test(name)
  })
  if (by.length > 0) return {is: 'added', by}
  return parts.length === 0 || OPEN_ENDED.test(ingredientList ?? '')
    ? {is: 'unknown'}
    : {is: 'none added'}
}

/**
 * #### Contradicts Its List
 * The scented ingredients of a product tagged Fragrance-Free, or `undefined` for any other. **The
 * best case for reviewing tags:** a term defined by what's missing gets matched on the thing itself.
 */
export const contradictsItsList = ({tags, scent}: Pick<Product, 'tags' | 'scent'>) =>
  scent.is === 'added' && tags.stand.some(({slug}) => slug === sites.shop.scentFree)
    ? scent.by
    : undefined
