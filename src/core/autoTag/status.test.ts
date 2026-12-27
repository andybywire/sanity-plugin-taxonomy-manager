import {describe, expect, it} from 'vitest'

import type {Calibration} from './calibration'
import type {SchemeField} from './fields'
import {emptySchemeRecord, fieldKey, type LastRun} from './records'
import type {RunConcept} from './run'
import {DEFAULT_SELECTION_RULES} from './selection'
import {autoTagStatus, runSpecs} from './status'

const field = (over: Partial<SchemeField>): SchemeField => ({
  documentType: 'article',
  documentTitle: 'Article',
  field: 'themes',
  fieldTitle: 'Themes',
  kind: 'array',
  schemeId: 's1',
  branchId: null,
  autoTag: {contentFields: ['body']},
  limit: 6,
  readOnly: false,
  ...over,
})

const ARTICLE = field({})
const PRESENTATION = field({
  documentType: 'presentation',
  documentTitle: 'Presentation',
  field: 'topics',
  limit: 3,
})
const PAGE = field({
  documentType: 'page',
  documentTitle: 'Page',
  field: 'subjects',
  autoTag: null,
  limit: null,
})

const ran = (documentType: string, field: string) => ({
  _key: fieldKey(documentType, field),
  documentType,
  field,
})

/** The last run tagged the article's and the page's fields, and a type since removed. */
const LAST_RUN: LastRun = {
  at: '2026-12-07T00:00:00Z',
  spent: 36,
  fields: [ran('page', 'subjects'), ran('article', 'themes'), ran('note', 'subjects')],
}

const concept = (id: string, over: Partial<RunConcept> = {}): RunConcept => ({
  id,
  prefLabel: id,
  definition: `${id} defined.`,
  example: `${id} example.`,
  top: false,
  hasNarrower: false,
  broader: [],
  ...over,
})

const CONCEPTS = [
  concept('group', {top: true, hasNarrower: true, example: null}),
  concept('leaf-top', {top: true}),
  concept('a', {example: null}),
  concept('b', {definition: null, example: null}),
]

const CALIBRATION: Calibration & {at: string} = {
  floor: 4.8,
  mins: [0.36, 0.43],
  shares: [0.161, 0.051],
  pairs: 2628,
  documents: 73,
  concepts: 36,
  thin: false,
  at: '2026-12-07T00:00:00Z',
}

const input = (over: Partial<Parameters<typeof autoTagStatus>[0]> = {}) =>
  autoTagStatus({
    settings: {enabled: true, projection: '{ _type == "article" => { title } }', status: 'ready'},
    coverage: new Map([
      ['skosConcept', 'projected'],
      ['article', 'projected'],
      ['presentation', 'unprojected'],
    ]),
    projectedFields: new Map([['article', ['title']]]),
    fields: [ARTICLE, PRESENTATION, PAGE],
    concepts: CONCEPTS,
    counts: new Map([
      ['article', 73],
      ['presentation', 12],
      ['page', 18],
    ]),
    schemeRecord: {...emptySchemeRecord('scheme'), calibration: CALIBRATION},
    release: null,
    rules: DEFAULT_SELECTION_RULES,
    ...over,
  })

