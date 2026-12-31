import {renderHook, waitFor} from '@testing-library/react'
import {beforeEach, describe, expect, it, vi} from 'vitest'

/**
 * Auto Tag's readiness reads, against a stand-in client. Kept apart from
 * `StudioDataAdapter.test.tsx`, whose client answers no reads: these members
 * make one-shot requests rather than open listeners.
 */
const mocks = vi.hoisted(() => {
  const client = {
    config: () => ({dataset: 'autotag', projectId: 'p1'}),
    request: vi.fn(),
    fetch: vi.fn(),
    mutate: vi.fn(),
  }
  const user = {id: 'u1', name: 'Editor', email: 'editor@example.com', roles: []}
  const workspace: {releases?: {enabled?: boolean}} = {}
  return {client, user, workspace}
})

vi.mock('sanity-plugin-utils', () => ({useListeningQuery: vi.fn()}))
vi.mock('sanity', () => ({
  useClient: () => mocks.client,
  useCurrentUser: () => mocks.user,
  useDocumentStore: () => ({}),
  useWorkspace: () => mocks.workspace,
}))

import {documentFingerprint} from '../core/autoTag/fingerprint'
import {WRITE_GROUP} from '../core/autoTag/rounds'
import {studioDataAdapter} from './StudioDataAdapter'

const PROJECTION = '{ _type == "skosConcept" => { prefLabel }, _type == "article" => { title } }'

beforeEach(() => {
  vi.resetAllMocks()
  mocks.workspace.releases = undefined
})

/** What staging reads: which added concepts are published, then a group's seeds and marks (D115). */
const stagingReads = (seeds: unknown[], marked: unknown[] = []) =>
  mocks.client.fetch.mockResolvedValueOnce(['c3']).mockResolvedValueOnce({seeds, marked})

// #291: one-shot reads, so the panel can read them again without a Studio reload.
describe('StudioDataAdapter — embeddings settings', () => {
  it("reads the dataset's settings from the project API, again at each call", async () => {
    mocks.client.request.mockResolvedValue({enabled: true, projection: PROJECTION, status: 'ready'})
    const read = renderHook(() => studioDataAdapter.useReadEmbeddingsSettings()).result.current

    await expect(read()).resolves.toEqual({enabled: true, projection: PROJECTION, status: 'ready'})
    expect(mocks.client.request).toHaveBeenCalledWith({
      url: '/datasets/autotag/settings/embeddings',
    })

    mocks.client.request.mockResolvedValue({enabled: true, projection: null, status: 'updating'})
    await expect(read()).resolves.toEqual({enabled: true, projection: null, status: 'updating'})
    expect(mocks.client.request).toHaveBeenCalledTimes(2)
  })

  // A role that may not read the project's settings gets a refusal. The panel
  // warns and lets a run go on (D17), so the read answers, never throws.
  it('answers null when the settings are refused', async () => {
    mocks.client.request.mockRejectedValue(Object.assign(new Error('Forbidden'), {statusCode: 403}))
    const read = renderHook(() => studioDataAdapter.useReadEmbeddingsSettings()).result.current
    await expect(read()).resolves.toBeNull()
  })

  it('hands out the same read on every render', () => {
    const {result, rerender} = renderHook(() => studioDataAdapter.useReadEmbeddingsSettings())
    const first = result.current
    rerender()
    expect(result.current).toBe(first)
  })
})

// #270: Studio's own check for releases, read once.
describe('StudioDataAdapter — release support', () => {
  it("reads the project's features, and the workspace's releases option", async () => {
    mocks.client.request.mockResolvedValue(['contentReleases', 'sanityTasks'])
    const {result} = renderHook(() => studioDataAdapter.useReleaseSupport())

    expect(result.current.loading).toBe(true)
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(mocks.client.request).toHaveBeenCalledWith({url: '/features', tag: 'features'})
    expect(result.current).toEqual({
      features: ['contentReleases', 'sanityTasks'],
      releasesEnabled: true,
      loading: false,
    })
  })

  it('reads a workspace that turned releases off', async () => {
    mocks.workspace.releases = {enabled: false}
    mocks.client.request.mockResolvedValue(['contentReleases'])
    const {result} = renderHook(() => studioDataAdapter.useReleaseSupport())

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.releasesEnabled).toBe(false)
  })

  it('answers no features when the list is refused, never throwing', async () => {
    mocks.client.request.mockRejectedValue(new Error('Timed out'))
    const {result} = renderHook(() => studioDataAdapter.useReleaseSupport())

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.features).toBeNull()
  })
})

