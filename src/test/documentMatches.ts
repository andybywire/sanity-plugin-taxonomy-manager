import type {AutoTagConfig} from '../core/autoTag/config'
import {withFilterOptions} from '../core/autoTag/fieldOptions'
import {conceptFingerprint} from '../core/autoTag/fingerprint'
import {emptyConceptRecord, emptySchemeRecord, withScores} from '../core/autoTag/records'
import type {RunConcept, RunDocument} from '../core/autoTag/run'
import {DEFAULT_SELECTION_RULES} from '../core/autoTag/selection'

import type {FakeDataPortConfig} from './FakeDataPort'

/**
 * Shared fixtures for finding one document's matches (D96): an article in its
 * form, and a calibrated scheme of 20 concepts it's scored against. Used by the
 * hook's tests and the footer's.
 */

const field = (name: string, branchId: string | null = null) => ({
  name,
  type: {
    name: 'array',
    jsonType: 'array',
    of: [
      {
        options: {
          filter: withFilterOptions((props: unknown) => props, {
            schemeId: 'sch1',
            branchId,
            autoTag: {contentFields: ['title', 'body']},
          }),
        },
      },
    ],
  },
})
/** Studio's compiled schema: one type, two AutoTag fields on the scheme, one of them a branch's. */
export const SCHEMA_TYPES: Record<string, unknown> = {
  article: {
    name: 'article',
    jsonType: 'object',
    type: {name: 'document'},
    fields: [field('topics'), field('genre', 'br')],
  },
}

const concept = (id: string, over: Partial<RunConcept> = {}): RunConcept => ({
  id,
  prefLabel: id,
  definition: `${id} defined.`,
  top: false,
  hasNarrower: false,
  broader: [],
  ...over,
})
export const CONCEPTS = [
  concept('root', {conceptId: 'br', hasNarrower: true}),
  concept('g1', {broader: ['root']}),
  ...Array.from({length: 18}, (_, i) => concept(`k${i}`)),
]
const saved: RunDocument = {
  id: 'd1',
  type: 'article',
  fingerprint: 'fp-d1',
  chunks: ['Title\n\nBody.'],
  fields: [
    {field: 'topics', existing: [], limit: null},
    {field: 'genre', existing: [], limit: null, branchId: 'br'},
  ],
}
const records = {
  concepts: CONCEPTS.map((c) =>
    withScores(emptyConceptRecord(c.id), {
      scheme: 'scheme',
      queryFingerprint: conceptFingerprint(c),
      self: 9,
      scoredAt: 't0',
      scores: [{doc: 'other', raw: 7.2, docFingerprint: 'fp-other', kept: true}],
    }),
  ),
  schemes: [
    {
      ...emptySchemeRecord('scheme'),
      calibration: {
        floor: 5,
        mins: [0.45, 0.54],
        shares: [0.2, 0.08],
        pairs: 100,
        documents: 50,
        concepts: 20,
        thin: false,
        at: 't0',
      },
    },
  ],
}
export const config = (over: FakeDataPortConfig = {}): FakeDataPortConfig => ({
  embeddingsSettings: {
    enabled: true,
    projection: '{ _type == "article" => { title, body } }',
    status: 'ready',
  },
  coverage: {article: 'projected'},
  projectedFields: {article: ['title', 'body']},
  schemeConcepts: CONCEPTS,
  runDocuments: [saved],
  // k0 stands out in the text; g1 is the best of its branch.
  chunkScores: CONCEPTS.map((c) => ({
    concept: c.id,
    score: c.id === 'k0' ? 8 : c.id === 'g1' ? 6 : 5,
  })),
  forwardScores: Object.fromEntries(
    CONCEPTS.map((c) => [c.id, {self: 9, scores: {d1: c.id === 'k0' ? 8 : 5.4}}]),
  ),
  records: structuredClone(records),
  ...over,
})
export const uncalibrated = () => ({
  ...structuredClone(records),
  schemes: [emptySchemeRecord('scheme')],
})

export const AUTO_TAG: AutoTagConfig = {
  enabled: true,
  rules: DEFAULT_SELECTION_RULES,
  searchCap: 100,
}
export const agoISO = (seconds: number) => new Date(Date.now() - seconds * 1000).toISOString()

/** The document in its form, settled: last saved ten minutes ago. */
export const formDocument = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
  _id: 'drafts.d1',
  _type: 'article',
  _updatedAt: agoISO(600),
  title: 'Title',
  body: 'Body.',
  topics: [],
  ...over,
})

/**
 * What's stored once a scheme's run has scored the document in the form: `k0` its
 * Strong match, and no other. The document is read as last saved, as the form has it.
 *
 * @param print - the fingerprint of the text the run scored: the document's own by default
 */
export const scored = (
  document: Record<string, unknown>,
  print = saved.fingerprint,
): Pick<FakeDataPortConfig, 'records' | 'runDocuments'> => {
  const {concepts, schemes} = structuredClone(records)
  return {
    runDocuments: [{...saved, updatedAt: document._updatedAt as string}],
    records: {
      schemes,
      concepts: concepts.map((record) => ({
        ...record,
        scoredAt: agoISO(3600),
        scores: [
          ...record.scores,
          {
            _key: 'd1',
            doc: 'd1',
            raw: record.concept === 'k0' ? 8 : 5.4,
            docFingerprint: print,
            keptBy: ['scheme'],
          },
        ],
      })),
    },
  }
}
