import {describe, expect, it} from 'vitest'

import {conceptFingerprint, documentFingerprint, hashText, stableStringify} from './fingerprint'

describe('hashText', () => {
  // Pinned. Every stored fingerprint is one of these: a hash that changed
  // would make them all stale and re-query everything. The first is cyrb53's
  // published value for an empty string.
  it('gives the same 14 hex digits it always has', () => {
    expect(hashText('')).toBe('0bdcb81aee8d83')
    expect(hashText('a')).toBe('1c2ba782c97901')
    expect(hashText('Content Discovery')).toBe('12f4bd4f9602a2')
    expect(hashText('Taxonomy\n\nA taxonomy is…')).toBe('044873d1bb0932')
  })
})

describe('stableStringify', () => {
  it('writes object keys in sorted order at every depth, and keeps array order', () => {
    expect(stableStringify({b: 1, a: {d: [2, 1], c: 'x'}})).toBe('{"a":{"c":"x","d":[2,1]},"b":1}')
  })

  it('drops undefined values, as JSON does', () => {
    expect(stableStringify({a: undefined, b: null})).toBe('{"b":null}')
  })
})

describe('conceptFingerprint', () => {
  it('hashes the exact query text, so any change to it re-queries the concept', () => {
    const concept = {prefLabel: 'Label', definition: 'A definition.'}
    expect(conceptFingerprint(concept)).toBe(hashText('Label\n\nA definition.'))
    expect(conceptFingerprint({...concept, example: 'New.'})).not.toBe(conceptFingerprint(concept))
  })

  // Pinned from before scope notes left the query (#315): a concept without one is asked the same
  // question as before, so it isn't searched again.
  it('is what it was before #315 for a concept with no scope note', () => {
    const concept = {prefLabel: 'Label', definition: 'A definition.', example: 'An example.'}
    expect(conceptFingerprint(concept)).toBe('12c79889e66c3b')
    expect(conceptFingerprint({prefLabel: 'Label'})).toBe('1d088977412efb')
  })

  it('ignores a scope note, so editing one searches nothing', () => {
    const concept = {prefLabel: 'Label', definition: 'A definition.'}
    const noted = {...concept, scopeNote: 'For farms, use Farm Visits.'}
    expect(conceptFingerprint(noted)).toBe(conceptFingerprint(concept))
  })
})

describe('documentFingerprint', () => {
  const doc = {_id: 'a', _rev: 'r1', _updatedAt: '2026-12-06', title: 'T', body: [{text: 'B'}]}

  it('ignores system fields and key order', () => {
    expect(documentFingerprint(doc)).toBe(
      documentFingerprint({body: [{text: 'B'}], title: 'T', _rev: 'r2', _id: 'a'}),
    )
  })

  it('changes with the content', () => {
    expect(documentFingerprint({...doc, title: 'U'})).not.toBe(documentFingerprint(doc))
  })

  it('ignores the fields it is told to, such as the tag fields themselves', () => {
    expect(documentFingerprint({...doc, topics: ['x']}, ['topics'])).toBe(documentFingerprint(doc))
  })
})
