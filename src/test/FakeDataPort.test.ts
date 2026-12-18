import {renderHook} from '@testing-library/react'
import {describe, expect, it} from 'vitest'

import {planCreateConcept} from '../core/mutations'
import type {ConceptSchemeDocument, DocumentConcepts} from '../types'

import {createFakeDataPort} from './FakeDataPort'

const scheme = {_id: 'scheme-1', _type: 'skosConceptScheme'} as ConceptSchemeDocument['displayed']
const TREE: DocumentConcepts = {topConcepts: [], concepts: []}

describe('createFakeDataPort', () => {
  it('useWatchTree returns the configured fixture synchronously and records params', () => {
    const port = createFakeDataPort({tree: TREE})
    const params = {mode: 'trunk', documentId: 'scheme-1', perspective: undefined} as const

    const {result} = renderHook(() => port.useWatchTree(params))

    expect(result.current).toEqual({data: TREE, loading: false, error: null})
    expect(port.lastWatchParams).toEqual(params)
  })

  it('defaults to a null, non-loading, error-free result', () => {
    const port = createFakeDataPort()
    const {result} = renderHook(() =>
      port.useWatchTree({mode: 'trunk', documentId: 's', perspective: undefined}),
    )
    expect(result.current).toEqual({data: null, loading: false, error: null})
  })

  it('useApplyConceptPlan records each plan it is given, in order', async () => {
    const port = createFakeDataPort()
    const plan = planCreateConcept({
      scheme,
      perspective: undefined,
      conceptType: 'topConcept',
      newConceptUuid: 'u',
      schemeBaseIri: undefined,
      newConceptKey: 'k',
    })

    const {result} = renderHook(() => port.useApplyConceptPlan())
    await result.current(plan)

    expect(port.appliedPlans).toEqual([plan])
  })

  it('useWatchConceptVersions returns the configured versions by id and records params', () => {
    const port = createFakeDataPort({
      conceptVersions: {'concept-1': {published: {updatedAt: '2026-02-08T09:00:00Z'}}},
    })
    const params = {ids: ['concept-1', 'concept-2']}

    const {result} = renderHook(() => port.useWatchConceptVersions(params))

    expect(result.current.data?.get('concept-1')).toEqual({
      published: {updatedAt: '2026-02-08T09:00:00Z'},
    })
    expect(result.current.data?.has('concept-2')).toBe(false)
    expect(port.lastVersionsParams).toEqual(params)
  })

  it('reports versions and releases as null until configured, standing in for queries in flight', () => {
    const port = createFakeDataPort()
    const versions = renderHook(() => port.useWatchConceptVersions({ids: []}))
    const releases = renderHook(() => port.useWatchReleases())

    expect(versions.result.current.data).toBeNull()
    expect(releases.result.current.data).toBeNull()
    expect(port.releasesWatched).toBe(1)
  })
})

