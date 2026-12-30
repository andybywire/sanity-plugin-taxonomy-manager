/** Run with `pnpm demo:test`. What `compare.ts` works out and measures; it does the reading. */
import assert from 'node:assert/strict'
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {after, describe, it} from 'node:test'

import {conceptFingerprint} from '../../src/core/autoTag/fingerprint'
import {emptyConceptRecord, emptySchemeRecord} from '../../src/core/autoTag/records'
import type {RunConcept} from '../../src/core/autoTag/run'
import {humanPast} from '../registry.ts'
import {divided, intendedFor, intendedTags, reviewedTags, themedProblems} from './intended.ts'
import type {DemoManifest} from './manifest.ts'
import {range, summarize, summarizeConcepts, type FieldResult} from './measure.ts'
import {
  disagreements,
  fieldOffers,
  givenTags,
  whatsMissing,
  workOutTags,
  type StoredRun,
} from './stored-run.ts'

// --- A run -----------------------------------------------------------------------------------

const SCHEME = {id: 's', schemeId: 'aaaaaa', title: 'S'}
const concept = (id: string, broader: string[] = [], top = broader.length === 0): RunConcept => ({
  id,
  prefLabel: id.toUpperCase(),
  definition: `About ${id}.`,
  conceptId: id,
  top,
  hasNarrower: false,
  broader,
})

/**
 * Scores on a scale where the floor is 0 and every concept matches itself at 1, so what's written
 * is what AutoTag reads. The floors are set low, so a level's share of documents decides.
 */
const run = (
  scores: Record<string, Record<string, number>>,
  tags: Record<string, string[]> = {},
  concepts = Object.keys(scores).map((id) => concept(id)),
): StoredRun => {
  const documents = [...new Set(Object.values(scores).flatMap((row) => Object.keys(row)))].sort()
  return {
    scheme: SCHEME,
    specs: [
      {documentType: 'page', field: 'tags', kind: 'array', limit: null, contentFields: ['title']},
    ],
    concepts,
    documents: documents.map((id) => ({
      id,
      type: 'page',
      fingerprint: `text of ${id}`,
      chunks: [],
      fields: [{field: 'tags', existing: tags[id] ?? [], limit: null}],
    })),
    records: concepts.map((known) => ({
      ...emptyConceptRecord(known.id),
      queryFingerprint: conceptFingerprint(known),
      self: 1,
      scoredAt: '2026-12-26T00:00:00Z',
      scoredFor: [SCHEME.id],
      scores: Object.entries(scores[known.id] ?? {}).map(([doc, raw]) => ({
        _key: doc,
        doc,
        raw,
        docFingerprint: `text of ${doc}`,
        keptBy: [SCHEME.id],
      })),
    })),
    schemeRecord: {
      ...emptySchemeRecord(SCHEME.id),
      calibration: {
        floor: 0,
        mins: [0.1, 0.2],
        shares: [0.2, 0.08],
        pairs: 9,
        documents: 3,
        concepts: 3,
        thin: true,
        at: '2026-12-26T00:00:00Z',
      },
      floors: {good: 0.1, strong: 0.2, at: '2026-12-26T00:00:00Z'},
    },
  }
}

// Two of three documents reach 0.8, so that's strong, and good is 85% of it, 0.68.
const THREE = {
  a: {one: 0.9, two: 0.3, three: 0.2},
  b: {one: 0.7, two: 0.8, three: 0.4},
  c: {one: 0.6, two: 0.1, three: 0.3},
}

describe('stored run', () => {
  it('gives strong tags, then good ones, and the best of the rest to a field with neither', () => {
    const out = workOutTags(run(THREE))
    assert.equal(out.thresholds.strong, 0.8)
    const tagsOf = (id: string) =>
      givenTags(out, id, 'tags').map(({concept: given, tier}) => `${given} ${tier}`)
    assert.deepEqual(tagsOf('one'), ['a strong', 'b good'])
    assert.deepEqual(tagsOf('two'), ['b strong'])
    assert.deepEqual(tagsOf('three'), ['b minimum'])
  })

  it('works them out as if no field held a tag, so staging a run doesn’t change the answer', () => {
    const before = workOutTags(run(THREE))
    const after_ = workOutTags(run(THREE, {one: ['c'], two: ['a', 'c']}))
    for (const id of ['one', 'two', 'three'])
      assert.deepEqual(givenTags(after_, id, 'tags'), givenTags(before, id, 'tags'))
  })

  it('agrees with the tags held in any order, and names a field that holds others', () => {
    const staged = run(THREE, {one: ['b', 'a'], two: ['b'], three: ['b']})
    assert.deepEqual(disagreements(staged, workOutTags(staged)), {held: 4, fields: []})

    const edited = run(THREE, {one: ['b', 'a'], two: ['b', 'c'], three: []})
    assert.deepEqual(disagreements(edited, workOutTags(edited)).fields, [
      {document: 'three', field: 'tags', holds: [], workedOut: ['b']},
      {document: 'two', field: 'tags', holds: ['b', 'c'], workedOut: ['b']},
    ])
  })

  it('counts no tags for a run never staged', () => {
    const unstaged = run(THREE)
    assert.equal(disagreements(unstaged, workOutTags(unstaged)).held, 0)
  })

  it('says why scores can’t be used: never run, or edited since', () => {
    assert.equal(whatsMissing(run(THREE)), null)
    const never = {...run(THREE), schemeRecord: emptySchemeRecord(SCHEME.id)}
    assert.match(whatsMissing(never) ?? '', /S has never been run/)

    const edited = run(THREE)
    edited.concepts[0] = {...edited.concepts[0], definition: 'Something else.'}
    edited.documents[1] = {...edited.documents[1], fingerprint: 'new text'}
    assert.match(whatsMissing(edited) ?? '', /1 concepts and 1 documents .* such as a/)
  })

  it('knows what a branch field takes, and that other fields take anything', () => {
    const concepts = [concept('top'), concept('method', ['top']), concept('dig', ['method'])]
    const branched = run({top: {}, method: {}, dig: {}}, {}, concepts)
    const [spec] = branched.specs
    assert.deepEqual(fieldOffers(branched, {...spec, branchId: 'method'}), new Set(['dig']))
    assert.equal(fieldOffers(branched, spec), undefined)
  })
})