describe('StudioDataAdapter — type coverage', () => {
  it('tests every type in one query under raw, and classifies the answer', async () => {
    mocks.client.fetch.mockResolvedValue({t0: {title: 'A title'}, t1: {}})
    const read = renderHook(() => studioDataAdapter.useReadTypeCoverage()).result.current
    const answer = await read({types: ['article', 'skosConceptScheme'], projection: PROJECTION})

    expect(mocks.client.fetch).toHaveBeenCalledTimes(1)
    const [query, queryParams, options] = mocks.client.fetch.mock.calls[0]
    expect(query).toContain(PROJECTION)
    expect(queryParams).toEqual({t0: 'article', t1: 'skosConceptScheme'})
    expect(options).toEqual({perspective: 'raw'})
    expect(answer.coverage).toEqual(
      new Map([
        ['article', 'projected'],
        ['skosConceptScheme', 'unprojected'],
      ]),
    )
    // #277: and the field names the projection output for each type it names.
    expect(answer.projectedFields).toEqual(new Map([['article', ['title']]]))
  })

  // #291: read again at each call, so a projection changed with the CLI shows.
  it('asks again at each call', async () => {
    mocks.client.fetch.mockResolvedValue({t0: {}})
    const read = renderHook(() => studioDataAdapter.useReadTypeCoverage()).result.current
    const params = {types: ['article'], projection: PROJECTION}
    expect((await read(params)).coverage.get('article')).toBe('unprojected')

    mocks.client.fetch.mockResolvedValue({t0: {title: 'A title'}})
    expect((await read(params)).coverage.get('article')).toBe('projected')
    expect(mocks.client.fetch).toHaveBeenCalledTimes(2)
  })

  it('asks nothing with no projection, since every document is embedded whole', async () => {
    const read = renderHook(() => studioDataAdapter.useReadTypeCoverage()).result.current
    await expect(read({types: ['article'], projection: null})).resolves.toEqual({
      coverage: new Map(),
      projectedFields: new Map(),
    })
    expect(mocks.client.fetch).not.toHaveBeenCalled()
  })

  it('answers unknown for every type when the query fails', async () => {
    mocks.client.fetch.mockRejectedValue(new Error('Bad projection'))
    const read = renderHook(() => studioDataAdapter.useReadTypeCoverage()).result.current
    const answer = await read({types: ['article'], projection: PROJECTION})

    expect(answer.coverage).toEqual(new Map([['article', 'unknown']]))
    expect(answer.projectedFields).toEqual(new Map())
  })
})

describe('StudioDataAdapter — searches', () => {
  it('sends a forward search as the core builds it, and splits off the self-match', async () => {
    mocks.client.fetch.mockResolvedValue([
      {_id: 'c1', _score: 9.4},
      {_id: 'd1', _score: 6.5},
    ])
    const {result} = renderHook(() => studioDataAdapter.useForwardSearch())
    const scores = await result.current({
      concept: 'c1',
      text: 'Kinship',
      scope: {types: ['article']},
      perspective: 'published',
    })

    const [query, params, options] = mocks.client.fetch.mock.calls[0]
    expect(query).toContain('score(text::semanticSimilarity($searchQuery))')
    expect(params).toEqual({self: 'c1', searchQuery: 'Kinship', types: ['article']})
    expect(options).toEqual({perspective: ['published']})
    expect(scores).toEqual({self: 9.4, scores: new Map([['d1', 6.5]])})
  })

  // D117: a concept is matched by its published text, so its own score has to be its published
  // document's. In the drafts view, `_id == $self` is its draft, which Sanity embeds on its own text.
  describe('measured against the published concept', () => {
    const versions = [
      {_id: 'd1', _originalId: 'drafts.d1'},
      {_id: 'd2', _originalId: 'd2'},
    ]
    const search = {concept: 'c1', text: 'Kinship', scope: {ids: ['d1', 'd2', 'gone']}}
    const answer = () =>
      mocks.client.fetch.mockImplementation((query: string) =>
        Promise.resolve(
          query.includes('semanticSimilarity')
            ? [
                {_id: 'c1', _score: 9.7},
                {
                  _id: 'drafts.d1',
                  _score: 6.5,
                  _embeddings: [{fields: ['body'], fragments: ['Text.']}],
                },
                {_id: 'd2', _score: 6.1},
              ]
            : versions,
        ),
      )
    const searches = () =>
      mocks.client.fetch.mock.calls.filter(([query]) =>
        (query as string).includes('semanticSimilarity'),
      )

    it('searches the versions the view shows, and the published concept, under raw', async () => {
      answer()
      const {result} = renderHook(() => studioDataAdapter.useForwardSearch())
      const scores = await result.current({...search, embeddedText: true, perspective: undefined})

      const [query, params, options] = mocks.client.fetch.mock.calls[0]
      expect([query, params, options]).toEqual([
        '*[_id in $ids]{_id, _originalId}',
        {ids: ['d1', 'd2', 'gone']},
        {perspective: 'drafts'},
      ])
      expect(searches()).toHaveLength(1)
      expect(searches()[0].slice(1)).toEqual([
        {self: 'c1', searchQuery: 'Kinship', ids: ['drafts.d1', 'd2']},
        {perspective: 'raw'},
      ])
      expect(scores).toEqual({
        self: 9.7,
        scores: new Map([
          ['d1', 6.5],
          ['d2', 6.1],
        ]),
        embedded: new Map([['d1', [{field: 'body', text: 'Text.'}]]]),
      })
    })

    it('looks the versions up once for the concepts searched over them, then again in time', async () => {
      vi.useFakeTimers()
      try {
        answer()
        const {result} = renderHook(() => studioDataAdapter.useForwardSearch())
        await result.current({...search, perspective: undefined})
        await result.current({...search, concept: 'c2', perspective: undefined})
        expect(mocks.client.fetch).toHaveBeenCalledTimes(3)
        await result.current({...search, perspective: 'rSpring'})
        expect(mocks.client.fetch).toHaveBeenCalledTimes(5)
        vi.advanceTimersByTime(60_000)
        await result.current({...search, perspective: 'rSpring'})
        expect(mocks.client.fetch).toHaveBeenCalledTimes(7)
      } finally {
        vi.useRealTimers()
      }
    })

    it('looks nothing up in the published view, which shows both as they are', async () => {
      answer()
      const {result} = renderHook(() => studioDataAdapter.useForwardSearch())
      await result.current({...search, perspective: 'published'})
      expect(mocks.client.fetch).toHaveBeenCalledTimes(1)
      expect(mocks.client.fetch.mock.calls[0][2]).toEqual({perspective: ['published']})
    })

    it('spends no search when the versions can’t be read, and asks again the next time', async () => {
      mocks.client.fetch.mockRejectedValueOnce(new Error('Network'))
      const {result} = renderHook(() => studioDataAdapter.useForwardSearch())
      await expect(result.current({...search, perspective: undefined})).rejects.toThrow('Network')
      expect(searches()).toHaveLength(0)
      answer()
      await expect(result.current({...search, perspective: undefined})).resolves.toBeDefined()
    })
  })

  it("sends a chunk search filtered to the scheme's concepts", async () => {
    mocks.client.fetch.mockResolvedValue([{concept: 'c1', score: 7.1}])
    const {result} = renderHook(() => studioDataAdapter.useChunkSearch())
    const scores = await result.current({
      text: 'A chunk.',
      concepts: ['c1'],
      perspective: undefined,
    })

    expect(mocks.client.fetch.mock.calls[0][1]).toEqual({searchQuery: 'A chunk.', concepts: ['c1']})
    expect(scores).toEqual([{concept: 'c1', score: 7.1}])
  })
})

