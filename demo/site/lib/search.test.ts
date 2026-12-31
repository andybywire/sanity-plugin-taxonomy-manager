import assert from 'node:assert/strict'
import {test} from 'node:test'

import {article, library, vocabulary} from './fixture.ts'
import {explainTopic, readQuery, search, topicsNamedLike} from './search.ts'
import {nameKeys, wordKeys, words} from './words.ts'

const lib = library([
  article('attack', ['heart-attack'], {title: 'A Bad Day', text: 'Pressure in the chest.'}),
  article('mild', ['x-ray'], {title: 'A Mild Cold', text: 'Mild and minimal strokes of luck.'}),
  article('stroke', ['stroke'], {title: 'Act Fast', text: 'A stroke is an emergency.'}),
  article('pills', ['acetaminophen'], {title: 'Pain Relief', text: 'One pill at school.'}),
])
const slugs = (query: string) => {
  const {plain, vocabulary: known, onlyVocabulary} = search(lib, query)
  const of = (list: typeof plain) => list.map(({article: {slug}}) => slug)
  return {plain: of(plain), known: of(known), only: [...onlyVocabulary].map(({slug}) => slug)}
}

test('words ignore capitals, accents, apostrophes and plurals', () => {
  const keys = (text: string) => words(text).map(({key}) => key)
  assert.deepEqual(keys("Alzheimer's ALLERGIES"), keys('alzheimers allergy'))
  assert.deepEqual(keys('Rashes, tests'), keys('rash test'))
  assert.deepEqual(keys('virus illness MIs'), ['virus', 'illness', 'mis'])
})

test('a hyphenated word is found whole, joined or by its parts', () => {
  assert.deepEqual(wordKeys('X-ray'), ['xray', 'x', 'ray'])
  assert.deepEqual(nameKeys('X-Ray'), ['xray', 'x ray'])
  for (const typed of ['x-ray', 'xray', 'X ray', 'x-rays'])
    assert.equal(readQuery(vocabulary(), typed)[0].topics[0]?.concept.label, 'X-Ray', typed)
})

test('MI finds Heart Attack and never "mild"', () => {
  assert.deepEqual(slugs('MI'), {plain: [], known: ['attack'], only: ['attack']})
})

test('a topic includes its narrower ones', () => {
  assert.deepEqual(slugs('heart disease').known, ['attack', 'stroke'])
})

test('the longest name wins: heat stroke is not Stroke', () => {
  const [part, ...rest] = readQuery(lib.vocabulary, 'heat stroke')
  assert.deepEqual(
    part.topics.map(({concept}) => concept.label),
    ['Heat Safety'],
  )
  assert.equal(rest.length, 0)
  assert.deepEqual(slugs('heat stroke').known, [])
})

test('an other name is said, and a hidden one never is', () => {
  const say = (query: string) => readQuery(lib.vocabulary, query)[0].topics.map(explainTopic)
  assert.deepEqual(say('mi'), ['MI is another name for Heart Attack.'])
  assert.deepEqual(say('tylenol'), ['Showing results for Acetaminophen.'])
  assert.deepEqual(say('hart attack'), ['Showing results for Heart Attack.'])
  const [hidden] = readQuery(lib.vocabulary, 'tylenol')[0].topics
  assert.equal(hidden.name, undefined)
})

test('every part of a search has to be met', () => {
  assert.deepEqual(slugs('tylenol at school').known, ['pills'])
  assert.deepEqual(slugs('heart attack school').known, [])
})

test('a word no topic has gives both columns the same', () => {
  assert.deepEqual(slugs('luck'), {plain: ['mild'], known: ['mild'], only: []})
})

test('common words are ignored, unless they are all there is', () => {
  assert.deepEqual(slugs('what is a stroke').known, slugs('stroke').known)
  assert.deepEqual(slugs('is').plain, ['stroke'])
  assert.deepEqual(slugs('').known, [])
  assert.deepEqual(slugs('?!').plain, [])
})

test("the vocabulary's column has everything plain search has", () => {
  for (const query of ['stroke', 'mild cold', 'heart', 'x-ray', 'pain relief at school', 'the']) {
    const {plain, known} = slugs(query)
    assert.deepEqual(
      plain.filter((slug) => !known.includes(slug)),
      [],
      query,
    )
  }
})

test('a hyphen in a search finds the words apart', () => {
  assert.deepEqual(slugs('mild-cold').plain, ['mild'])
})

test('a search that names no topic is offered those with its words, never by a hidden name', () => {
  const like = (query: string) => topicsNamedLike(lib.vocabulary, query).map(({label}) => label)
  assert.deepEqual(like('attack'), ['Heart Attack'])
  assert.deepEqual(like('exam chest'), ['Chest Exam'])
  assert.deepEqual(like('hart'), [])
  assert.deepEqual(like(''), [])
})

test('a word that ends in “ie” is compared like its plural', () => {
  for (const [one, many] of [
    ['foodie', 'foodies'],
    ['calorie', 'calories'],
    ['berry', 'berries'],
    ['pie', 'pies'],
  ])
    assert.deepEqual(wordKeys(one), wordKeys(many), many)
})
