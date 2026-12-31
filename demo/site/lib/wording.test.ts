import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'

import {QUESTIONS, sites, type Question} from '../settings.ts'
import {aboutParts, hasWording, sentenceParts, sentenceText, words} from './wording.ts'
import type {Concept} from './vocabulary.ts'

/** Every concept in the package's own vocabularies, by the question it answers. */
type Row = {
  _id: string
  _type: string
  prefLabel: string
  schemeId?: string
  topConcepts?: {_ref: string}[]
  concepts?: {_ref: string}[]
}
const rows = readFileSync(
  new URL('../../packages/shop/states/untagged.ndjson', import.meta.url),
  'utf8',
)
  .split('\n')
  .filter(Boolean)
  .map((line) => JSON.parse(line) as Row)
const all = QUESTIONS.flatMap((question) => {
  const scheme = rows.find(({schemeId}) => schemeId === sites.shop.questions[question].schemeId)!
  return [...(scheme.topConcepts ?? []), ...(scheme.concepts ?? [])].map(({_ref}) => ({
    question,
    concept: {
      slug: _ref.slice(sites.shop.conceptPrefix.length),
      label: rows.find(({_id}) => _id === _ref)!.prefLabel,
    } as Concept,
  }))
})
const say = (choices: Partial<Record<Question, string>>) =>
  sentenceText(
    Object.fromEntries(
      Object.entries(choices).map(([question, slug]) => [
        question,
        all.find(({concept}) => concept.slug === slug)!.concept,
      ]),
    ),
  )
const tags = (slugs: string[]) =>
  Object.fromEntries(
    QUESTIONS.map((question) => [
      question,
      slugs.flatMap((slug) =>
        all
          .filter((one) => one.question === question && one.concept.slug === slug)
          .map((one) => one.concept),
      ),
    ]),
  ) as Record<Question, Concept[]>

test('all 71 terms have wording of their own', () => {
  assert.equal(all.length, 71)
  assert.deepEqual(
    all.filter(({concept}) => !hasWording(concept)).map(({concept}) => concept.slug),
    [],
  )
})

test('each term makes a whole sentence, with one lead and no stray spaces or capitals', () => {
  for (const {question, concept} of all) {
    const text = sentenceText({[question]: concept})
    assert.match(text, /^Shop products for [a-z]/, text)
    assert.match(text, /, made with [a-z]/, text)
    assert.match(text, question === 'step' ? /, to [a-z][^,]*\.$/ : /, for any step\.$/, text)
    assert.match(text, /, (that are|that|with) [a-z]/, text)
    assert.doesNotMatch(text, / {2}|undefined| ,|\.\./, text)
    assert.doesNotMatch(text.slice(1), /[A-Z]/, text)
  }
})

test('the spec’s own examples read as it has them', () => {
  assert.equal(
    say({help: 'dry-skin', made: 'ground-oats', stand: 'fragrance-free', step: 'cleanse'}),
    'Shop products for dry skin, made with ground oats, that are fragrance-free, to cleanse.',
  )
  assert.match(say({stand: 'refillable'}), /, that are refillable,/)
  assert.match(say({stand: 'giving-back'}), /, that give back,/)
  assert.match(say({stand: 'upcycled'}), /, that contain upcycled ingredients,/)
  assert.match(say({stand: 'traceable'}), /, with traceable sourcing,/)
  assert.match(say({made: 'aloe-vera'}), /, made with aloe vera,/)
})

test('an empty sentence says what each blank is for', () => {
  assert.equal(
    sentenceText({}),
    'Shop products for any use, made with any ingredient, with any features, for any step.',
  )
})

test('a term with no wording yet falls back to its label', () => {
  const fresh = {slug: 'brand-new', label: 'Brand New Thing'} as Concept
  assert.equal(words('help', fresh), 'brand new thing')
})

test('each part has its question, so the page can make it a blank', () => {
  assert.deepEqual(
    sentenceParts({}).map(({question}) => question),
    [...QUESTIONS],
  )
})

const about = (...slugs: string[]) =>
  aboutParts(tags(slugs))
    .map((part) => (typeof part === 'string' ? part : part.words))
    .join('')

test('a product’s tags make a sentence of its own, with several in one part', () => {
  assert.equal(
    about('dry-skin', 'sensitive-skin', 'aloe-vera', 'calendula', 'mask'),
    'For dry skin and sensitive skin, made with aloe vera and calendula, to use as a mask.',
  )
  assert.equal(
    about('refillable', 'giving-back', 'plastic-free', 'floss'),
    'That’s refillable and plastic-free, that gives back, to floss with.',
  )
  assert.equal(
    about('traceable', 'giving-back', 'cleanse'),
    'That gives back, with traceable sourcing, to cleanse.',
  )
  assert.equal(about(), '')
})