describe('StudioDataAdapter — records', () => {
  it('reads records by their owners, under raw, and answers empty for none', async () => {
    mocks.client.fetch.mockResolvedValue({concepts: [], schemes: []})
    const {result} = renderHook(() => studioDataAdapter.useReadRecords())
    expect(await result.current({concepts: ['c1'], schemes: ['s1']})).toEqual({
      concepts: [],
      schemes: [],
    })
    const [, params, options] = mocks.client.fetch.mock.calls[0]
    expect(params).toEqual({conceptIds: ['autoTag.c1'], schemeIds: ['autoTag.s1']})
    expect(options).toEqual({perspective: 'raw'})
  })

  it('applies planned mutations in one call, and sends nothing for none', async () => {
    mocks.client.mutate.mockResolvedValue({})
    const {result} = renderHook(() => studioDataAdapter.useWriteRecords())
    const mutations = [{patch: {id: 'autoTag.c1', unset: ['marks[_key=="k"]']}}]
    await result.current(mutations)
    await result.current([])

    expect(mocks.client.mutate).toHaveBeenCalledTimes(1)
    expect(mocks.client.mutate).toHaveBeenCalledWith(mutations)
  })
})

describe("StudioDataAdapter — a run's inputs", () => {
  it("reads a scheme's concepts in its order, under the run's perspective", async () => {
    mocks.client.fetch.mockResolvedValue({
      top: ['t1'],
      ids: ['t1', 'c1'],
      concepts: [
        {_id: 'c1', prefLabel: 'C1', broader: ['t1']},
        {_id: 't1', prefLabel: 'T1', broader: []},
      ],
    })
    const {result} = renderHook(() => studioDataAdapter.useReadSchemeConcepts())
    const concepts = await result.current({scheme: 's1', perspective: undefined})

    const [, params, options] = mocks.client.fetch.mock.calls[0]
    expect(params).toEqual({scheme: 's1'})
    expect(options).toEqual({perspective: 'drafts'})
    expect(concepts.map((c) => [c.id, c.top, c.hasNarrower])).toEqual([
      ['t1', true, true],
      ['c1', false, false],
    ])
  })

  it("reads the run's documents in one query, and asks nothing with no fields", async () => {
    mocks.client.fetch.mockResolvedValue([
      {
        _id: 'a1',
        _type: 'article',
        fields: {themes: [{_ref: 'c1'}]},
        content: {},
        embedded: {title: 'A'},
      },
    ])
    const {result} = renderHook(() => studioDataAdapter.useReadRunDocuments())
    const specs = [
      {
        documentType: 'article',
        field: 'themes',
        kind: 'array' as const,
        limit: 6,
        contentFields: ['body'],
      },
    ]
    const documents = await result.current({specs, projection: null, perspective: undefined})

    expect(mocks.client.fetch).toHaveBeenCalledTimes(1)
    expect(documents.map((d) => [d.id, d.fields[0].existing])).toEqual([['a1', ['c1']]])
    expect(await result.current({specs: [], projection: null, perspective: undefined})).toEqual([])
    expect(mocks.client.fetch).toHaveBeenCalledTimes(1)
  })

  // #278, D19: a document the projection leaves out is embedded whole, so it's read again, whole.
  it('reads again, whole and under the same perspective, the documents the projection left out', async () => {
    const row = (id: string, type: string, embedded: object) => ({
      _id: id,
      _type: type,
      fields: {themes: []},
      content: {},
      embedded,
    })
    mocks.client.fetch
      .mockResolvedValueOnce([row('a1', 'article', {title: 'A'}), row('p1', 'post', {})])
      .mockResolvedValueOnce([{_id: 'p1', _type: 'post', title: 'P', themes: [{_ref: 'c1'}]}])
    const spec = (documentType: string) => ({
      documentType,
      field: 'themes',
      kind: 'array' as const,
      limit: 6,
      contentFields: ['body'],
    })
    const {result} = renderHook(() => studioDataAdapter.useReadRunDocuments())
    const documents = await result.current({
      specs: [spec('article'), spec('post')],
      projection: '{ _type == "article" => { title } }',
      perspective: 'published',
    })

    expect(mocks.client.fetch).toHaveBeenCalledTimes(2)
    const [query, params, options] = mocks.client.fetch.mock.calls[1]
    expect([query, params]).toEqual(['*[_id in $ids]', {ids: ['p1']}])
    expect(options).toEqual(mocks.client.fetch.mock.calls[0][2])
    expect(documents.find((d) => d.id === 'p1')?.fingerprint).toBe(
      documentFingerprint({title: 'P'}),
    )
  })

  it("asks nothing more when the projection named every document's type", async () => {
    mocks.client.fetch.mockResolvedValue([
      {_id: 'a1', _type: 'article', fields: {}, content: {}, embedded: {title: 'A'}},
    ])
    const {result} = renderHook(() => studioDataAdapter.useReadRunDocuments())
    const specs = [
      {
        documentType: 'article',
        field: 'themes',
        kind: 'array' as const,
        limit: 6,
        contentFields: ['body'],
      },
    ]
    await result.current({specs, projection: '{ title }', perspective: undefined})
    expect(mocks.client.fetch).toHaveBeenCalledTimes(1)
  })
})

