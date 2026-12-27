import assert from 'node:assert/strict'
import {describe, it} from 'node:test'

import {patchOf, planUndo, planUpdate, tagValues, type StoredDocument} from './update-plan.ts'

const FIELDS = {concept: ['altLabel', 'related'], page: ['topics', 'primary']}
const ref = (id: string, key = id) => ({_key: key, _ref: id, _type: 'reference'})
const stored = (_id: string, rest: Record<string, unknown> = {}): StoredDocument => ({
  _id,
  _type: 'concept',
  _rev: `rev-${_id}`,
  _updatedAt: '2026-12-26T00:00:00Z',
  ...rest,
})
const wanted = (_id: string, rest: Record<string, unknown> = {}) => ({
  _id,
  _type: 'concept',
  ...rest,
})

describe('planUpdate', () => {
  it('sets only the named fields that differ, and keeps what they held', () => {
    const {changes, problems} = planUpdate(
      [wanted('a', {title: 'A', altLabel: ['One', 'Two'], related: [ref('b')]})],
      [stored('a', {title: 'A', altLabel: ['One'], related: []})],
      FIELDS,
    )
    assert.deepEqual(problems, [])
    assert.deepEqual(changes, [
      {
        id: 'a',
        rev: 'rev-a',
        set: {altLabel: ['One', 'Two'], related: [ref('b')]},
        before: {altLabel: ['One'], related: []},
      },
    ])
  })
  it('changes nothing the second time, whatever the keys', () => {
    const {changes, problems} = planUpdate(
      [wanted('a', {related: [ref('b')]})],
      [stored('a', {related: [ref('b', 'other-key')]})],
      FIELDS,
    )
    assert.deepEqual([changes, problems], [[], []])
  })
  const reports = (name: string, held: StoredDocument[], pattern: RegExp) =>
    it(`reports ${name}`, () => {
      const {changes, problems} = planUpdate(
        [wanted('a', {title: 'A', altLabel: ['One']})],
        held,
        FIELDS,
      )
      assert.equal(problems.length, 1, problems.join('\n'))
      assert.match(problems[0], pattern)
      assert.ok(changes.every(({set}) => !('title' in set)))
    })
  reports('a document that isn’t there', [], /a isn't in the dataset/)
  reports(
    'a draft, which would undo the change when published',
    [stored('a', {title: 'A'}), stored('drafts.a', {title: 'A'})],
    /unpublished copy, drafts\.a/,
  )
  reports(
    'a release version',
    [stored('a', {title: 'A'}), stored('versions.r1.a', {title: 'A'})],
    /unpublished copy, versions\.r1\.a/,
  )
  reports('another field that was edited', [stored('a', {title: 'B'})], /title isn't as it was/)
  reports(
    'a field the files don’t have',
    [stored('a', {title: 'A', note: 'mine'})],
    /note isn't as it was/,
  )
  reports(
    'an entry someone added, rather than removing it',
    [stored('a', {title: 'A', altLabel: ['One', 'Mine']})],
    /altLabel holds Mine/,
  )
  it('reports a single tag someone chose', () => {
    const page = {_type: 'page'}
    const {changes, problems} = planUpdate(
      [{...wanted('p'), ...page, primary: {_ref: 'x', _type: 'reference'}}],
      [{...stored('p'), ...page, primary: {_ref: 'y', _type: 'reference'}}],
      FIELDS,
    )
    assert.deepEqual(changes, [])
    assert.match(problems[0], /primary holds y/)
  })
})

describe('planUndo', () => {
  const made = [{id: 'a', rev: 'old', set: {altLabel: ['One']}, before: {altLabel: null}}]
  it('puts back what was there, and takes away what wasn’t', () => {
    const {changes, problems} = planUndo(made, [stored('a', {altLabel: ['One']})])
    assert.deepEqual(problems, [])
    assert.deepEqual(patchOf(changes[0]), {
      patch: {id: 'a', ifRevisionID: 'rev-a', unset: ['altLabel']},
    })
  })
  it('leaves a field someone has edited since', () => {
    const {changes, problems} = planUndo(made, [stored('a', {altLabel: ['One', 'Mine']})])
    assert.deepEqual(changes, [])
    assert.match(problems[0], /altLabel changed since/)
  })
})

describe('tagValues', () => {
  const concepts = new Map(
    ['A', 'B', 'C'].map((label) => [label, {id: `c-${label}`, conceptId: `id${label}`}]),
  )
  const fields = [
    {name: 'topics', max: 2},
    {name: 'primary', max: 'one' as const},
  ]
  it('writes references, keyed in a list and bare on their own', () => {
    const {values, left} = tagValues('p', {topics: ['A', 'B'], primary: ['A']}, fields, concepts)
    assert.deepEqual(left, [])
    assert.deepEqual(values, {
      topics: [ref('c-A', 'idA'), ref('c-B', 'idB')],
      primary: {_ref: 'c-A', _type: 'reference'},
    })
  })
  it('keeps to each limit, and says what it left out', () => {
    const {values, left} = tagValues(
      'p',
      {topics: ['A', 'B', 'C', 'Z'], primary: ['A', 'B']},
      fields,
      concepts,
    )
    assert.equal((values.topics as unknown[]).length, 2)
    assert.deepEqual(left, [
      'p: topics "Z" isn\'t a concept',
      'p: topics "C" is past its limit of 2',
      'p: primary "B" is past its limit of 1',
    ])
  })
  it('leaves a field with no tags unset', () => {
    assert.deepEqual(tagValues('p', {topics: [], primary: []}, fields, concepts).values, {})
  })
})
