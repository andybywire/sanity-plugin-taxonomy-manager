import {buildLibrary, type RawArticle} from './library.ts'
import {buildVocabulary, type RawConcept} from './vocabulary.ts'

/** A small vocabulary and a few articles, by hand, for the tests. */
const concept = (id: string, broader: string[] = [], more: Partial<RawConcept> = {}) => ({
  _id: `c-${id}`,
  conceptId: id.toUpperCase(),
  prefLabel: id.replaceAll('-', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()),
  broader: broader.map((parent) => `c-${parent}`),
  ...more,
})

export const rawConcepts: RawConcept[] = [
  concept('conditions'),
  concept('tests'),
  concept('medicines'),
  concept('heart', ['conditions'], {altLabel: ['Heart disease']}),
  concept('heart-attack', ['heart'], {
    altLabel: ['Myocardial infarction', 'MI'],
    hiddenLabel: ['hart attack'],
    related: ['c-chest-exam', 'c-gone'],
    exactMatch: ['http://id.nlm.nih.gov/mesh/D009203'],
  }),
  concept('stroke', ['heart', 'brain']),
  concept('brain', ['conditions']),
  concept('heat-safety', ['conditions'], {altLabel: ['Heat stroke']}),
  concept('thyroid', ['heat-safety']),
  concept('underactive', ['thyroid']),
  concept('overactive', ['thyroid']),
  concept('chest-exam', ['tests']),
  concept('x-ray', ['tests'], {prefLabel: 'X-Ray', altLabel: null, hiddenLabel: null}),
  concept('acetaminophen', ['medicines'], {hiddenLabel: ['Tylenol']}),
]

export const scheme = {
  _id: 's',
  schemeId: 'S1',
  title: 'Topics',
  baseIri: 'https://example.com/',
  topConcepts: ['c-conditions', 'c-tests', 'c-medicines'],
}

export const article = (slug: string, tags: string[], more: Partial<RawArticle> = {}) => ({
  _id: `a-${slug}`,
  slug,
  title: slug.replaceAll('-', ' '),
  tags: tags.map((tag) => `c-${tag}`),
  primaryTag: tags[0] ? `c-${tags[0]}` : null,
  ...more,
})

export const vocabulary = () => buildVocabulary(scheme, rawConcepts, 'c-')
export const library = (articles: RawArticle[]) => buildLibrary(vocabulary(), articles)