// --- Measures --------------------------------------------------------------------------------

const result = (
  document: string,
  intended: string[],
  given: Record<string, 'strong' | 'good' | 'minimum'>,
  scores: Record<string, number>,
): FieldResult => ({
  document,
  type: 'page',
  field: 'tags',
  intended,
  given: Object.entries(given).map(([label, tier]) => ({label, tier})),
  scores: new Map(Object.entries(scores)),
})
const RESULTS = [
  result('one', ['A', 'B'], {A: 'strong', C: 'good'}, {A: 0.9, C: 0.7, B: 0.4}),
  result('two', ['B'], {C: 'strong', B: 'good'}, {C: 0.8, B: 0.7, A: 0.1}),
  result('three', [], {A: 'minimum'}, {A: 0.3, B: 0.2}),
]

describe('measures', () => {
  it('counts tags, not documents', () => {
    const summary = summarize(RESULTS)
    assert.deepEqual(
      [summary.documents, summary.intended, summary.given, summary.both],
      [3, 3, 5, 2],
    )
    assert.equal(summary.precision, 2 / 5)
    assert.equal(summary.recall, 2 / 3)
    assert.deepEqual(summary.tiers, {
      strong: {count: 1, of: 2},
      good: {count: 1, of: 2},
      minimum: {count: 0, of: 1},
    })
  })

  it('judges the best match only where something was intended, and empty fields apart', () => {
    const {best, empty} = summarize(RESULTS)
    assert.deepEqual(best, {count: 1, of: 2})
    assert.deepEqual(empty, {count: 1, of: 1})
  })

  it('has no precision for no tags, rather than a perfect or a zero one', () => {
    assert.equal(summarize([result('one', ['A'], {}, {})]).precision, null)
  })

  it('separates a concept’s own fields from the rest, a tie counting half', () => {
    const [a, b, d] = summarizeConcepts(RESULTS, ['A', 'B', 'D'])
    assert.deepEqual(a, {label: 'A', intended: 1, given: 2, both: 1, separation: 1})
    assert.equal(b.separation, 1)
    assert.equal(d.separation, null)
    const unscored = [result('one', ['A'], {}, {}), result('two', [], {}, {})]
    assert.equal(summarizeConcepts(unscored, ['A'])[0].separation, 0.5)
  })

  it('gives the same range each time, around the figure, with every field of a document drawn', () => {
    const many = Array.from({length: 40}, (_, i) =>
      result(`d${i}`, ['A'], {[i % 4 === 0 ? 'B' : 'A']: 'strong'}, {A: 1}),
    )
    const precision = (drawn: readonly FieldResult[]) => summarize(drawn).precision
    const found = range(many, precision)
    assert.ok(found && found[0] < 0.75 && found[1] > 0.75 && found[0] > 0.5)
    assert.deepEqual(range(many, precision), found)

    // One document, whatever its fields say, can only ever be drawn whole.
    const one = [result('x', ['A'], {A: 'strong'}, {}), result('x', ['A'], {B: 'strong'}, {})]
    assert.deepEqual(range(one, precision), [0.5, 0.5])
  })
})

// --- Intended tags ---------------------------------------------------------------------------