describe('StudioDataAdapter — staging to a release (D7, D27)', () => {
  const specs = [
    {
      documentType: 'article',
      field: 'themes',
      kind: 'array' as const,
      limit: 6,
      contentFields: ['body'],
    },
  ]
  const changes = [
    {document: 'd1', fields: [{field: 'themes', add: ['c3'], remove: ['c1']}]},
    {document: 'd2', fields: [{field: 'themes', add: ['c3'], remove: []}]},
  ]
  const seeds = [
    {
      _id: 'drafts.d1',
      _rev: 'r1',
      _type: 'article',
      themes: [{_type: 'reference', _ref: 'c1', _key: 'k1'}],
    },
    {_id: 'd2', _rev: 'r2', _type: 'article', themes: []},
  ]
  const sent = () =>
    mocks.client.request.mock.calls.map(
      ([req]) => (req as {body: {actions: {actionType: string; baseId?: string}[]}}).body.actions,
    )

  it('creates a new release in its own request, then stages each document in a request of its own', async () => {
    stagingReads(seeds)
    mocks.client.request.mockResolvedValue({})
    const progress: [number, number][] = []
    const {result} = renderHook(() => studioDataAdapter.useStageToRelease())
    const outcome = await result.current({
      release: 'rTag',
      create: {title: 'Auto Tag: Subjects'},
      changes,
      specs,
      onProgress: (done, total) => progress.push([done, total]),
    })

    expect(mocks.client.fetch.mock.calls[1][1]).toEqual({
      ids: ['d1', 'drafts.d1', 'versions.rTag.d1', 'd2', 'drafts.d2', 'versions.rTag.d2'],
      records: ['autoTag.c3', 'autoTag.c1'],
      documents: ['d1', 'd2'],
    })
    expect(mocks.client.fetch.mock.calls[1][2]).toEqual({perspective: 'raw'})
    expect(mocks.client.request.mock.calls[0][0]).toMatchObject({
      url: '/data/actions/autotag',
      method: 'POST',
    })
    expect(sent().map((actions) => actions.map((a) => [a.actionType, a.baseId]))).toEqual([
      [['sanity.action.release.create', undefined]],
      [
        ['sanity.action.document.version.create', 'drafts.d1'],
        ['sanity.action.document.edit', undefined],
      ],
      [
        ['sanity.action.document.version.create', 'd2'],
        ['sanity.action.document.edit', undefined],
      ],
    ])
    expect(outcome).toEqual({staged: ['d1', 'd2'], failed: [], skipped: []})
    expect(progress).toEqual([
      [1, 2],
      [2, 2],
    ])
  })

  it('keeps going past a document that fails, and names it', async () => {
    stagingReads(seeds)
    const error = new Error('409 revision changed')
    mocks.client.request.mockRejectedValueOnce(error).mockResolvedValueOnce({})
    const {result} = renderHook(() => studioDataAdapter.useStageToRelease())
    const outcome = await result.current({release: 'rTag', changes, specs})

    expect(sent()).toHaveLength(2)
    expect(outcome).toEqual({staged: ['d2'], failed: [{document: 'd1', error}], skipped: []})
  })

  it('reports a document with no version left as failed, and sends nothing for it', async () => {
    stagingReads([seeds[1]])
    mocks.client.request.mockResolvedValue({})
    const {result} = renderHook(() => studioDataAdapter.useStageToRelease())
    const outcome = await result.current({release: 'rTag', changes, specs})

    expect(sent()).toHaveLength(1)
    expect(outcome.staged).toEqual(['d2'])
    expect(outcome.failed.map((f) => f.document)).toEqual(['d1'])
  })

  // D35: Studio's rules for who may edit a field apply, checked against the whole version.
  it("skips the fields the current user can't edit, sending nothing for a document left with none", async () => {
    const asked: unknown[] = []
    const locked = (context: {document: unknown; currentUser: unknown}) => {
      asked.push(context.currentUser)
      return (context.document as {locked?: boolean}).locked === true
    }
    const checked = [{...specs[0], readOnly: {field: locked}}]
    const whole = [
      {...seeds[0], locked: true, body: []},
      {...seeds[1], locked: false},
    ]
    stagingReads(whole)
    mocks.client.request.mockResolvedValue({})
    const {result} = renderHook(() => studioDataAdapter.useStageToRelease())
    const outcome = await result.current({release: 'rTag', changes, specs: checked})

    expect(mocks.client.fetch.mock.calls[1][0]).toContain('"seeds": *[_id in $ids], ')
    expect(asked).toEqual([mocks.user, mocks.user])
    expect(sent()).toHaveLength(1)
    expect(outcome).toEqual({
      staged: ['d2'],
      failed: [],
      skipped: [{document: 'd1', fields: ['themes'], reason: 'read-only'}],
    })
  })

  // Whether a project can use Releases can't be asked (D27): the attempt is the test.
  it("stops before any document when the release can't be created", async () => {
    mocks.client.request.mockRejectedValueOnce(
      Object.assign(new Error('Forbidden'), {statusCode: 403}),
    )
    const {result} = renderHook(() => studioDataAdapter.useStageToRelease())
    await expect(
      result.current({release: 'rTag', create: {title: 'Auto Tag: Subjects'}, changes, specs}),
    ).rejects.toThrow('Forbidden')
    expect(sent()).toHaveLength(1)
    expect(mocks.client.fetch).not.toHaveBeenCalled()
  })
})

