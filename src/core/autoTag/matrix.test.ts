import {describe, expect, it} from 'vitest'

import v5Matrix from '../../../docs/development/embeddings-tagging/evidence/v5-matrix.json'
import v5Tags from '../../../docs/development/embeddings-tagging/evidence/v5-tags.json'

import {tagMatrix, type ScoreMatrix} from './matrix'
import {DEFAULT_SELECTION_RULES, type SelectionRules, type Slot} from './selection'

/** A slot as v5's tag set names it. */
const slotName = (slot: Slot): string => (slot.kind === 'band' ? `band ${slot.band}` : slot.kind)

/** v5's tag set keeps four places. */
const round4 = (score: number): number => Math.round(score * 1e4) / 1e4

/**
 * The golden reference: the research's last tag set, and the matrix it was
 * selected from. Both are frozen copies in `docs/`; see their README.
 */
describe('the golden test: v5', () => {
  // The research recorded each concept's first broader concept as `parent`.
  // Every concept in v5 has exactly one, so "every broader" and "the first"
  // agree here.
  const matrix: ScoreMatrix = {
    docs: v5Matrix.docs.map((doc) => ({id: doc._id})),
    concepts: v5Matrix.concepts.map((concept) => ({
      id: concept._id,
      broader: [concept.parent],
      self: concept.self,
      scores: concept.scores,
    })),
  }
  const {floor, bands, minimum, ruleOfN} = v5Tags.config
  // The research never let top concepts be candidates, and v5's matrix left
  // them out before selection, so `topConcepts` changes nothing here.
  // v5's config predates the bands' target shares; they are the research's
  // reading of its thresholds, and calibration's to use, not selection's.
  const v5Rules: SelectionRules = {
    bands: bands.map((band, i) => ({...band, share: DEFAULT_SELECTION_RULES.bands[i].share})),
    minimum,
    specificity: 'narrower-wins',
    topConcepts: 'never',
    // The research's shortlist size; the shortlist doesn't enter a full pass.
    shortlistSize: 15,
  }

  it("selected v5 with the research's default rules, and no rule this port leaves out", () => {
    expect(v5Rules).toEqual({...DEFAULT_SELECTION_RULES, topConcepts: 'never'})
    expect(ruleOfN).toBeNull()
    expect(v5Tags.authorTags).toMatch(/^none/)
  })

  it("reproduces v5's tags exactly: the same concepts, in the same order and slots, with the same scores", () => {
    const tagged = tagMatrix(matrix, floor, v5Rules)

    const actual = Object.fromEntries(
      [...tagged].map(([doc, tags]) => [
        doc,
        tags.map((t) => ({concept: t.concept, slot: slotName(t.slot), score: round4(t.score)})),
      ]),
    )
    const expected = Object.fromEntries(
      v5Tags.documents.map((doc) => [
        doc._id,
        doc.tags.map((t) => ({concept: t.concept, slot: t.slot, score: t.score})),
      ]),
    )

    expect(Object.keys(actual)).toHaveLength(73)
    expect(actual).toEqual(expected)
  })
})

describe('tagMatrix', () => {
  it("anchors each concept's scores to its own self-match", () => {
    // The same raw score for both concepts: on the anchored scale it is closer
    // to b's own words (self 7) than to a's (self 9), so b ranks first. A
    // minimum of two keeps a in the result, to show its score too.
    const matrix: ScoreMatrix = {
      docs: [{id: 'd'}],
      concepts: [
        {id: 'a', broader: [], self: 9, scores: {d: 6}},
        {id: 'b', broader: [], self: 7, scores: {d: 6}},
      ],
    }
    const tags = tagMatrix(matrix, 5, {...DEFAULT_SELECTION_RULES, minimum: 2}).get('d')
    expect(tags).toEqual([
      {concept: 'b', score: 0.5, slot: {kind: 'band', band: 1}},
      {concept: 'a', score: 0.25, slot: {kind: 'minimum'}},
    ])
  })

  it('tags every document in the matrix', () => {
    const matrix: ScoreMatrix = {
      docs: [{id: 'd1'}, {id: 'd2'}],
      concepts: [{id: 'a', broader: [], self: 9, scores: {d1: 8, d2: 5.5}}],
    }
    const tagged = tagMatrix(matrix, 5, DEFAULT_SELECTION_RULES)
    expect([...tagged.keys()]).toEqual(['d1', 'd2'])
  })

  it("applies the specificity rule through each concept's broader concepts", () => {
    const matrix: ScoreMatrix = {
      docs: [{id: 'd'}],
      concepts: [
        {id: 'parent', broader: [], self: 9, scores: {d: 8}},
        {id: 'child', broader: ['parent'], self: 9, scores: {d: 7.5}},
      ],
    }
    const tags = tagMatrix(matrix, 5, DEFAULT_SELECTION_RULES).get('d')
    expect(tags?.map((t) => t.concept)).toEqual(['child'])
  })

  it('refuses a matrix with no score for a document against a concept, naming both', () => {
    const matrix: ScoreMatrix = {
      docs: [{id: 'd1'}, {id: 'd2'}],
      concepts: [{id: 'a', broader: [], self: 9, scores: {d1: 8}}],
    }
    expect(() => tagMatrix(matrix, 5, DEFAULT_SELECTION_RULES)).toThrow(/d2.*\ba\b/)
  })
})
