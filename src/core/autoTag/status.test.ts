import {describe, expect, it} from 'vitest'

import type {Calibration} from './calibration'
import type {SchemeField} from './fields'
import {emptySchemeRecord, fieldKey, type LastRun} from './records'
import type {RunConcept} from './run'
import {DEFAULT_SELECTION_RULES} from './selection'
import {autoTagStatus, initialSelection, lastRunSelection, runSpecs} from './status'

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
    expect(input().readiness.canRun).toBe(true)
    expect(input({fields: [PAGE]}).readiness.problems).toEqual(['no-fields'])
  })
})

describe('lastRunSelection', () => {
  const READ_ONLY = field({documentType: 'note', documentTitle: 'Note', readOnly: true})

  it("selects the last run's fields that can still be tagged, in the schema's order", () => {
    const lastRun = {...LAST_RUN, fields: [ran('presentation', 'topics'), ran('article', 'themes')]}
    expect(lastRunSelection([ARTICLE, PRESENTATION, PAGE], lastRun)).toEqual({
      selected: [ARTICLE, PRESENTATION],
      dropped: [],
    })
  })

  it("names the fields it can't select: gone from the schema, Auto Tag off, or read-only", () => {
    const lastRun = {...LAST_RUN, fields: [...LAST_RUN.fields, ran('note', 'themes')]}
    expect(lastRunSelection([ARTICLE, PAGE, READ_ONLY], lastRun)).toEqual({
      selected: [ARTICLE],
      dropped: [
        {documentType: 'page', field: 'subjects'},
        {documentType: 'note', field: 'subjects'},
        {documentType: 'note', field: 'themes'},
      ],
    })
  })
})

describe('initialSelection', () => {
  const READ_ONLY = field({documentType: 'note', documentTitle: 'Note', readOnly: true})

  it("selects the last run's fields that can still be tagged", () => {
    const lastRun = {...LAST_RUN, fields: [ran('presentation', 'topics')]}
    expect(initialSelection([ARTICLE, PRESENTATION, PAGE], lastRun)).toEqual([PRESENTATION])
  })

  it('selects every field that can be tagged when there is no last run', () => {
    expect(initialSelection([ARTICLE, PRESENTATION, PAGE, READ_ONLY], null)).toEqual([
      ARTICLE,
      PRESENTATION,
    ])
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

  it('carries the readOnly functions to check at staging, when there are any', () => {
    const check = () => false
    const [spec] = runSpecs([field({readOnly: 'conditional', readOnlyChecks: {field: check}})])
    expect(spec.readOnly).toEqual({field: check})
    expect(runSpecs([ARTICLE])[0]).not.toHaveProperty('readOnly')
  })

  it("leaves out a field Auto Tag can't tag", () => {
    expect(runSpecs([PAGE, field({readOnly: true})])).toEqual([])
  })
})
