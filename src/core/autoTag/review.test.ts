import {describe, expect, it} from 'vitest'

import {needsReview} from './review'
import type {RunConcept} from './run'

const concept = (id: string, over: Partial<RunConcept> = {}): RunConcept => ({
  id,
  prefLabel: id,
  top: false,
  hasNarrower: false,
  broader: [],
  ...over,
})
const REST = Array.from({length: 20}, (_, i) => concept(`r${i}`))
const CONCEPTS = [
  concept('root', {conceptId: 'br', hasNarrower: true}),
  concept('b1', {broader: ['root']}),
  concept('b2', {broader: ['root']}),
  ...['a', 'b', 'c'].map((id) => concept(id)),
  ...REST,
]
/** The text's one search: the scores given, over concepts it isn't about. */
const search = (scores: Record<string, number>) => [
  Object.entries({
    ...Object.fromEntries(REST.map((c, i) => [c.id, 5 + i / 100])),
    ...scores,
  }).map(([id, score]) => ({concept: id, score})),
]
const review = (
  found: Record<string, number>,
  ranked: Record<string, number>,
  {leftOut = [], branchId}: {leftOut?: string[]; branchId?: string} = {},
) =>
  needsReview({
    chunks: search(found),
    spec: {branchId},
    concepts: CONCEPTS,
    scores: new Map(Object.entries(ranked)),
    good: 0.5,
    leftOut,
  })

// #305: a match worth a look isn't dropped without a word.
describe('needsReview', () => {
  it('is a concept first or second in the text that ranked below Good', () => {
    expect(review({a: 8, b: 7.8}, {a: 0.8, b: 0.3})).toEqual([{concept: 'b', reason: 'mixed'}])
    expect(review({a: 8, b: 7.8}, {a: 0.2, b: 0.3})).toEqual([
      {concept: 'a', reason: 'mixed'},
      {concept: 'b', reason: 'mixed'},
    ])
  })

  it('isn’t one that ranked Good, whatever else was chosen', () => {
    expect(review({a: 8, b: 7.8}, {a: 0.5, b: 0.9})).toEqual([])
  })

  it('isn’t the third found, whose place in the text says less', () => {
    expect(review({a: 8, b: 7.8, c: 7.6}, {a: 0.8, b: 0.8, c: 0.1})).toEqual([])
  })

  // The best is always shown as a match, though nothing stood out.
  it('isn’t the best of a text no concept stood out in', () => {
    const level = Object.fromEntries(REST.map((c) => [c.id, 5]))
    expect(review(level, {r0: 0.1})).toEqual([])
  })

  it('is any match found that couldn’t be ranked, and says why', () => {
    const ranked = {a: 0.8, b: 0.8}
    expect(review({a: 8, b: 7.8, c: 7.6}, ranked, {leftOut: ['c', 'r3']})).toEqual([
      {concept: 'c', reason: 'unscored'},
    ])
  })

  it('goes by the field’s own best two, where it’s filtered to a branch', () => {
    const found = {a: 8, b: 7.9, c: 7.8, b1: 7.7, b2: 7.6}
    const ranked = {a: 0.1, b: 0.1, b1: 0.2, b2: 0.9}
    expect(review(found, ranked, {branchId: 'br'})).toEqual([{concept: 'b1', reason: 'mixed'}])
  })
})
