/**
 * #### Demo Package Registry
 * What each demo package is made of: its document types, its schemes, and the prefix its ids
 * carry (`docs/development/demo-packages/plan.md`). The Studio's workspaces, the embeddings
 * projection and the load tools all read it, so the three can't disagree.
 *
 * **Identifiers are fixed.** Fields name a scheme by its `schemeId`, so one that changed would
 * leave its fields pointing at nothing. Human Past keeps the ones it has on `autotag`; the rest
 * were each derived once from a hash of the document id.
 *
 * Data only: nothing here imports React or Sanity, so a script can read it as it is.
 */

/** The one dataset the packages share. */
export const DEMO_DATASET = 'demo'

/** A document type's text, as the embeddings projection names it. */
export type Embedded = 'standard' | 'shopify' | null

export type DemoType = {
  name: string
  /**
   * `standard` embeds `title`, `shortDescription` and `body`. `shopify` does too, with the title
   * read from `store`, where Sanity Connect writes it. `null` isn't embedded.
   */
  embedded: Embedded
}

export type DemoScheme = {id: string; schemeId: string; title: string}

export type DemoPackage = {
  /** The folder under `packages/`, and the name the load tools take. */
  name: string
  /** The organization's kind, for the workspace menu. */
  title: string
  /** What every id in the package starts with, except the shop's synced documents. */
  idPrefix: string
  baseIri: string
  schemes: readonly DemoScheme[]
  types: readonly DemoType[]
}

const standard = (...names: string[]): DemoType[] =>
  names.map((name) => ({name, embedded: 'standard'}))

export const humanPast = {
  name: 'human-past',
  title: 'Cultural Heritage',
  idPrefix: 'past-',
  baseIri: 'https://example.com/human-past/',
  schemes: [{id: 'past-scheme-human-past', schemeId: '1Gy2ky', title: 'Human Past'}],
  types: standard('pastArticle', 'pastPost', 'pastPage'),
} as const satisfies DemoPackage

export const travel = {
  name: 'travel',
  title: 'Responsible Travel',
  idPrefix: 'travel-',
  baseIri: 'https://example.com/travel/',
  schemes: [
    {id: 'travel-scheme-interests', schemeId: 'lXgW8u', title: 'Traveler Interests'},
    {id: 'travel-scheme-practices', schemeId: 'SuedB2', title: 'Responsible Practices'},
  ],
  types: standard('travelGuide', 'travelStory'),
} as const satisfies DemoPackage

export const shop = {
  name: 'shop',
  title: 'Eco Personal Care',
  idPrefix: 'shop-',
  baseIri: 'https://example.com/shop/',
  schemes: [
    {id: 'shop-scheme-concerns', schemeId: 'pTFIUQ', title: 'Skin and Hair Concerns'},
    {id: 'shop-scheme-ingredients', schemeId: 'WPyFkR', title: 'Key Ingredients'},
    {id: 'shop-scheme-values', schemeId: 'Odtrd1', title: 'Product Values'},
    {id: 'shop-scheme-routine', schemeId: 'SR36LQ', title: 'Routine Steps'},
  ],
  types: [
    {name: 'product', embedded: 'shopify'},
    ...standard('shopGuide'),
    {name: 'productVariant', embedded: null},
    {name: 'collection', embedded: null},
  ],
} as const satisfies DemoPackage

export const university = {
  name: 'university',
  title: 'University',
  idPrefix: 'uni-',
  baseIri: 'https://example.com/university/',
  schemes: [{id: 'uni-scheme-subjects', schemeId: 'eZClcj', title: 'Academic Subjects'}],
  types: standard('uniProgram', 'uniCourse', 'uniResearcher'),
} as const satisfies DemoPackage

export const health = {
  name: 'health',
  title: 'Patient Education',
  idPrefix: 'health-',
  baseIri: 'https://example.com/health/',
  schemes: [{id: 'health-scheme-topics', schemeId: 'gsANvZ', title: 'Health Topics'}],
  types: standard('healthArticle'),
} as const satisfies DemoPackage

export const museum = {
  name: 'museum',
  title: 'Museum Collection',
  idPrefix: 'museum-',
  baseIri: 'https://example.com/museum/',
  schemes: [{id: 'museum-scheme-themes', schemeId: '25utzW', title: 'Collection Themes'}],
  types: standard('museumObject', 'museumExhibition'),
} as const satisfies DemoPackage

/** Every package, in the order the workspace menu lists them. */
export const demoPackages: readonly DemoPackage[] = [
  humanPast,
  travel,
  shop,
  university,
  health,
  museum,
]

/** The branches fields are filtered to, by the `conceptId` of the concept at the top. */
export const branches = {
  /** Human Past › Research Methods. */
  pastMethods: 'Wn01BN',
  /** Academic Subjects › Research Methods. */
  uniMethods: '0CoxEl',
} as const
