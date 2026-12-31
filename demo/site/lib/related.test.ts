import assert from 'node:assert/strict'
import {test} from 'node:test'

import {article, library} from './fixture.ts'
import type {RawArticle} from './library.ts'
import {linkTopics, relatedArticles, relatedReason} from './related.ts'

/** The articles related to the first, as `slug: reason`. */
const from = (articles: RawArticle[]) => {
  const lib = library(articles)
  return relatedArticles(lib, lib.bySlug.get(articles[0].slug)!).map(
    ({article: {slug}, link}) => `${slug}: ${relatedReason(link)}`,
  )
}
/** Articles with nothing in common, so that no topic is on all of them. */
const others = [article('o1', ['x-ray']), article('o2', ['x-ray']), article('o3', [])]

test('a shared topic', () => {
  assert.deepEqual(
    from([article('one', ['heart-attack']), article('two', ['heart-attack']), ...others]),
    ['two: Also about Heart Attack'],
  )
})

test('a topic and its broader one, either way up', () => {
  assert.deepEqual(from([article('one', ['heart-attack']), article('two', ['heart']), ...others]), [
    'two: About Heart, which includes Heart Attack',
  ])
  assert.deepEqual(from([article('one', ['heart']), article('two', ['heart-attack']), ...others]), [
    'two: About Heart Attack, part of Heart',
  ])
})

test('two topics under the same specific parent', () => {
  assert.deepEqual(
    from([article('one', ['heart-attack']), article('two', ['stroke']), ...others]),
    ['two: About Stroke. Like Heart Attack, it’s part of Heart'],
  )
})

test('two topics marked as related', () => {
  assert.deepEqual(
    from([article('one', ['heart-attack']), article('two', ['chest-exam']), ...others]),
    ['two: About Chest Exam, related to Heart Attack'],
  )
})

test('top topics count for nothing: shared, as a parent, or as the parent of two', () => {
  assert.deepEqual(from([article('one', ['conditions']), article('two', ['conditions'])]), [])
  assert.deepEqual(from([article('one', ['heart']), article('two', ['conditions'])]), [])
  assert.deepEqual(from([article('one', ['heart']), article('two', ['brain'])]), [])
})

test('a rarer topic counts for more', () => {
  const common = Array.from({length: 6}, (_, i) => article(`z-common-${i}`, ['stroke']))
  const [first] = from([
    {...article('one', ['stroke', 'chest-exam']), primaryTag: null},
    ...common.map((raw) => ({...raw, primaryTag: null})),
    {...article('zz-rare', ['chest-exam']), primaryTag: null},
  ])
  assert.equal(first, 'zz-rare: Also about Chest Exam')
})

/** An article with a primary topic and others. */
const about = (slug: string, primary: string, ...rest: string[]) =>
  article(slug, [primary, ...rest])

const order = (articles: RawArticle[]) => from(articles).map((line) => line.split(':')[0])

test('mainly about close topics beats sharing a minor one: the two thyroid articles', () => {
  const ranked = from([
    about('one', 'underactive', 'acetaminophen'),
    about('a-pneumonia', 'brain', 'acetaminophen'),
    about('overactive', 'overactive', 'x-ray'),
    ...others,
  ])
  assert.deepEqual(ranked, [
    'overactive: About Overactive. Like Underactive, it’s part of Thyroid',
    'a-pneumonia: Also about Acetaminophen',
  ])
})

test('the four steps, in order', () => {
  assert.deepEqual(
    order([
      about('one', 'underactive', 'acetaminophen', 'heart-attack'),
      about('a-the-rest', 'x-ray', 'chest-exam'),
      about('b-both-minor', 'x-ray', 'acetaminophen'),
      about('c-both-mainly-close', 'overactive'),
      about('d-shared-and-primary', 'x-ray', 'underactive'),
    ]),
    ['d-shared-and-primary', 'c-both-mainly-close', 'b-both-minor', 'a-the-rest'],
  )
})

test('a shared topic both are mainly about comes before one that only one is', () => {
  assert.deepEqual(
    order([
      about('one', 'underactive'),
      about('a-minor', 'x-ray', 'underactive'),
      about('b-main', 'underactive'),
      ...others,
    ]),
    ['b-main', 'a-minor'],
  )
})

test('between primary topics the other kinds keep their order', () => {
  assert.deepEqual(
    order([
      about('one', 'underactive'),
      about('b-same-parent', 'overactive'),
      about('c-broader', 'thyroid'),
      ...others,
    ]),
    ['c-broader', 'b-same-parent'],
  )
  assert.deepEqual(
    order([
      about('one', 'heart-attack'),
      about('a-related', 'chest-exam'),
      about('b-broader', 'heart'),
      ...others,
    ]),
    ['b-broader', 'a-related'],
  )
})

test('a parent right under a top topic is too broad to beat a shared minor one', () => {
  assert.deepEqual(
    from([
      about('one', 'heart-attack', 'x-ray'),
      about('a-broad', 'stroke'),
      about('b-shares', 'acetaminophen', 'x-ray'),
      article('o1', []),
    ]),
    ['b-shares: Also about X-Ray', 'a-broad: About Stroke. Like Heart Attack, it’s part of Heart'],
  )
})

test('the strongest link gives the reason', () => {
  const [reason] = from([
    about('one', 'underactive', 'x-ray', 'chest-exam'),
    about('two', 'overactive', 'x-ray', 'chest-exam'),
    article('o1', []),
  ])
  assert.equal(reason, 'two: About Overactive. Like Underactive, it’s part of Thyroid')
})

test('never more than asked for, never itself, and none where nothing matches', () => {
  const many = Array.from({length: 9}, (_, i) => article(`m${i}`, ['stroke']))
  assert.equal(from([article('one', ['stroke']), ...many, ...others]).length, 4)
  assert.deepEqual(from([article('one', []), ...many]), [])
})

test('a parent found two ways gives the rarer one', () => {
  const lib = library([article('x', ['stroke']), article('y', ['heart-attack'])])
  const {bySlug} = lib.vocabulary
  const link = linkTopics(lib, bySlug.get('stroke')!, bySlug.get('heart-attack')!)
  assert.equal(link?.through.label, 'Heart')
})
