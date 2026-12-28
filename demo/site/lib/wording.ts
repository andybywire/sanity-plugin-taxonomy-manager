import {QUESTIONS, type Question} from '../settings.ts'
import type {Tags} from './shop.ts'
import type {Concept} from './vocabulary.ts'

/**
 * #### Wording
 * How each term reads inside a sentence, by the last part of its address. A label is written to
 * stand alone, "Giving Back", and a sentence needs "that gives back". **Every term has a line
 * here,** and a test reads the vocabularies to be sure of it.
 *
 * Each is what follows its question's usual lead: "Shop products **for** dry skin". Where that lead
 * doesn't fit, the line has its own, first. One that starts with a verb has a last part too, for
 * several products and not one: "that give back".
 */
const WORDING: Readonly<
  Record<string, string | readonly [lead: string, words: string, forSeveral?: string]>
> = {
  // Shop products for …
  'skin-concerns': 'a skin concern',
  'dry-skin': 'dry skin',
  'oily-skin': 'oily skin',
  'sensitive-skin': 'sensitive skin',
  breakouts: 'breakouts',
  'dull-skin': 'dull skin',
  'rough-patches': 'rough patches',
  'razor-bumps': 'razor bumps',
  'body-odor': 'body odor',
  'chapped-lips': 'chapped lips',
  'hair-concerns': 'a scalp or hair concern',
  'flaky-scalp': 'a flaky scalp',
  'oily-scalp': 'an oily scalp',
  'dry-hair': 'dry hair',
  frizz: 'frizz',
  'limp-hair': 'limp hair',
  'color-fading': 'fading hair color',
  'oral-concerns': 'an oral care concern',
  plaque: 'plaque buildup',
  'bad-breath': 'bad breath',
  'sensitive-teeth': 'sensitive teeth',
  'surface-stains': 'surface stains',

  // made with …
  'oils-butters': 'a plant oil or butter',
  'shea-butter': 'shea butter',
  'cocoa-butter': 'cocoa butter',
  'coconut-oil': 'coconut oil',
  'olive-oil': 'olive oil',
  'jojoba-oil': 'jojoba oil',
  'argan-oil': 'argan oil',
  'clays-exfoliants': 'a clay or exfoliant',
  'kaolin-clay': 'kaolin clay',
  charcoal: 'activated charcoal',
  'ground-oats': 'ground oats',
  'coffee-grounds': 'coffee grounds',
  botanicals: 'a botanical extract',
  'aloe-vera': 'aloe vera',
  calendula: 'calendula',
  chamomile: 'chamomile',
  peppermint: 'peppermint',
  rosemary: 'rosemary',
  'tea-tree': 'tea tree oil',
  'cleansing-bases': 'a cleansing base',
  'castile-soap': 'castile soap',
  'coconut-surfactants': 'coconut surfactants',
  minerals: 'minerals',
  'zinc-oxide': 'zinc oxide',
  'baking-soda': 'baking soda',
  'calcium-carbonate': 'calcium carbonate',
  'sea-salt': 'sea salt',

  // that are …, or for one product, that’s …
  refillable: 'refillable',
  'plastic-free': 'plastic-free',
  'fragrance-free': 'fragrance-free',
  waterless: 'waterless',
  'locally-made': 'locally made',
  biodegradable: 'biodegradable',
  'small-batch': 'made in small batches',
  'giving-back': ['that', 'gives back', 'give back'],
  upcycled: ['that', 'contains upcycled ingredients', 'contain upcycled ingredients'],
  traceable: ['with', 'traceable sourcing'],
  'built-to-last': 'built to last',

  // to …
  cleanse: 'cleanse',
  exfoliate: 'exfoliate',
  mask: 'use as a mask',
  moisturize: 'moisturize',
  shave: 'shave with',
  shampoo: 'shampoo with',
  condition: 'condition with',
  style: 'style with',
  brush: 'brush with',
  floss: 'floss with',
  deodorize: 'deodorize',
}

/** The shopper's sentence is about products, and a product's own is about one. */
type About = 'several' | 'one'

