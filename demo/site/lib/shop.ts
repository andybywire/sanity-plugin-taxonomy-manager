import {QUESTIONS, type Question, type ShopSettings} from '../settings.ts'
import type {AutoTagRun} from './library.ts'
import {scentOf, type Scent} from './scents.ts'
import {
  ancestors,
  buildVocabulary,
  type Concept,
  type RawConcept,
  type RawScheme,
  type Vocabulary,
} from './vocabulary.ts'

/**
 * #### Shop
 * Products and guides, each tagged from four small vocabularies that ask one question each. Tags
 * say what a thing is *about*, and are kept apart from facts, such as its ingredient list.
 */

type RawTags = Partial<Record<Question, (string | null)[] | null>>

export type RawProduct = {
  _id: string
  slug: string
  title: string
  /** Shopify's product type: "Bar Soap". */
  kind: string
  shortDescription?: string | null
  /** Shopify's description, as HTML. Some products have only this. */
  storeText?: string | null
  body?: unknown[] | null
  ingredientList?: string | null
  certifications?: string[] | null
  price?: number | null
  optionName?: string | null
  variants?: ({title?: string | null; price?: number | null} | null)[] | null
  tags?: RawTags | null
}

export type RawGuide = {
  _id: string
  slug: string
  title: string
  shortDescription?: string | null
  body?: unknown[] | null
  publishedOn?: string | null
  products?: (string | null)[] | null
  tags?: RawTags | null
}

export type RawCollection = {
  _id: string
  slug: string
  title: string
  storeText?: string | null
  kind?: string | null
}

export type RawShop = {
  schemes: (RawScheme & {concepts?: string[] | null})[]
  concepts: RawConcept[]
  products: RawProduct[]
  guides: RawGuide[]
  collections: RawCollection[]
}

export type Tags = Readonly<Record<Question, readonly Concept[]>>

/** What a product and a guide share. */
export type Tagged = {
  id: string
  slug: string
  title: string
  description: string
  body: unknown[]
  /** In the order an editor put them: the first is what it's most about. */
  tags: Tags
}

export type Product = Tagged & {
  kind: string
  /** The lowest, where sizes differ. */
  price: number
  /** What its variants differ by, "Size", and each with its price. None for a product with one. */
  sizes: {by: string; list: {title: string; price: number}[]} | undefined
  ingredients: string
  certifications: string[]
  scent: Scent
}

export type Guide = Tagged & {publishedOn: string; products: Product[]}

export type Collection = {
  id: string
  slug: string
  title: string
  description: string
  kind: string
  products: Product[]
}

/** One question's vocabulary: its scheme and its concepts, the top ones in the scheme's order. */
export type Answers = Pick<Vocabulary, 'scheme' | 'concepts' | 'tops'>

export type Shop = {
  answers: Readonly<Record<Question, Answers>>
  /** All four vocabularies' concepts together. Their addresses don't clash. */
  vocabulary: Vocabulary
  questionOf: (concept: Concept) => Question
  products: Product[]
  guides: Guide[]
  collections: Collection[]
  product: (slug: string) => Product | undefined
  guide: (slug: string) => Guide | undefined
  collection: (slug: string) => Collection | undefined
}

