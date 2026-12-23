import {describe, expect, it} from 'vitest'

import {overviewOf, PARTS, type RunOverview} from './overview'
import type {DocumentDates, FieldInput, RunFields, RunSelection} from './run'
import type {FieldPlan, FieldTag, RemovedTag} from './selection'
import {tagChanges} from './stage'

const THRESHOLDS = {strong: 0.5, good: 0.4}
const MAX = 4

const kept = (concept: string, sticky = false): FieldTag => ({
  concept,
  score: null,
  slot: {kind: sticky ? 'sticky' : 'existing'},
  status: 'kept',
})
const added = (concept: string, score: number, band = 1): FieldTag => ({
  concept,
  score,
  slot: {kind: 'band', band},
  status: 'added',
})
const minimum = (concept: string, score: number): FieldTag => ({
  concept,
  score,
  slot: {kind: 'minimum'},
  status: 'added',
})
const removed = (concept: string, reason: RemovedTag['reason'] = 'field-full'): RemovedTag => ({
  concept,
  score: 0.2,
  reason,
  by: null,
})
const plan = (tags: FieldTag[], gone: RemovedTag[] = []): FieldPlan => ({
  tags,
  removed: gone,
  overLimit: false,
})

const selectionOf = (plans: Record<string, Record<string, FieldPlan>>): RunSelection =>
  new Map(Object.entries(plans).map(([doc, fields]) => [doc, new Map(Object.entries(fields))]))

/** The run's side: each document's type, its dates when read, and each field's limit. */
const runOf = (
  docs: Record<
    string,
    {type: string; limits: Record<string, number | null>; dates?: DocumentDates}
  >,
): {fields: RunFields; types: Map<string, string>; dates: Map<string, DocumentDates>} => ({
  types: new Map(Object.entries(docs).map(([id, d]) => [id, d.type])),
  dates: new Map(
    Object.entries(docs).flatMap(([id, d]): [string, DocumentDates][] =>
      d.dates ? [[id, d.dates]] : [],
    ),
  ),
  fields: new Map(
    Object.entries(docs).map(([id, d]) => [
      id,
      new Map(
        Object.entries(d.limits).map(([field, limit]): [string, FieldInput] => [
          field,
          {candidates: [], state: {existing: [], limit}},
        ]),
      ),
    ]),
  ),
})

// Three articles with a Themes field of no limit; a post with Topics (limit 3) and Subject (1).
const RUN = runOf({
  d1: {type: 'article', limits: {themes: null}},
  d2: {type: 'article', limits: {themes: null}},
  d3: {type: 'article', limits: {themes: null}},
  p1: {type: 'post', limits: {topics: 3, subject: 1}},
})

const SELECTION = selectionOf({
  // Keeps x and pinned s, gains a strong a and a good b, and loses y.
  d1: {
    themes: plan(
      [kept('x'), kept('s', true), added('a', 0.6), added('b', 0.45, 2)],
      [removed('y')],
    ),
  },
  // Gains its minimum tag, c.
  d2: {themes: plan([minimum('c', 0.2)])},
  // Ends with nothing, as it began.
  d3: {themes: plan([])},
  // Topics keeps e and loses f; Subject gains a strong g.
  p1: {
    topics: plan([kept('e')], [removed('f', 'specificity')]),
    subject: plan([added('g', 0.55)]),
  },
})

const overview = (selection = SELECTION): RunOverview => overviewOf(RUN, selection, THRESHOLDS, MAX)