// #271, D53: where releases aren't available, each document's draft is edited.
describe('StudioDataAdapter — staging to drafts', () => {
  const article = {
    documentType: 'article',
    field: 'themes',
    kind: 'array' as const,
    limit: 6,
    contentFields: ['body'],
  }
  const changes = [
    {document: 'd1', fields: [{field: 'themes', add: ['c3'], remove: ['c1']}]},
    {document: 'd2', fields: [{field: 'themes', add: ['c3'], remove: []}]},
  ]
  const seeds = [
    {
      _id: 'drafts.d1',
      _rev: 'r1',
      _type: 'article',
      themes: [{_type: 'reference', _ref: 'c1', _key: 'k1'}],
    },
    {_id: 'd1', _rev: 'p1', _type: 'article', themes: []},
    {_id: 'd2', _rev: 'r2', _type: 'article', themes: []},
  ]
  const sent = () =>
    mocks.client.request.mock.calls.map(
      ([req]) =>
        (req as {body: {actions: {actionType: string; draftId?: string; patch?: unknown}[]}}).body
          .actions,
    )

  it("edits each document's draft in a request of its own, from its draft or published fields", async () => {
    stagingReads(seeds)
    mocks.client.request.mockResolvedValueOnce({transactionId: 'tx1'}).mockResolvedValueOnce({
      transactionId: 'tx2',
    })
    const progress: [number, number][] = []
    const {result} = renderHook(() => studioDataAdapter.useStageToDrafts())
    const outcome = await result.current({
      changes,
      specs: [article],
      onProgress: (done, total) => progress.push([done, total]),
    })

    expect(mocks.client.fetch.mock.calls[1][1]).toEqual({
      ids: ['d1', 'drafts.d1', 'd2', 'drafts.d2'],
      records: ['autoTag.c3', 'autoTag.c1'],
      documents: ['d1', 'd2'],
    })
    expect(mocks.client.fetch.mock.calls[1][2]).toEqual({perspective: 'raw'})
    expect(sent().map((actions) => actions.map((a) => [a.actionType, a.draftId]))).toEqual([
      [['sanity.action.document.edit', 'drafts.d1']],
      [['sanity.action.document.edit', 'drafts.d2']],
    ])
    // d1's draft held c1, which goes; d2 had no draft, so its published fields are the start.
    const [[d1]] = sent()
    expect(d1.patch).toEqual({
      set: {themes: [expect.objectContaining({_ref: 'c3', _weak: false})]},
    })
    // #272: each edit's revision, and what it changed, for undo and publish.
    expect(outcome).toEqual({
      staged: ['d1', 'd2'],
      failed: [],
      skipped: [],
      drafted: [
        {
          document: 'd1',
          hadDraft: true,
          rev: 'tx1',
          publishedRev: seeds.find((s) => s._id === 'd1')?._rev ?? null,
          before: {themes: seeds[0].themes},
          after: {themes: ['c3']},
        },
        {
          document: 'd2',
          hadDraft: false,
          rev: 'tx2',
          publishedRev: seeds.find((s) => s._id === 'd2')?._rev ?? null,
          before: {themes: []},
          after: {themes: ['c3']},
        },
      ],
    })
    expect(progress).toEqual([
      [1, 2],
      [2, 2],
    ])
  })

  it('skips a document whose type publishes on edit, saying why, and sends nothing for it', async () => {
    const note = {...article, documentType: 'note', liveEdit: true as const}
    stagingReads([{_id: 'd1', _rev: 'p1', _type: 'note', themes: []}, seeds[2]])
    mocks.client.request.mockResolvedValue({})
    const {result} = renderHook(() => studioDataAdapter.useStageToDrafts())
    const outcome = await result.current({changes, specs: [article, note]})

    expect(sent()).toHaveLength(1)
    expect(outcome).toMatchObject({
      staged: ['d2'],
      failed: [],
      skipped: [{document: 'd1', fields: ['themes'], reason: 'live-edit'}],
    })
    expect(outcome.drafted.map((d) => d.document)).toEqual(['d2'])
  })

  it('keeps going past a document that fails, and names one that no longer exists', async () => {
    stagingReads([seeds[2]])
    const error = new Error('Forbidden')
    mocks.client.request.mockRejectedValueOnce(error)
    const {result} = renderHook(() => studioDataAdapter.useStageToDrafts())
    const outcome = await result.current({changes, specs: [article]})

    expect(outcome.staged).toEqual([])
    expect(outcome.failed.map((f) => f.document)).toEqual(['d1', 'd2'])
    expect(outcome.failed[1].error).toBe(error)
  })
})

