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

test('the kinds of link rank in that order', () => {
  const ranked = from([
    article('one', ['heart-attack']),
    article('d', ['chest-exam']),
    article('c', ['stroke']),
    article('b', ['heart']),
    article('a', ['heart-attack']),
    ...others,
    ...Array.from({length: 20}, (_, i) => article(`filler-${i}`, [])),
  ])
  assert.deepEqual(
    ranked.map((line) => line[0]),
    ['a', 'b', 'c', 'd'],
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

test('a topic an article is mainly about counts for more', () => {
  const side = {...article('a-side', ['heart-attack']), primaryTag: null}
  const [first] = from([
    article('one', ['heart-attack']),
    side,
    article('b-main', ['heart-attack']),
    ...others,
  ])
  assert.equal(first, 'b-main: Also about Heart Attack')
})

test('the strongest link gives the reason', () => {
  assert.deepEqual(
    from([
      article('one', ['heart-attack', 'stroke']),
      article('two', ['chest-exam', 'stroke']),
      ...others,
    ]),
    ['two: Also about Stroke'],
  )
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

test('a stronger kind of link always comes first, and always gives the reason', () => {
  const crowd = Array.from({length: 5}, (_, i) => article(`z${i}`, ['stroke']))
  const ranked = from([
    article('one', ['heart-attack', 'stroke']),
    article('near', ['heart']),
    {...article('shares', ['chest-exam', 'stroke']), title: 'zzz'},
    ...crowd,
    ...others,
  ])
  assert.ok(
    ranked.every((line) => line.includes('Also about')),
    ranked.join(),
  )
  assert.ok(!ranked.some((line) => line.startsWith('near')))
})
