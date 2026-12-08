import {describe, expect, it} from 'vitest'

import type {Calibration} from './calibration'
import type {SchemeField} from './fields'
import {emptySchemeRecord} from './records'
import type {RunConcept} from './run'
import {DEFAULT_SELECTION_RULES} from './selection'
import {autoTagStatus} from './status'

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

  it('carries the readiness report, which a scheme with no field to tag fails', () => {
    expect(input().readiness.canRun).toBe(true)
    expect(input({fields: [PAGE]}).readiness.problems).toEqual(['no-fields'])
  })
})