// D115: a round can take minutes, and Sanity can't guard a draft's edit by revision.
describe('StudioDataAdapter — staging what authors are working on', () => {
  const spec = {
    documentType: 'article',
    field: 'themes',
    kind: 'array' as const,
    limit: 2,
    contentFields: ['body'],
  }
  const docs = Array.from({length: WRITE_GROUP + 2}, (_, i) => `d${i}`)
  const last = docs[docs.length - 1]
  const changes = docs.map((document) => ({
    document,
    fields: [{field: 'themes', add: ['c3'], remove: ['c1']}],
  }))
  const ref = (id: string) => ({_type: 'reference', _ref: id, _key: id})
  /** Answers each read from the documents as they stand when it's made. */
  const serve = (
    themes: Map<string, string[]>,
    marked: () => unknown[] = () => [],
    reads: {fail?: number} = {},
  ) => {
    let n = 0
    mocks.client.fetch.mockImplementation((_query: string, params: {documents?: string[]}) => {
      if (!params.documents) return Promise.resolve(['c3'])
      if (++n === reads.fail) return Promise.reject(new Error('Network'))
      return Promise.resolve({
        seeds: params.documents.map((d) => ({
          _id: d,
          _rev: `r-${d}`,
          _type: 'article',
          themes: (themes.get(d) ?? ['c1']).map(ref),
        })),
        marked: marked(),
      })
    })
  }
  const refsSent = () =>
    mocks.client.request.mock.calls.map(([req]) => {
      const [{patch}] = (req as {body: {actions: {patch: {set: {themes: {_ref: string}[]}}}[]}})
        .body.actions
      return patch.set.themes.map((t) => t._ref)
    })

  it('keeps a tag an author adds while earlier documents are being staged', async () => {
    const themes = new Map<string, string[]>()
    serve(themes)
    mocks.client.request.mockImplementation(() => {
      themes.set(last, ['c1', 'mine'])
      return Promise.resolve({transactionId: 't'})
    })
    const {result} = renderHook(() => studioDataAdapter.useStageToDrafts())
    const outcome = await result.current({changes, specs: [spec]})

    expect(outcome.staged).toEqual(docs)
    expect(refsSent().at(0)).toEqual(['c3'])
    expect(refsSent().at(-1)).toEqual(['mine', 'c3'])
  })

  it.each(['drafts', 'a release'])(
    'skips what its author has changed since, staging the rest to %s',
    async (target) => {
      // Full since, and a tag pinned since.
      serve(new Map([['d0', ['x', 'y']]]), () => [
        {concept: 'c1', marks: [{doc: 'd1', field: 'themes', kind: 'pinned'}]},
      ])
      mocks.client.request.mockResolvedValue({transactionId: 't'})
      const toDrafts = renderHook(() => studioDataAdapter.useStageToDrafts()).result.current
      const toRelease = renderHook(() => studioDataAdapter.useStageToRelease()).result.current
      const params = {changes, specs: [spec]}
      const outcome = await (target === 'drafts'
        ? toDrafts(params)
        : toRelease({...params, release: 'rTag'}))

      expect(outcome.staged).toEqual(docs.slice(2))
      expect(outcome.skipped).toEqual([
        {document: 'd0', fields: ['themes'], reason: 'changed'},
        {document: 'd1', fields: ['themes'], reason: 'changed'},
      ])
    },
  )

  // D116: so a tab that closes partway leaves drafts AutoTag knows about.
  it('reports each group’s drafts before it writes the next', async () => {
    serve(new Map())
    mocks.client.request.mockResolvedValue({transactionId: 't'})
    const reported: {documents: string[]; sent: number}[] = []
    const {result} = renderHook(() => studioDataAdapter.useStageToDrafts())
    const outcome = await result.current({
      changes,
      specs: [spec],
      onDrafted: (edits) => {
        reported.push({
          documents: edits.map((e) => e.document),
          sent: mocks.client.request.mock.calls.length,
        })
        return Promise.resolve()
      },
    })
    expect(reported).toEqual([
      {documents: docs.slice(0, WRITE_GROUP), sent: WRITE_GROUP},
      {documents: docs.slice(WRITE_GROUP), sent: docs.length},
    ])
    expect(outcome.drafted.map((d) => d.document)).toEqual(docs)
  })

  it('fails the documents it can’t read, and keeps what it staged', async () => {
    serve(new Map(), undefined, {fail: 2})
    mocks.client.request.mockResolvedValue({transactionId: 't'})
    const {result} = renderHook(() => studioDataAdapter.useStageToDrafts())
    const outcome = await result.current({changes, specs: [spec]})

    expect(outcome.staged).toEqual(docs.slice(0, WRITE_GROUP))
    expect(outcome.drafted).toHaveLength(WRITE_GROUP)
    expect(outcome.failed.map((f) => f.document)).toEqual(docs.slice(WRITE_GROUP))
  })

  it('throws when it can’t read the first ones, with nothing staged', async () => {
    serve(new Map(), undefined, {fail: 1})
    const {result} = renderHook(() => studioDataAdapter.useStageToDrafts())
    await expect(result.current({changes, specs: [spec]})).rejects.toThrow('Network')
    expect(mocks.client.request).not.toHaveBeenCalled()
  })
})