describe('autoTagStatus', () => {
  // #299, D88: what Tag's Tagged drafts lists, from the record and the drafts as they stand.
  it('carries the batch’s drafts, and which are gone', () => {
    const drafted = {
      at: 't',
      documents: [{_key: 'd1', document: 'd1', hadDraft: false, rev: 'r1', before: []}],
      eligible: 12,
    }
    const schemeRecord = {...emptySchemeRecord('scheme'), drafted}
    expect(input({schemeRecord, draftRevisions: new Map([['d1', 'r1']])}).taggedDrafts).toEqual({
      documents: ['d1'],
      edited: [],
      gone: [],
      publishable: 1,
      eligible: 12,
    })
    expect(input({schemeRecord}).taggedDrafts).toMatchObject({gone: ['d1'], publishable: 0})
    expect(input({}).taggedDrafts).toBeNull()
  })

  // #297: the Staging Preview names each segment's concepts on hover.
  it("names the scheme's concepts by id, every one, candidate or not, and 'Untitled' unlabeled", () => {
    const names = input({
      concepts: [
        concept('group', {prefLabel: 'Methods', top: true, hasNarrower: true}),
        concept('a', {prefLabel: 'Survey'}),
        concept('b', {prefLabel: null}),
      ],
    }).conceptNames
    expect(names).toEqual(
      new Map([
        ['group', 'Methods'],
        ['a', 'Survey'],
        ['b', 'Untitled'],
      ]),
    )
  })

  it('lists every field bound to the scheme, Auto Tag on or off, with its coverage and document count', () => {
    expect(
      input().fields.map((f) => [
        f.documentType,
        f.field,
        f.autoTag !== null,
        f.coverage,
        f.documents,
      ]),
    ).toEqual([
      ['article', 'themes', true, 'projected', 73],
      ['presentation', 'topics', true, 'unprojected', 12],
      ['page', 'subjects', false, 'unknown', 18],
    ])
  })

  // #277: each field AutoTag can write carries what readiness warns of it.
  it("carries each writable field's warnings, beside its coverage", () => {
    // article's projection now outputs its themes field; page's subjects has AutoTag off.
    const projectedFields = new Map([
      ['article', ['title', 'themes']],
      ['page', ['subjects']],
    ])
    expect(input({projectedFields}).fields.map((f) => [f.field, f.warnings])).toEqual([
      ['themes', ['tags-embedded']],
      ['topics', []],
      ['subjects', []],
    ])
  })

  it("answers no count for a field's type before the counts are read", () => {
    expect(input({counts: null}).fields.map((f) => f.documents)).toEqual([null, null, null])
  })

  it("counts the concepts that can tag under the scheme's rules, and the notes on their text", () => {
    // By default a top concept with narrower ones groups the others rather than tagging.
    expect(input().concepts).toEqual({
      total: 4,
      canTag: 3,
      grouping: 1,
      noDefinition: 1,
      noExample: 2,
      tooLong: 0,
      noText: 0,
    })
  })

  it("takes the calibration from the scheme's record, or none without one", () => {
    expect(input().calibration).toEqual(CALIBRATION)
    expect(input({schemeRecord: null}).calibration).toBeNull()
  })

  it("takes the most recent run from the scheme's record, or none without one", () => {
    const record = {...emptySchemeRecord('scheme'), lastRun: LAST_RUN}
    expect(input({schemeRecord: record}).lastRun).toEqual(LAST_RUN)
    expect(input({schemeRecord: null}).lastRun).toBeNull()
    // A record written before the last run was kept has no field for it.
    const {lastRun: _, ...older} = emptySchemeRecord('scheme')
    expect(input({schemeRecord: older}).lastRun).toBeNull()
  })

  // #286: Match advises recalibrating after a model change without a run in the session.
  it("carries the embedding-model change the scheme's record holds, or none", () => {
    const modelShift = {compared: 36, moved: 30, median: 0.04, at: 't1'}
    expect(input({schemeRecord: {...emptySchemeRecord('scheme'), modelShift}}).modelShift).toEqual(
      modelShift,
    )
    expect(input({schemeRecord: null}).modelShift).toBeNull()
    const {modelShift: _, ...older} = emptySchemeRecord('scheme')
    expect(input({schemeRecord: older}).modelShift).toBeNull()
  })

  // D36: Stage is blocked, and Clear offered, while the release the scheme staged into is open.
  it('carries the open release the scheme staged into, or none', () => {
    const staged = {release: 'rTag', at: 't'}
    const schemeRecord = {...emptySchemeRecord('scheme'), staged}
    const release = {name: 'rTag', state: 'active', title: 'Auto Tag', releaseType: 'undecided'}
    expect(input({schemeRecord, release}).staged).toEqual({
      ...staged,
      title: 'Auto Tag',
      state: 'active',
      clearable: true,
    })
    expect(input({schemeRecord, release: {...release, state: 'published'}}).staged).toBeNull()
    expect(input({schemeRecord, release: null}).staged).toBeNull()
    expect(input().staged).toBeNull()
  })

  it("carries the scheme's rules, for a field's default limit", () => {
    expect(input().rules).toBe(DEFAULT_SELECTION_RULES)
  })

  it('carries the readiness report, which a scheme with no field to tag fails', () => {
    // Presentation is left out of the projection (#290), so the run can't start.
    expect(input().readiness).toMatchObject({
      canRun: false,
      problems: ['types-not-projected'],
      notProjected: ['Presentation'],
    })
    expect(input({fields: [PAGE]}).readiness.problems).toEqual(['no-fields'])
  })
})

describe('runSpecs', () => {
  it('turns the selected fields into what a run prepares with', () => {
    expect(runSpecs([ARTICLE, PRESENTATION])).toEqual([
      {documentType: 'article', field: 'themes', kind: 'array', limit: 6, contentFields: ['body']},
      {
        documentType: 'presentation',
        field: 'topics',
        kind: 'array',
        limit: 3,
        contentFields: ['body'],
      },
    ])
  })

  it("carries a field's branch, when its filter names one (#256)", () => {
    const [spec] = runSpecs([field({branchId: 'bbb111'})])
    expect(spec.branchId).toBe('bbb111')
    expect(runSpecs([ARTICLE])[0]).not.toHaveProperty('branchId')
  })

  it('carries the readOnly functions to check at staging, when there are any', () => {
    const check = () => false
    const [spec] = runSpecs([field({readOnly: 'conditional', readOnlyChecks: {field: check}})])
    expect(spec.readOnly).toEqual({field: check})
    expect(runSpecs([ARTICLE])[0]).not.toHaveProperty('readOnly')
  })

  it("leaves out a field Auto Tag can't tag", () => {
    expect(runSpecs([PAGE, field({readOnly: true})])).toEqual([])
  })

  // #271: staging to drafts skips a type that publishes on edit.
  it('carries a document type that publishes on edit, for staging to know', () => {
    expect(runSpecs([field({liveEdit: true})])[0].liveEdit).toBe(true)
    expect(runSpecs([ARTICLE])[0]).not.toHaveProperty('liveEdit')
  })
})