describe('createFakeDataPort — concept usage', () => {
  it('useWatchConceptUsage returns the configured counts as a map and records params', () => {
    const port = createFakeDataPort({usage: {a: 19, b: 0}})
    const {result} = renderHook(() =>
      port.useWatchConceptUsage({ids: ['a', 'b'], perspective: undefined}),
    )

    expect(result.current.data?.get('a')).toBe(19)
    expect(result.current.data?.get('b')).toBe(0)
    expect(port.lastUsageParams).toEqual({ids: ['a', 'b'], perspective: undefined})
  })

  it('reports usage as null until configured, standing in for a query in flight', () => {
    const port = createFakeDataPort()
    const {result} = renderHook(() =>
      port.useWatchConceptUsage({ids: ['a'], perspective: undefined}),
    )

    expect(result.current.data).toBeNull()
  })

  it('records the perspective it was asked under', () => {
    const port = createFakeDataPort({usage: {}})
    renderHook(() => port.useWatchConceptUsage({ids: [], perspective: 'rMyRelease'}))

    expect(port.lastUsageParams?.perspective).toBe('rMyRelease')
  })

  it("useEmbeddingsSettings returns the configured settings, and loading until they're set", () => {
    const settings = {enabled: true, projection: null, status: 'ready' as const}
    const {result} = renderHook(() =>
      createFakeDataPort({embeddingsSettings: settings}).useEmbeddingsSettings(),
    )
    expect(result.current).toEqual({settings, loading: false})

    const unreadable = renderHook(() =>
      createFakeDataPort({embeddingsSettings: null}).useEmbeddingsSettings(),
    )
    expect(unreadable.result.current).toEqual({settings: null, loading: false})

    const waiting = renderHook(() => createFakeDataPort().useEmbeddingsSettings())
    expect(waiting.result.current).toEqual({settings: null, loading: true})
  })

  it('useTypeCoverage returns the configured coverage by type and records params', () => {
    const port = createFakeDataPort({coverage: {article: 'projected', skosConcept: 'projected'}})
    const params = {types: ['article', 'skosConcept'], projection: '{ title }'}
    const {result} = renderHook(() => port.useTypeCoverage(params))

    expect(result.current.loading).toBe(false)
    expect(result.current.coverage?.get('article')).toBe('projected')
    expect(result.current.projectedFields).toEqual(new Map())
    expect(port.lastCoverageParams).toEqual(params)
  })

  // #277
  it('useTypeCoverage returns the configured projected fields by type', () => {
    const port = createFakeDataPort({
      coverage: {article: 'projected'},
      projectedFields: {article: ['title', 'themes']},
    })
    const params = {types: ['article'], projection: '{ title, themes }'}
    const {result} = renderHook(() => port.useTypeCoverage(params))
    expect(result.current.projectedFields?.get('article')).toEqual(['title', 'themes'])
  })

  it('answers forward searches from fixtures, narrowed to the ids asked, and counts them', async () => {
    const port = createFakeDataPort({forwardScores: {c1: {self: 9.4, scores: {d1: 6.5, d2: 5.1}}}})
    const search = renderHook(() => port.useForwardSearch()).result.current
    const scores = await search({
      concept: 'c1',
      text: 'Kinship',
      scope: {ids: ['d2']},
      perspective: 'published',
    })

    expect(scores).toEqual({self: 9.4, scores: new Map([['d2', 5.1]])})
    expect(port.forwardSearches).toHaveLength(1)
  })

  it('answers chunk searches with the fixtures in play, and counts them', async () => {
    const port = createFakeDataPort({
      chunkScores: [
        {concept: 'c1', score: 7},
        {concept: 'c9', score: 8},
      ],
    })
    const search = renderHook(() => port.useChunkSearch()).result.current
    expect(await search({text: 'A chunk.', concepts: ['c1'], perspective: undefined})).toEqual([
      {concept: 'c1', score: 7},
    ])
    expect(port.chunkSearches).toHaveLength(1)
  })

  it('records the mutations it is asked to write', async () => {
    const port = createFakeDataPort()
    const write = renderHook(() => port.useWriteRecords()).result.current
    await write([{patch: {id: 'autoTag.c1', unset: []}}])
    expect(port.recordWrites).toEqual([[{patch: {id: 'autoTag.c1', unset: []}}]])
  })

  it("answers a run's inputs from fixtures, and records the documents it was asked for", async () => {
    const concept = {id: 'c1', prefLabel: 'C1', top: false, hasNarrower: false, broader: []}
    const document = {id: 'd1', type: 'article', fingerprint: 'f', chunks: [], fields: []}
    const port = createFakeDataPort({schemeConcepts: [concept], runDocuments: [document]})
    const readConcepts = renderHook(() => port.useReadSchemeConcepts()).result.current
    const readDocuments = renderHook(() => port.useReadRunDocuments()).result.current
    const params = {specs: [], projection: null, perspective: undefined}

    expect(await readConcepts({scheme: 's1', perspective: undefined})).toEqual([concept])
    expect(await readDocuments(params)).toEqual([document])
    expect(port.lastRunDocumentsParams).toEqual(params)
  })

  it('records each staging, and stages every changed document', async () => {
    const port = createFakeDataPort()
    const stage = renderHook(() => port.useStageToRelease()).result.current
    const params = {
      release: 'rTag',
      create: {title: 'Auto Tag: Subjects'},
      changes: [{document: 'd1', fields: [{field: 'themes', add: ['c1'], remove: []}]}],
      specs: [],
    }
    expect(await stage(params)).toEqual({staged: ['d1'], failed: [], skipped: []})
    expect(port.stagings).toEqual([params])
  })

  it('answers document counts from fixtures, and records what it was asked', async () => {
    const port = createFakeDataPort({documentCounts: {article: 73}})
    const countDocuments = renderHook(() => port.useCountDocuments()).result.current
    const params = {types: ['article', 'page'], perspective: undefined}
    expect(await countDocuments(params)).toEqual(
      new Map([
        ['article', 73],
        ['page', 0],
      ]),
    )
    expect(port.lastCountParams).toEqual(params)
  })
})