// #273: a round stops cleanly when the same error repeats, rather than failing every document.
describe('StudioDataAdapter — stopping a round', () => {
  const spec = {
    documentType: 'article',
    field: 'themes',
    kind: 'array' as const,
    limit: 6,
    contentFields: ['body'],
  }
  const docs = Array.from({length: 7}, (_, i) => `d${i + 1}`)
  const changes = docs.map((document) => ({
    document,
    fields: [{field: 'themes', add: ['c3'], remove: []}],
  }))
  const seeds = docs.map((d) => ({_id: d, _rev: `r-${d}`, _type: 'article', themes: []}))
  const quota = new Error('Document limit exceeded')

  it('stops staging to drafts after the same error five times in a row, naming the rest untried', async () => {
    stagingReads(seeds)
    mocks.client.request.mockRejectedValue(quota)
    const {result} = renderHook(() => studioDataAdapter.useStageToDrafts())
    const outcome = await result.current({changes, specs: [spec]})

    expect(mocks.client.request).toHaveBeenCalledTimes(5)
    expect(outcome.failed.map((f) => f.document)).toEqual(['d1', 'd2', 'd3', 'd4', 'd5'])
    expect(outcome.stopped).toEqual({error: quota, untried: ['d6', 'd7']})
  })

  it('stops staging to a release the same way', async () => {
    stagingReads(seeds)
    mocks.client.request.mockRejectedValue(quota)
    const {result} = renderHook(() => studioDataAdapter.useStageToRelease())
    const outcome = await result.current({release: 'rTag', changes, specs: [spec]})

    expect(outcome.failed).toHaveLength(5)
    expect(outcome.stopped).toEqual({error: quota, untried: ['d6', 'd7']})
  })

  it('goes on when the errors differ, or a document between them succeeds', async () => {
    stagingReads(seeds)
    mocks.client.request
      .mockRejectedValueOnce(quota)
      .mockRejectedValueOnce(quota)
      .mockRejectedValueOnce(quota)
      .mockRejectedValueOnce(quota)
      .mockResolvedValueOnce({transactionId: 't'})
      .mockRejectedValue(new Error('409 revision changed'))
    const {result} = renderHook(() => studioDataAdapter.useStageToDrafts())
    const outcome = await result.current({changes, specs: [spec]})

    expect(mocks.client.request).toHaveBeenCalledTimes(7)
    expect(outcome.stopped).toBeUndefined()
  })
})