const LEADS: Readonly<Record<About, Readonly<Record<Question, string>>>> = {
  several: {help: 'for', made: 'made with', stand: 'that are', step: 'to'},
  one: {help: 'for', made: 'made with', stand: 'that’s', step: 'to'},
}

/** How the shopper's sentence starts. */
export const OPENING = 'Shop products'

/** What an empty blank says: any answer to its question will do. */
const EMPTY: Readonly<Record<Question, readonly [lead: string, words: string]>> = {
  help: ['for', 'any use'],
  made: ['made with', 'any ingredient'],
  stand: ['with', 'any features'],
  step: ['to', 'use at any step'],
}

type Named = Pick<Concept, 'slug' | 'label'>

export const hasWording = ({slug}: Named) => Object.hasOwn(WORDING, slug)

const phrase = (
  question: Question,
  concept: Named,
  about: About = 'several',
): readonly [string, string] => {
  // A term added since still reads as something, if not always as English.
  const said = hasWording(concept) ? WORDING[concept.slug] : concept.label.toLowerCase()
  if (typeof said === 'string') return [LEADS[about][question], said]
  const [lead, one, several = one] = said
  return [lead, about === 'one' ? one : several]
}

/** #### Words: a term as it reads in the shopper's sentence, or what its blank says with nothing chosen. */
export const words = (question: Question, concept?: Named): string =>
  (concept ? phrase(question, concept) : EMPTY[question])[1]

/** A term with the words before it: "that give back". For a sentence with only one blank. */
export const withLead = (question: Question, concept: Named): string =>
  phrase(question, concept).join(' ')

export type SentencePart = {
  question: Question
  /** What comes before the blank: "made with". */
  lead: string
  words: string
  /** What fills it. */
  concept?: Concept
}

/** #### Sentence Parts: the four blanks, in order, each with the words that lead to it. */
export const sentenceParts = (choices: Partial<Record<Question, Concept>>): SentencePart[] =>
  QUESTIONS.map((question) => {
    const concept = choices[question]
    const [lead, said] = concept ? phrase(question, concept) : EMPTY[question]
    return {question, lead, words: said, concept}
  })

/** The whole sentence as text, for a page's title and for reading over. */
export const sentenceText = (choices: Partial<Record<Question, Concept>>): string =>
  `${OPENING} ${sentenceParts(choices)
    .map(({lead, words: said}) => `${lead} ${said}`)
    .join(', ')}.`

/** Only the blanks that are filled: "Shop products for dry skin, to cleanse." */
export const shortSentence = (choices: Partial<Record<Question, Concept>>): string => {
  const filled = sentenceParts(choices).filter(({concept}) => concept)
  return `${OPENING} ${filled.map(({lead, words: said}) => `${lead} ${said}`).join(', ')}.`
}

/** Text, or a term to link. */
export type AboutPart = string | {concept: Concept; words: string}

/**
 * #### About Parts
 * A thing's own tags as a sentence: "For dry skin, made with aloe vera and calendula, to use as a
 * mask." Tags with the same lead share it. Empty for a thing with no tags.
 */
export function aboutParts(tags: Tags): AboutPart[] {
  const clauses = QUESTIONS.flatMap((question) => {
    const byLead = Map.groupBy(tags[question], (concept) => phrase(question, concept, 'one')[0])
    // The usual lead first, and "with" last, where it can't be read as part of what's before it.
    const order = [LEADS.one[question], 'that', 'with']
    return [...byLead]
      .map(([lead, concepts]) => ({question, lead, concepts}))
      .sort((a, b) => order.indexOf(a.lead) - order.indexOf(b.lead))
  })
  if (clauses.length === 0) return []
  return [
    ...clauses.flatMap(({question, lead, concepts}, clause): AboutPart[] => [
      clause === 0 ? `${lead[0].toUpperCase()}${lead.slice(1)} ` : `, ${lead} `,
      ...concepts.flatMap((concept, at): AboutPart[] => {
        const joint = at === 0 ? [] : [at === concepts.length - 1 ? ' and ' : ', ']
        return [...joint, {concept, words: phrase(question, concept, 'one')[1]}]
      }),
    ]),
    '.',
  ]
}