/** Shopify's descriptions are HTML, and these are shown and searched as text. */
export const plainText = (html: string | null | undefined): string =>
  (html ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&nbsp;', ' ')
    .replaceAll('&amp;', '&')
    .replace(/\s+/g, ' ')
    .trim()

const byTitle = (a: {title: string}, b: {title: string}) => a.title.localeCompare(b.title, 'en')

type Settings = Pick<ShopSettings, 'conceptPrefix' | 'questions'>

export type Vocabularies = Pick<Shop, 'answers' | 'vocabulary' | 'questionOf'>

/**
 * #### Build Vocabularies
 * The four, linked up once. Every set of tags on the same content is built on the same ones, so
 * that a concept in one is the same concept in the other and they can be compared.
 */
export function buildVocabularies(
  raw: Pick<RawShop, 'schemes' | 'concepts'>,
  settings: Settings,
): Vocabularies {
  // Built as one, since a related concept may be in another of the four.
  const vocabulary = buildVocabulary(
    {
      _id: '',
      schemeId: '',
      title: '',
      topConcepts: raw.schemes.flatMap((s) => s.topConcepts ?? []),
    },
    raw.concepts,
    settings.conceptPrefix,
  )
  const questions = new Map<Concept, Question>()
  const answers = Object.fromEntries(
    QUESTIONS.map((question): [Question, Answers] => {
      const {schemeId} = settings.questions[question]
      const scheme = raw.schemes.find((one) => one.schemeId === schemeId)
      if (!scheme) throw new Error(`No scheme ${schemeId}`)
      const members = new Set([...(scheme.topConcepts ?? []), ...(scheme.concepts ?? [])])
      const concepts = vocabulary.concepts.filter(({id}) => members.has(id))
      for (const concept of concepts) questions.set(concept, question)
      return [
        question,
        {
          scheme: {title: scheme.title, iri: `${scheme.baseIri ?? ''}${schemeId}`},
          concepts,
          tops: (scheme.topConcepts ?? []).flatMap((id) => vocabulary.byId.get(id) ?? []),
        },
      ]
    }),
  ) as Record<Question, Answers>
  return {answers, vocabulary, questionOf: (concept) => questions.get(concept)!}
}

/**
 * #### Build Shop
 *
 * @param tagsOf - a document's tags, where they aren't its own: AutoTag's
 */
export function buildShop(
  raw: Pick<RawShop, 'products' | 'guides' | 'collections'>,
  vocabularies: Vocabularies,
  tagsOf?: (type: 'product' | 'guide', slug: string) => RawTags,
): Shop {
  const {vocabulary, questionOf} = vocabularies
  const tags = (type: 'product' | 'guide', slug: string, stored: RawTags | null | undefined) => {
    const given = tagsOf ? tagsOf(type, slug) : stored
    return Object.fromEntries(
      QUESTIONS.map((question) => [
        question,
        [
          ...new Set(
            (given?.[question] ?? []).flatMap((id) => {
              const concept = id ? vocabulary.byId.get(id) : undefined
              return concept && questionOf(concept) === question ? [concept] : []
            }),
          ),
        ],
      ]),
    ) as unknown as Tags
  }

  const products = raw.products
    .filter(({slug, title}) => slug && title)
    .map((one): Product => {
      const variants = (one.variants ?? []).flatMap((variant) =>
        variant?.title && typeof variant.price === 'number'
          ? [{title: variant.title, price: variant.price}]
          : [],
      )
      return {
        id: one._id,
        slug: one.slug,
        title: one.title,
        kind: one.kind,
        description: one.shortDescription || plainText(one.storeText),
        body: one.body ?? [],
        tags: tags('product', one.slug, one.tags),
        price: one.price ?? Math.min(...variants.map(({price}) => price), Infinity),
        sizes: variants.length > 1 ? {by: one.optionName ?? 'Size', list: variants} : undefined,
        ingredients: one.ingredientList ?? '',
        certifications: one.certifications ?? [],
        scent: scentOf(one),
      }
    })
    .sort(byTitle)
  const productById = new Map(products.map((product) => [product.id, product]))

  const guides = raw.guides
    .filter(({slug, title}) => slug && title)
    .map((one): Guide => ({
      id: one._id,
      slug: one.slug,
      title: one.title,
      description: one.shortDescription ?? '',
      body: one.body ?? [],
      tags: tags('guide', one.slug, one.tags),
      publishedOn: one.publishedOn ?? '',
      products: [
        ...new Set((one.products ?? []).flatMap((id) => (id && productById.get(id)) || [])),
      ],
    }))
    .sort(byTitle)

  const collections = raw.collections
    .filter(({slug, title}) => slug && title)
    .map((one): Collection => ({
      id: one._id,
      slug: one.slug,
      title: one.title,
      description: plainText(one.storeText),
      kind: one.kind ?? '',
      products: products.filter(({kind}) => kind === one.kind),
    }))
    .sort(byTitle)

  const finder = <One extends {slug: string}>(list: One[]) => {
    const bySlug = new Map(list.map((one) => [one.slug, one]))
    return (slug: string) => bySlug.get(slug)
  }
  return {
    ...vocabularies,
    products,
    guides,
    collections,
    product: finder(products),
    guide: finder(guides),
    collection: finder(collections),
  }
}

/** #### AutoTag's Shop Tags: what its saved run gave a document, by question. */
export function autoTagShopTags(
  run: AutoTagRun,
  raw: RawShop,
  {questions, types}: Pick<ShopSettings, 'questions' | 'types'>,
): (type: 'product' | 'guide', slug: string) => RawTags {
  const labelOf = new Map(raw.concepts.map(({_id, prefLabel}) => [_id, prefLabel]))
  // The run names tags by label, which is only sure to be unique within its scheme.
  const idsIn = new Map(
    raw.schemes.map(({schemeId, topConcepts, concepts}) => [
      schemeId,
      new Map([...(topConcepts ?? []), ...(concepts ?? [])].map((id) => [labelOf.get(id), id])),
    ]),
  )
  return (type, slug) => {
    const given = run.documents[`${types[type]}/${slug}`]?.given
    return Object.fromEntries(
      QUESTIONS.map((question) => {
        const {field, schemeId} = questions[question]
        const ids = idsIn.get(schemeId)
        return [question, (given?.[field] ?? []).flatMap((label) => ids?.get(label) ?? [])]
      }),
    )
  }
}

/** Every tag on something, whichever question it answers. */
export const allTags = ({tags}: Pick<Tagged, 'tags'>): Concept[] =>
  QUESTIONS.flatMap((question) => tags[question])

/**
 * #### Is Tagged
 * Whether something is tagged with a concept or with anything beneath it. The tag that makes it
 * so, or `undefined`.
 */
export const tagFor = (
  {tags}: Pick<Tagged, 'tags'>,
  question: Question,
  concept: Concept,
): Concept | undefined =>
  tags[question].find((tag) => tag === concept) ??
  tags[question].find((tag) => ancestors(tag).has(concept))

export type ShopComparison = Record<'kept' | 'added' | 'removed', Concept[]>

/** #### Compare Shop Tags: what the review kept of AutoTag's tags, added and removed. */
export function compareShopTags(
  reviewed: Pick<Tagged, 'tags'>,
  given: Pick<Tagged, 'tags'>,
): ShopComparison {
  const [right, first] = [allTags(reviewed), allTags(given)]
  return {
    kept: first.filter((tag) => right.includes(tag)),
    added: right.filter((tag) => !first.includes(tag)),
    removed: first.filter((tag) => !right.includes(tag)),
  }
}