describe('overviewOf', () => {
  describe('the Tag overview', () => {
    it('counts new tags by strength, and existing tags kept and removed', () => {
      expect(overview().overview).toMatchObject({
        newTags: {strong: 2, good: 1, nextBest: 1},
        existingTags: {kept: 3, removed: 2},
      })
    })

    it('counts a minimum tag as next best, and a new tag below good as next best too', () => {
      const thin = selectionOf({
        d1: {themes: plan([minimum('m', 0.45), added('w', 0.35, 2)])},
      })
      expect(overview(thin).overview.newTags).toEqual({strong: 0, good: 0, nextBest: 2})
    })

    it('counts the documents that change, as staging writes them', () => {
      const {documents} = overview().overview
      expect(documents.changed).toBe(3)
      expect(documents.changed).toBe(tagChanges(SELECTION).length)
    })

    it('counts a document as having no tags only when none of its fields has one', () => {
      const oneEmpty = selectionOf({
        d3: {themes: plan([])},
        p1: {topics: plan([]), subject: plan([added('g', 0.55)])},
      })
      expect(overview(oneEmpty).overview.documents.noTags).toBe(1)
      expect(overview().overview.documents.noTags).toBe(1)
    })
  })

  describe('tags per document', () => {
    it('counts each document by its tags after staging, summed across its fields, as it changes', () => {
      // d3 ends with 0, unchanged; d2 with 1, gaining; p1 with 2 and d1 with 4, each losing one.
      expect(overview().overview.tagsPerDocument).toEqual([
        {unchanged: 1, gains: 0, loses: 0},
        {unchanged: 0, gains: 1, loses: 0},
        {unchanged: 0, gains: 0, loses: 1},
        {unchanged: 0, gains: 0, loses: 0},
        {unchanged: 0, gains: 0, loses: 1},
      ])
    })

    it('counts a document that gains and loses as losing', () => {
      const both = selectionOf({d1: {themes: plan([added('a', 0.6)], [removed('y')])}})
      expect(overview(both).overview.tagsPerDocument).toEqual([
        {unchanged: 0, gains: 0, loses: 0},
        {unchanged: 0, gains: 0, loses: 1},
      ])
    })
  })

  describe("each field's summary", () => {
    it('gives one per document type and field, in the order the selection holds them', () => {
      expect(overview().fields.map((f) => `${f.documentType}.${f.field}`)).toEqual([
        'article.themes',
        'post.topics',
        'post.subject',
      ])
    })

    it("totals each part, and averages it per document, for the field's single-line bar", () => {
      const [themes] = overview().fields
      expect(themes.documents).toBe(3)
      expect(themes.totals).toEqual({removed: 1, kept: 2, strong: 1, good: 1, nextBest: 1})
      expect(themes.averages).toEqual({
        removed: 1 / 3,
        kept: 2 / 3,
        strong: 1 / 3,
        good: 1 / 3,
        nextBest: 1 / 3,
      })
      expect(themes.averageAfter).toBe(5 / 3)
    })

    it('counts the documents whose field changes, and those it leaves with no tags', () => {
      const [themes, topics, subject] = overview().fields
      expect([themes.changed, themes.empty]).toEqual([2, 1])
      expect([topics.changed, topics.empty]).toEqual([1, 0])
      expect([subject.changed, subject.empty]).toEqual([1, 0])
    })

    it('caps each field at the smaller of its own limit and the max', () => {
      expect(overview().fields.map((f) => f.cap)).toEqual([4, 3, 1])
    })

    // #297: the Preview orders its rows by them; a document read without them has none.
    it("puts each document's dates on its rows, where the run read them", () => {
      const dated = runOf({
        d1: {
          type: 'article',
          limits: {themes: null},
          dates: {createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-19T08:30:00Z'},
        },
        d2: {type: 'article', limits: {themes: null}},
      })
      const selection = selectionOf({d1: {themes: plan([added('a', 0.6)])}, d2: {themes: plan([])}})
      const [themes] = overviewOf(dated, selection, THRESHOLDS, MAX).fields
      expect(themes.rows[0]).toMatchObject({
        document: 'd1',
        createdAt: '2026-12-01T10:00:00Z',
        updatedAt: '2026-12-19T08:30:00Z',
      })
      expect(themes.rows[1]).not.toHaveProperty('createdAt')
      expect(themes.rows[1]).not.toHaveProperty('updatedAt')
    })

    it("gives the Staging Preview a row per document, with each part's concepts", () => {
      const [themes] = overview().fields
      expect(themes.rows).toEqual([
        {
          document: 'd1',
          tags: {removed: ['y'], kept: ['x', 's'], strong: ['a'], good: ['b'], nextBest: []},
          changed: true,
        },
        {
          document: 'd2',
          tags: {removed: [], kept: [], strong: [], good: [], nextBest: ['c']},
          changed: true,
        },
        {
          document: 'd3',
          tags: {removed: [], kept: [], strong: [], good: [], nextBest: []},
          changed: false,
        },
      ])
    })
  })

  it('names the parts in the order the bars draw them, removed first', () => {
    expect(PARTS).toEqual(['removed', 'kept', 'strong', 'good', 'nextBest'])
  })

  it('counts nothing for an empty selection', () => {
    expect(overview(new Map())).toEqual({
      overview: {
        newTags: {strong: 0, good: 0, nextBest: 0},
        existingTags: {kept: 0, removed: 0},
        documents: {changed: 0, noTags: 0},
        tagsPerDocument: [],
      },
      fields: [],
    })
  })
})
