import assert from 'node:assert/strict'
import {test} from 'node:test'

import {article, library, vocabulary} from './fixture.ts'
import {autoTagTags, buildLibrary, compareTags, nearestWithArticles} from './library.ts'
import {branches} from './branch.ts'
import {ancestors, buildVocabulary, descendants} from './vocabulary.ts'

const topic = (from: ReturnType<typeof vocabulary>, slug: string) => from.bySlug.get(slug)!
const labels = (list: Iterable<{label: string}>) => [...list].map(({label}) => label)

test('concepts link up, down and across, and a missing one is dropped', () => {
  const all = vocabulary()
  assert.deepEqual(labels(topic(all, 'stroke').broader), ['Brain', 'Heart'])
  assert.deepEqual(labels(topic(all, 'heart').narrower), ['Heart Attack', 'Stroke'])
  assert.deepEqual(labels(topic(all, 'heart-attack').related), ['Chest Exam'])
  assert.deepEqual(labels(topic(all, 'chest-exam').related), ['Heart Attack'], 'stored one way')
  assert.deepEqual(labels(descendants(topic(all, 'conditions'))).length, 8)
  assert.equal(topic(all, 'heart-attack').iri, 'https://example.com/HEART-ATTACK')
})

test('a concept with none of the optional fields is still whole', () => {
  const bare = buildVocabulary(
    {_id: 's', schemeId: 'S', title: 'T'},
    [{_id: 'x', conceptId: 'X', prefLabel: 'Bare'}],
    'c-',
  )
  const [concept] = bare.concepts
  assert.deepEqual(
    [concept.altLabels, concept.hiddenLabels, concept.related, concept.exactMatches],
    [[], [], [], []],
  )
  assert.equal(concept.slug, 'x', 'an id without the prefix is its own address')
})

test('a loop of broader concepts ends', () => {
  const looped = buildVocabulary(
    {_id: 's', schemeId: 'S', title: 'T'},
    [
      {_id: 'a', conceptId: 'A', prefLabel: 'A', broader: ['b']},
      {_id: 'b', conceptId: 'B', prefLabel: 'B', broader: ['a']},
    ],
    '',
  )
  assert.deepEqual(labels(ancestors(looped.concepts[0])), ['B'])
})

test('a topic counts each article beneath it once, and lists its own with the primary first', () => {
  const lib = library([
    article('b-both', ['stroke', 'heart-attack']),
    article('c-main', ['heart-attack']),
    article('a-side', ['chest-exam', 'heart-attack']),
  ])
  const attack = topic(lib.vocabulary, 'heart-attack')
  assert.deepEqual(
    lib.tagged(attack).map(({slug}) => slug),
    ['c-main', 'a-side', 'b-both'],
  )
  assert.equal(lib.within(topic(lib.vocabulary, 'heart')).length, 3)
  assert.equal(lib.tagged(topic(lib.vocabulary, 'heart')).length, 0)
})

test('a primary topic counts even when the list leaves it out', () => {
  const lib = library([{...article('x', ['stroke']), primaryTag: 'c-heart-attack'}])
  assert.deepEqual(labels(lib.articles[0].topics), ['Heart Attack', 'Stroke'])
})

test('an article with no tags is still an article', () => {
  const lib = library([{_id: 'a', slug: 'plain', title: 'Plain', tags: null, primaryTag: null}])
  assert.deepEqual(lib.bySlug.get('plain')?.topics, [])
})

test("AutoTag's tags come from its run by name, and a name that's gone is left out", () => {
  const all = vocabulary()
  const run = {documents: {'post/x': {given: {tags: ['Stroke', 'Renamed'], main: ['Stroke']}}}}
  const tagsOf = autoTagTags(run, all, {type: 'post', tags: 'tags', primaryTag: 'main'})
  const lib = buildLibrary(all, [article('x', ['heart-attack']), article('y', [])], tagsOf)
  assert.deepEqual(labels(lib.bySlug.get('x')!.topics), ['Stroke'])
  assert.deepEqual(lib.bySlug.get('y')!.topics, [])
})

test('tags are compared as kept, added and removed', () => {
  const all = vocabulary()
  const [attack, stroke, exam] = ['heart-attack', 'stroke', 'chest-exam'].map((s) => topic(all, s))
  const {kept, added, removed} = compareTags([attack, exam], [attack, stroke])
  assert.deepEqual([kept, added, removed].map(labels), [
    ['Heart Attack'],
    ['Chest Exam'],
    ['Stroke'],
  ])
})

test('a topic with no articles points to the closest that have some, top topics last', () => {
  const lib = library([article('x', ['chest-exam']), article('y', ['stroke'])])
  const near = nearestWithArticles(lib, topic(lib.vocabulary, 'heart-attack'))
  assert.deepEqual(
    near.map(({concept, how}) => [concept.label, how]),
    [
      ['Chest Exam', 'related'],
      ['Heart', 'broader'],
      ['Stroke', 'beside'],
    ],
  )
  const only = nearestWithArticles(lib, topic(lib.vocabulary, 'x-ray'))
  assert.deepEqual(labels(only.map(({concept}) => concept)), ['Chest Exam'])
})

test('the tree shows every way down to a topic, and what is right beneath it', () => {
  const all = vocabulary()
  const draw = (list: ReturnType<typeof branches>): unknown[] =>
    list.map(({concept, focus, children, more}) => [
      `${focus ? '*' : ''}${concept.label} +${more}`,
      ...draw(children),
    ])
  assert.deepEqual(draw(branches(all, [topic(all, 'stroke')])), [
    ['Conditions +1', ['Brain +0', ['*Stroke +0']], ['Heart +1', ['*Stroke +0']]],
  ])
  assert.deepEqual(draw(branches(all, [topic(all, 'heart')])), [
    ['Conditions +2', ['*Heart +0', ['Heart Attack +0'], ['Stroke +0']]],
  ])
})
