import {describe, expect, it} from 'vitest'

import {conceptFingerprint} from './fingerprint'
import {emptyConceptRecord, withMark, withScores} from './records'
import type {RefineInput} from './refine'
import type {RunConcept} from './run'
import {DEFAULT_SELECTION_RULES} from './selection'
import {newestResults, refinedAt, storedMatches, type StoredMatches} from './storedMatches'

const concept = (id: string, over: Partial<RunConcept> = {}): RunConcept => ({
  id,
  prefLabel: id,
  definition: `${id} defined.`,
  top: false,
  hasNarrower: false,
  broader: [],
  ...over,
})
const T0 = '2026-12-20T10:00:00.000Z'
const SAVED = '2026-12-20T09:00:00.000Z'
const ms = (iso: string) => Date.parse(iso)
/** A record scored at `T0`: self-match 9 on a floor of 5, so a raw 7 scores 0.5. */
const recorded = (c: RunConcept, raw: number, {doc = 'd1', print = 'fp-d1'} = {}) =>
  withScores(emptyConceptRecord(c.id), {
    scheme: 'scheme',
    queryFingerprint: conceptFingerprint(c),
    self: 9,
    scoredAt: T0,
    scores: [{doc, raw, docFingerprint: print, kept: true}],
  })
const ROOT = concept('root', {conceptId: 'br', hasNarrower: true})
const [A, B, C] = [concept('a'), concept('b', {broader: ['root']}), concept('c')]
/** On the document's own best match, 0.6: Strong from there, and Good from 0.51. */
const input = (over: Partial<RefineInput> = {}): RefineInput & {now: string} => ({
  scheme: 'scheme',
  concepts: [ROOT, A, B, C],
  document: {
    id: 'd1',
    type: 'article',
    updatedAt: SAVED,
    fingerprint: 'fp-d1',
    chunks: ['Text.'],
    fields: [
      {field: 'topics', existing: ['a'], limit: null},
      {field: 'genre', existing: [], limit: null, branchId: 'br'},
    ],
  },
  records: [recorded(A, 7.4), recorded(B, 7.1), recorded(C, 6)],
  calibration: {
    floor: 5,
    mins: [0.45, 0.54],
    shares: [0.2, 0.08],
    pairs: 100,
    documents: 50,
    concepts: 20,
    thin: false,
  },
  floors: {strong: 0.5, good: 0.4},
  held: null,
  modelShift: null,
  rules: DEFAULT_SELECTION_RULES,
  now: '2026-12-24T00:00:00.000Z',
  ...over,
})
const of = (stored: StoredMatches | null, field: string) =>
  stored?.matches.get(field)?.map((m) => `${m.concept} ${m.tier}`)

describe('storedMatches', () => {
  it('gives each field its Strong and Good matches from a run’s scores, tagged or not', () => {
    const stored = storedMatches(input())
    expect(of(stored, 'topics')).toEqual(['a strong', 'b good'])
    expect(of(stored, 'genre')).toEqual(['b good'])
    expect(stored).toMatchObject({current: true, at: ms(T0), saved: ms(SAVED)})
  })

  // As the scheme's panel does (D94).
  it('keeps the last scores of a document edited since, and says they aren’t current', () => {
    const stored = storedMatches(input({document: {...input().document, fingerprint: 'fp-edited'}}))
    expect(of(stored, 'topics')).toEqual(['a strong', 'b good'])
    expect(stored).toMatchObject({current: false, at: ms(T0)})
  })

  // Measured on `autotag`, 2026-12-24: five scores of the edited title, eight left of the original.
  it('keeps the edited text’s matches once the edit is undone, not what it left of the original', () => {
    const own = recorded(A, 7.4, {print: 'fp-edited'})
    const dated = {...own, scores: own.scores.map((e) => ({...e, at: '2026-12-21T10:00:00.000Z'}))}
    const stored = storedMatches(input({records: [dated, recorded(B, 6), recorded(C, 6)]}))
    expect(of(stored, 'topics')).toEqual(['a strong'])
    expect(stored).toMatchObject({current: false, at: ms('2026-12-21T10:00:00.000Z')})
  })

  it('has none for a document the scheme hasn’t scored', () => {
    const elsewhere = [recorded(A, 7.4, {doc: 'other', print: 'fp-other'})]
    expect(storedMatches(input({records: elsewhere}))).toBeNull()
    expect(storedMatches(input({records: []}))).toBeNull()
  })

  it('has none from another scheme’s run, whose calibration isn’t this one’s', () => {
    expect(storedMatches(input({scheme: 'another'}))).toBeNull()
  })

  it('can have scored a document and found it no match', () => {
    const stored = storedMatches(input({records: [recorded(A, 6), recorded(B, 6)]}))
    expect(stored?.current).toBe(true)
    expect(of(stored, 'topics')).toEqual([])
  })

  // `withoutBlocked` takes it out as it's shown, so unblocking needs no search.
  it('keeps the score of one the field has blocked', () => {
    const blocked = withMark(recorded(A, 7.4), {
      doc: 'd1',
      field: 'topics',
      kind: 'excluded',
      at: T0,
    })
    const records = [blocked, recorded(B, 7.1)]
    expect(of(storedMatches(input({records})), 'topics')).toEqual(
      of(storedMatches(input({records: [recorded(A, 7.4), recorded(B, 7.1)]})), 'topics'),
    )
  })
})

describe('which results a field shows', () => {
  const stored = (over: Partial<StoredMatches> = {}): StoredMatches => ({
    matches: new Map(),
    current: true,
    at: 100,
    saved: 50,
    ...over,
  })

  it('is the newest', () => {
    const from = (results: Partial<Parameters<typeof newestResults>[0]>) =>
      newestResults({found: null, refined: null, stored: null, ...results})?.from ?? null
    expect(from({})).toBeNull()
    expect(from({stored: stored()})).toBe('stored')
    expect(from({stored: stored({current: false}), found: {at: 200}})).toBe('found')
    expect(from({stored: stored(), found: {at: 200}, refined: {at: 200}})).toBe('refined')
  })

  // An edit searched and then taken back: the scores are of this text, the search of another.
  it('is what’s stored for the text as last saved, over a search made before that', () => {
    const results = {found: {at: 200}, refined: null, stored: stored({saved: 300})}
    expect(newestResults(results)).toEqual({from: 'stored', at: 300})
  })

  it('counts as refined only while what’s stored is of the document’s text', () => {
    expect(refinedAt({refined: null, stored: stored({saved: 300})})).toBe(300)
    expect(refinedAt({refined: null, stored: stored({current: false})})).toBeNull()
    expect(refinedAt({refined: {at: 80}, stored: stored({current: false})})).toBe(80)
    expect(refinedAt({refined: null, stored: null})).toBeNull()
  })
})