describe('intended tags', () => {
  const folder = mkdtempSync(join(tmpdir(), 'demo-intended-'))
  after(() => rmSync(folder, {recursive: true}))
  mkdirSync(join(folder, 'content', 'pages'), {recursive: true})
  mkdirSync(join(folder, 'data'))
  const page = (front: string) => `---\ntitle: T\nshortDescription: D\n${front}\n---\n\nText.\n`
  writeFileSync(join(folder, 'content', 'pages', 'own.md'), page('topics: A | B\nmain: A'))
  writeFileSync(join(folder, 'content', 'pages', 'none.md'), page('topics:\nmain:'))
  writeFileSync(
    join(folder, 'data', 'objects.jsonl'),
    ['{"slug":"judged","intent":["C"]}', '{"slug":"nothing","intent":[]}', '{"slug":"not"}'].join(
      '\n',
    ),
  )
  const manifest: DemoManifest = {
    package: humanPast,
    taxonomies: [],
    content: [
      {folder: 'pages', type: 'page', idPrefix: 'x-', intent: {topics: 's', main: 's'}},
      {folder: 'missing', type: 'other', idPrefix: 'x-', intent: {intent: 's'}},
    ],
    records: {file: 'objects.jsonl', type: 'object', idPrefix: 'x-', intentScheme: 's'},
  }
  const intended = intendedTags(folder, manifest)

  it('reads them by field, and tells a document with none from one nobody judged', () => {
    assert.deepEqual(intended.get('page/own'), {topics: ['A', 'B'], main: ['A']})
    assert.deepEqual(intendedFor(intended.get('page/none'), 'topics'), [])
    assert.deepEqual(intendedFor(intended.get('object/nothing'), 'themes'), [])
    assert.equal(intendedFor(intended.get('object/not'), 'themes'), null)
  })

  it('takes a plan for a type’s fields together as each field’s, less what it can’t hold', () => {
    const together = {intent: ['A', 'B']}
    assert.deepEqual(intendedFor(together, 'themes'), ['A', 'B'])
    assert.deepEqual(intendedFor(together, 'methods', new Set(['B', 'C'])), ['B'])
  })
})

describe('divided', () => {
  it('gives a plan for the fields together to the one field a type has', () => {
    assert.deepEqual(divided({intent: ['A', 'B']}, ['themes']), {themes: ['A', 'B']})
  })
  it('doesn’t guess which of several fields a tag is for', () => {
    assert.equal(divided({intent: ['A']}, ['topics', 'main']), null)
  })
  it('leaves a plan by field, and a document nobody judged, as they are', () => {
    assert.deepEqual(divided({topics: ['A'], main: []}, ['topics', 'main']), {
      topics: ['A'],
      main: [],
    })
    assert.deepEqual(divided(undefined, ['topics', 'main']), {})
  })
})

describe('themes given to records since', () => {
  const folder = mkdtempSync(join(tmpdir(), 'demo-themed-'))
  after(() => rmSync(folder, {recursive: true}))
  mkdirSync(join(folder, 'data'))
  writeFileSync(
    join(folder, 'data', 'objects.jsonl'),
    '{"slug":"judged","intent":["A"]}\n{"slug":"nothing","intent":[]}\n{"slug":"new"}\n{"slug":"not"}\n',
  )
  const given = {
    new: {themes: ['B', 'C'], from: 'both', batch: 1},
    judged: {themes: ['C'], from: 'record', batch: 1},
    nothing: {themes: ['C'], from: 'record', batch: 1},
  } as const
  writeFileSync(join(folder, 'data', 'themed.json'), JSON.stringify(given))
  const manifest: DemoManifest = {
    package: humanPast,
    taxonomies: [],
    content: [],
    records: {
      file: 'objects.jsonl',
      type: 'object',
      idPrefix: 'x-',
      intentScheme: 's',
      themed: 'themed.json',
    },
  }
  it('are what a document should hold, and never what AutoTag is judged by', () => {
    assert.deepEqual(reviewedTags(folder, manifest).get('object/new'), {intent: ['B', 'C']})
    assert.equal(intendedTags(folder, manifest).get('object/new'), undefined)
    assert.equal(reviewedTags(folder, manifest).get('object/not'), undefined)
  })
  it('never replace the ones a record was judged by, even none', () => {
    assert.deepEqual(reviewedTags(folder, manifest).get('object/judged'), {intent: ['A']})
    assert.deepEqual(reviewedTags(folder, manifest).get('object/nothing'), {intent: []})
  })
  it('are checked', () => {
    const above = new Map([
      ['A', new Set<string>()],
      ['B', new Set(['A'])],
      ['C', new Set(['B', 'A'])],
    ])
    const judged = new Map([
      ['old', true],
      ['new', false],
    ])
    const check = (slug: string, themes: string[]) =>
      themedProblems('t', {[slug]: {themes, from: 'both', batch: 1}}, judged, above, 2)
    assert.deepEqual(check('new', ['B']), [])
    assert.deepEqual(check('new', []), [])
    assert.match(check('old', ['B'])[0], /has an intent already/)
    assert.match(check('gone', ['B'])[0], /no such record/)
    assert.match(check('new', ['D'])[0], /unknown concept "D"/)
    assert.match(check('new', ['C', 'A'])[0], /"A" is above "C"/)
    assert.match(check('new', ['B', 'B'])[0], /twice/)
    assert.match(
      themedProblems(
        't',
        {new: {themes: ['A', 'B', 'C'], from: 'both', batch: 1}},
        judged,
        new Map(['A', 'B', 'C'].map((x) => [x, new Set<string>()])),
        2,
      )[0],
      /3 themes/,
    )
  })
})