// #272: undo and publish read the recorded drafts' revisions, then send one request per document.
describe('StudioDataAdapter — recorded drafts', () => {
  it("reads each document's draft revision under raw, leaving out a document with no draft", async () => {
    mocks.client.fetch.mockResolvedValueOnce([{_id: 'drafts.d1', _rev: 'r1'}])
    const {result} = renderHook(() => studioDataAdapter.useReadDraftRevisions())
    const revisions = await result.current(['d1', 'd2'])

    expect(mocks.client.fetch.mock.calls[0][1]).toEqual({ids: ['drafts.d1', 'drafts.d2']})
    expect(mocks.client.fetch.mock.calls[0][2]).toEqual({perspective: 'raw'})
    expect(revisions).toEqual(new Map([['d1', 'r1']]))
  })

  // #299, D91: what Discard compares with what AutoTag wrote.
  it("reads the tag fields of each document's draft and published version under raw", async () => {
    const row = {_id: 'drafts.d1', _rev: 'r1', _type: 'article', themes: []}
    mocks.client.fetch.mockResolvedValueOnce([row])
    const {result} = renderHook(() => studioDataAdapter.useReadTaggedVersions())
    const versions = await result.current(['d1'], ['themes'])

    expect(mocks.client.fetch.mock.calls[0]).toEqual([
      '*[_id in $ids]{_id, _rev, _type, "themes": themes}',
      {ids: ['d1', 'drafts.d1']},
      {perspective: 'raw'},
    ])
    expect(versions).toEqual(new Map([['drafts.d1', row]]))
  })

  it('sends each document its own request, going on past one that fails', async () => {
    const error = new Error('409 revision changed')
    mocks.client.request.mockRejectedValueOnce(error).mockResolvedValueOnce({})
    const discard = {actionType: 'sanity.action.document.discard', draftId: 'drafts.d1'}
    const publish = {actionType: 'sanity.action.document.publish', draftId: 'drafts.d2'}
    const {result} = renderHook(() => studioDataAdapter.useSendDraftActions())
    const onProgress = vi.fn()
    const sent = await result.current(
      [
        {document: 'd1', actions: [discard]},
        {document: 'd2', actions: [publish]},
      ],
      onProgress,
    )
    expect(onProgress.mock.calls).toEqual([[1], [2]])

    expect(mocks.client.request).toHaveBeenCalledTimes(2)
    expect(mocks.client.request.mock.calls[1][0]).toMatchObject({
      url: '/data/actions/autotag',
      method: 'POST',
      body: {actions: [publish]},
    })
    expect(sent).toEqual({done: ['d2'], failed: [{document: 'd1', error}]})
  })
})

describe('StudioDataAdapter — the staged release (D36)', () => {
  it("reads a release's document by its system id, under raw, or null when it's gone", async () => {
    const release = {name: 'rTag', state: 'active', title: 'Auto Tag', releaseType: 'undecided'}
    mocks.client.fetch.mockResolvedValueOnce(release).mockResolvedValueOnce(null)
    const {result} = renderHook(() => studioDataAdapter.useReadRelease())

    expect(await result.current('rTag')).toEqual(release)
    expect(mocks.client.fetch.mock.calls[0][1]).toEqual({id: '_.releases.rTag'})
    expect(mocks.client.fetch.mock.calls[0][2]).toEqual({perspective: 'raw'})
    expect(await result.current('rGone')).toBeNull()
  })

  it('archives a release, then deletes it, each in a request of its own', async () => {
    mocks.client.request.mockResolvedValue({})
    const {result} = renderHook(() => studioDataAdapter.useClearRelease())

    expect(await result.current('rTag')).toEqual({archived: true, deleted: true, error: null})
    const actions = mocks.client.request.mock.calls.map(
      ([req]) => (req as {url: string; body: {actions: unknown[]}}).body.actions,
    )
    expect(actions).toEqual([
      [{actionType: 'sanity.action.release.archive', releaseId: 'rTag'}],
      [{actionType: 'sanity.action.release.delete', releaseId: 'rTag'}],
    ])
    expect(mocks.client.request.mock.calls[0][0]).toMatchObject({
      url: '/data/actions/autotag',
      method: 'POST',
    })
  })

  it('says how far it got: archived but not deleted, or neither', async () => {
    const error = new Error('Forbidden')
    mocks.client.request.mockResolvedValueOnce({}).mockRejectedValueOnce(error)
    const {result} = renderHook(() => studioDataAdapter.useClearRelease())
    expect(await result.current('rTag')).toEqual({archived: true, deleted: false, error})

    mocks.client.request.mockRejectedValueOnce(error)
    expect(await result.current('rTag')).toEqual({archived: false, deleted: false, error})
    // A release that wasn't archived isn't deleted either.
    expect(mocks.client.request).toHaveBeenCalledTimes(3)
  })
})

describe('StudioDataAdapter — document counts', () => {
  it('counts each type in one query under the given perspective, and asks nothing for none', async () => {
    mocks.client.fetch.mockResolvedValue({t0: 73, t1: 12})
    const {result} = renderHook(() => studioDataAdapter.useCountDocuments())
    const counts = await result.current({types: ['article', 'presentation'], perspective: 'rTag'})

    expect(mocks.client.fetch).toHaveBeenCalledWith(
      '{"t0": count(*[_type == $t0]), "t1": count(*[_type == $t1])}',
      {t0: 'article', t1: 'presentation'},
      {perspective: ['rTag']},
    )
    expect(counts).toEqual(
      new Map([
        ['article', 73],
        ['presentation', 12],
      ]),
    )
    expect(await result.current({types: [], perspective: undefined})).toEqual(new Map())
    expect(mocks.client.fetch).toHaveBeenCalledTimes(1)
  })
})
