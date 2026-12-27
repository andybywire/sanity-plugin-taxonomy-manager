import {act, renderHook, screen, waitFor} from '@testing-library/react'
import {useMemo, useSyncExternalStore, type ReactNode} from 'react'
import {beforeEach, describe, expect, it, vi} from 'vitest'

import {DocumentWatch} from '../components/autoTag/DocumentWatch'
import {DocumentMatchProvider} from '../components/DocumentMatchProvider'
import {SchemeRunProvider} from '../components/SchemeRunProvider'
import type {TaxonomyDataPort} from '../core/ports'
import {TaxonomyPortProvider} from '../seams/TaxonomyPortContext'
import {
  agoISO,
  AUTO_TAG,
  config,
  CONCEPTS,
  formDocument,
  SCHEMA_TYPES,
  scored,
  uncalibrated,
} from '../test/documentMatches'
import {withMark, type MarkKind} from '../core/autoTag/records'
import {markClear, markWrite} from '../core/autoTag/recordWrites'
import {createFakeDataPort} from '../test/FakeDataPort'
import {UiProviders} from '../test/renderWithUi'

/** Studio's compiled schema, and the document in the form, which a test can edit. */
const mocks = vi.hoisted(() => {
  const listeners = new Set<() => void>()
  const form = {
    document: {} as Record<string, unknown>,
    edit(change: Record<string, unknown>) {
      form.document = {...form.document, ...change}
      listeners.forEach((listener) => listener())
    },
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
  return {types: {} as Record<string, unknown>, form}
})
const useForm = () =>
  useSyncExternalStore(mocks.form.subscribe, () => mocks.form.document) as {
    _id: string
    _type: string
  }
vi.mock('sanity', () => {
  const schema = {
    getTypeNames: () => Object.keys(mocks.types),
    get: (name: string) => mocks.types[name],
  }
  return {useSchema: () => schema, useFormValue: () => useForm()}
})

import {useDocumentMatches} from './useDocumentMatches'

mocks.types = SCHEMA_TYPES

/** The `topics` field, which watches the document and its own terms. */
function Watched({perspective, readOnly}: {perspective?: string; readOnly: boolean}) {
  const {topics} = useForm() as {topics?: {_ref: string}[]}
  const terms = useMemo(() => new Set((topics ?? []).map((t) => t._ref)), [topics])
  return (
    <DocumentWatch
      scheme="scheme"
      schemeId="sch1"
      field="topics"
      {...{perspective, terms, readOnly}}
    />
  )
}

/** Two of the document's fields, as two inputs in its form would have them. */
function render(
  port: TaxonomyDataPort,
  perspective?: string,
  {readOnly = false}: {readOnly?: boolean} = {},
) {
  return renderHook(
    () => {
      const document = useForm()
      const shared = {scheme: 'scheme', schemeId: 'sch1', document, perspective}
      return {
        topics: useDocumentMatches({...shared, field: 'topics'}),
        genre: useDocumentMatches({...shared, field: 'genre'}),
      }
    },
    {
      wrapper: ({children}: {children: ReactNode}) => (
        <UiProviders>
          <TaxonomyPortProvider port={port}>
            <SchemeRunProvider autoTag={AUTO_TAG}>
              <DocumentMatchProvider>
                <Watched perspective={perspective} readOnly={readOnly} />
                {children}
              </DocumentMatchProvider>
            </SchemeRunProvider>
          </TaxonomyPortProvider>
        </UiProviders>
      ),
    },
  )
}

beforeEach(() => {
  mocks.form.document = formDocument()
})

describe('useDocumentMatches', () => {
  it('offers both steps for a document that has settled, and spends nothing to say so', async () => {
    const port = createFakeDataPort(config())
    const {result} = render(port)
    await waitFor(() => expect(result.current.topics.action).not.toBeNull())
    expect(result.current.topics.action).toMatchObject({
      action: 'find',
      refines: true,
      // A chunk, then at most the eight best, the branch's one among them.
      searches: 9,
      upTo: true,
    })
    expect(result.current.topics.canRun).toBe(true)
    expect(port.chunkSearches).toEqual([])
    expect(port.forwardSearches).toEqual([])
  })

  describe('with scores a scheme’s run has saved', () => {
    it('has the matches at once, and nothing to search for', async () => {
      const port = createFakeDataPort(config(scored(mocks.form.document)))
      const {result} = render(port)
      await waitFor(() => expect(result.current.topics.action).toEqual({action: 'none'}))
      expect(result.current.topics.matches).toEqual({
        stage: 'refined',
        matches: [{concept: 'k0', score: 0.75, tier: 'strong'}],
      })
      expect(result.current.genre.matches).toEqual({stage: 'refined', matches: []})
      expect(port.chunkSearches).toEqual([])
      expect(port.forwardSearches).toEqual([])
    })

    it('keeps them through an edit, and offers to search the new text', async () => {
      const {result} = render(createFakeDataPort(config(scored(mocks.form.document))))
      await waitFor(() => expect(result.current.topics.action).toEqual({action: 'none'}))
      const {arrival} = result.current.topics
      act(() => mocks.form.edit({body: 'Edited.'}))
      await waitFor(() =>
        expect(result.current.topics.action).toMatchObject({action: 'find', refines: false}),
      )
      expect(result.current.topics.matches).toMatchObject({stage: 'refined'})
      expect(result.current.topics.arrival).toBe(arrival)
      // What the new text finds takes their place.
      await act(() => result.current.topics.run())
      expect(result.current.topics.matches).toEqual({stage: 'found', concepts: ['k0']})
    })

    it('shows the last scores of a text since edited, with a search on offer', async () => {
      const before = scored(mocks.form.document, 'fp-before')
      const {result} = render(createFakeDataPort(config(before)))
      await waitFor(() => expect(result.current.topics.canRun).toBe(true))
      expect(result.current.topics.matches).toMatchObject({stage: 'refined'})
      expect(result.current.topics.action).toMatchObject({action: 'find'})
    })

    // Applying a tag to a published document creates its draft.
    it('reads nothing again when a tag gives the document its first draft', async () => {
      mocks.form.document = {...formDocument(), _id: 'd1'}
      const port = createFakeDataPort(config(scored(mocks.form.document)))
      const {result} = render(port)
      await waitFor(() => expect(result.current.topics.action).toEqual({action: 'none'}))
      const reads = port.runDocumentsReads
      act(() => mocks.form.edit({_id: 'drafts.d1', topics: [{_ref: 'k0'}], _updatedAt: agoISO(0)}))
      expect(result.current.topics.action).toEqual({action: 'none'})
      expect(result.current.topics.matches).toMatchObject({stage: 'refined'})
      expect(port.runDocumentsReads).toBe(reads)
    })

    it('offers a search when the saved scores can’t be read', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const fake = createFakeDataPort(config(scored(mocks.form.document)))
      const refuse = () => Promise.reject(new Error('Refused.'))
      const {result} = render({...fake, useReadRunDocuments: () => refuse})
      await waitFor(() => expect(result.current.topics.canRun).toBe(true))
      expect(result.current.topics.matches).toBeNull()
      expect(result.current.topics.unavailable).toBeNull()
      vi.restoreAllMocks()
    })
  })

  it('finds and refines in one press, for every field on the document', async () => {
    const port = createFakeDataPort(config())
    const {result} = render(port)
    await waitFor(() => expect(result.current.topics.canRun).toBe(true))
    await act(() => result.current.topics.run())
    expect(port.chunkSearches).toHaveLength(1)
    expect(port.chunkSearches[0]).toMatchObject({text: 'Title\n\nBody.', perspective: 'published'})
    expect(result.current.topics.matches).toEqual({
      stage: 'refined',
      matches: [{concept: 'k0', score: 0.75, tier: 'strong'}],
    })
    // Its best didn't stand out in the text, but it's what Find shows: ranked low, it's in doubt.
    expect(result.current.genre.matches).toEqual({
      stage: 'refined',
      matches: [],
      review: [{concept: 'g1', reason: 'mixed'}],
    })
    expect(result.current.genre.action).toEqual({action: 'none'})
    // Only this document's entries are saved, and only this document was read.
    expect(port.lastRunDocumentsParams?.ids).toEqual(['d1'])
    expect(JSON.stringify(port.recordWrites)).toContain('"doc":"d1"')
    expect(JSON.stringify(port.recordWrites)).not.toContain('"doc":"other"')
  })

  it('finds matches alone just after an edit, then counts down to refining', async () => {
    mocks.form.document._updatedAt = agoISO(10)
    const port = createFakeDataPort(config())
    const {result} = render(port)
    await waitFor(() =>
      expect(result.current.topics.action).toMatchObject({refines: false, searches: 1}),
    )
    await act(() => result.current.genre.run())
    expect(result.current.topics.matches).toEqual({stage: 'found', concepts: ['k0']})
    expect(result.current.genre.matches).toEqual({stage: 'found', concepts: ['g1']})
    const {action} = result.current.topics
    expect(action).toMatchObject({action: 'refine', findsAgain: false})
    const waitMs = action?.action === 'refine' ? action.waitMs : 0
    expect(waitMs).toBeGreaterThan(40_000)
    expect(waitMs).toBeLessThanOrEqual(50_000)
    // Pressing early spends nothing.
    expect(result.current.topics.canRun).toBe(false)
    await act(() => result.current.topics.run())
    expect(port.forwardSearches).toEqual([])
  })

  it('counts an edit to the text, saved or not, and never one to a tag', async () => {
    const port = createFakeDataPort(config())
    const {result} = render(port)
    await waitFor(() => expect(result.current.topics.canRun).toBe(true))
    await act(() => result.current.topics.run())
    act(() => mocks.form.edit({topics: [{_ref: 'k0'}], _updatedAt: agoISO(0)}))
    expect(result.current.topics.action).toEqual({action: 'none'})
    act(() => mocks.form.edit({body: 'Edited.'}))
    await waitFor(() =>
      expect(result.current.topics.action).toMatchObject({action: 'find', refines: false}),
    )
    // The last matches stay until there are new ones.
    expect(result.current.topics.matches).toMatchObject({stage: 'refined'})
    await act(() => result.current.topics.run())
    expect(port.chunkSearches.at(-1)?.text).toBe('Title\n\nEdited.')
  })

  it('times an edit from when it’s made, before Sanity has saved it', async () => {
    const {result} = render(createFakeDataPort(config()))
    await waitFor(() => expect(result.current.topics.action).toMatchObject({refines: true}))
    // The form shows the edit at once; its last save is still ten minutes ago.
    act(() => mocks.form.edit({title: 'Retitled'}))
    await waitFor(() => expect(result.current.topics.action).toMatchObject({refines: false}))
  })

  it('counts down again, after one search, when Sanity hasn’t embedded the document', async () => {
    const unembedded = Object.fromEntries(CONCEPTS.map((c) => [c.id, {self: 9, scores: {}}]))
    const port = createFakeDataPort(config({forwardScores: unembedded}))
    const {result} = render(port)
    await waitFor(() => expect(result.current.topics.canRun).toBe(true))
    await act(() => result.current.topics.run())
    expect(port.forwardSearches).toHaveLength(1)
    expect(result.current.topics.matches).toMatchObject({stage: 'found'})
    expect(result.current.topics.action).toMatchObject({action: 'refine'})
    expect(result.current.topics.canRun).toBe(false)
    expect(port.recordWrites).toEqual([])
  })

  it('stops at one search when Sanity still has the text from before an edit, but only once', async () => {
    const embedded = {d1: [{field: 'title', text: 'Old title'}]}
    const scores = config().forwardScores ?? {}
    const port = createFakeDataPort(
      config({
        forwardScores: Object.fromEntries(
          Object.entries(scores).map(([id, answer]) => [id, {...answer, embedded}]),
        ),
      }),
    )
    const {result} = render(port)
    await waitFor(() => expect(result.current.topics.canRun).toBe(true))
    await act(() => result.current.topics.run())
    expect(port.forwardSearches).toHaveLength(1)
    expect(port.forwardSearches[0].embeddedText).toBe(true)
    expect(result.current.topics.matches).toMatchObject({stage: 'found'})
    expect(result.current.topics.canRun).toBe(false)

    // A minute on, still the same: it refines on what's there, and saves none of it.
    const later = Date.now() + 61_000
    vi.spyOn(Date, 'now').mockReturnValue(later)
    await waitFor(() => expect(result.current.topics.canRun).toBe(true), {timeout: 3000})
    await act(() => result.current.topics.run())
    vi.restoreAllMocks()
    expect(result.current.topics.matches).toMatchObject({stage: 'refined'})
    expect(port.recordWrites).toEqual([])
    // And says so, rather than that they're up to date (D120).
    expect(result.current.topics.olderText).toBe(true)
  })

  it('finds matches without a calibration, and says refining needs one', async () => {
    const port = createFakeDataPort(config({records: uncalibrated()}))
    const {result} = render(port)
    await waitFor(() => expect(result.current.topics.canRun).toBe(true))
    await act(() => result.current.topics.run())
    expect(result.current.topics.matches).toEqual({stage: 'found', concepts: ['k0']})
    expect(result.current.topics.action).toMatchObject({
      action: 'refine',
      blocked: 'not-calibrated',
    })
    expect(result.current.topics.canRun).toBe(false)
    expect(port.forwardSearches).toEqual([])
  })

  it('refines in a release’s view without saving: a record holds one version of a document', async () => {
    const port = createFakeDataPort(config())
    const {result} = render(port, 'rABC')
    await waitFor(() => expect(result.current.topics.canRun).toBe(true))
    await act(() => result.current.topics.run())
    expect(result.current.topics.matches).toMatchObject({stage: 'refined'})
    expect(port.forwardSearches[0].perspective).toBe('rABC')
    expect(port.recordWrites).toEqual([])
  })

  it('searches once though two fields ask at the same time, and stops when canceled', async () => {
    const fake = createFakeDataPort(config())
    const search = fake.useChunkSearch()
    let release = () => {}
    const held: typeof search = async (params) => {
      const answer = await search(params)
      await new Promise<void>((resolve) => (release = resolve))
      return answer
    }
    const {result} = render({...fake, useChunkSearch: () => held})
    await waitFor(() => expect(result.current.topics.canRun).toBe(true))
    act(() => {
      void result.current.topics.run()
      void result.current.genre.run()
    })
    await waitFor(() => expect(result.current.genre.busy?.step).toBe('find'))
    expect(fake.chunkSearches).toHaveLength(1)
    expect(result.current.genre.canRun).toBe(false)
    await act(async () => {
      result.current.genre.cancel()
      release()
      await Promise.resolve()
    })
    await waitFor(() => expect(result.current.topics.busy).toBeNull())
    expect(result.current.topics.matches).toBeNull()
    expect(result.current.topics.error).toBeNull()
    expect(fake.forwardSearches).toEqual([])
  })

  it('keeps what it found when refining fails, and says why', async () => {
    const error = new Error('Over quota.')
    const fake = createFakeDataPort(config())
    const {result} = render({...fake, useForwardSearch: () => () => Promise.reject(error)})
    await waitFor(() => expect(result.current.topics.canRun).toBe(true))
    await act(() => result.current.topics.run())
    expect(result.current.topics.error).toEqual({error})
    expect(result.current.topics.matches).toEqual({stage: 'found', concepts: ['k0']})
    expect(result.current.topics.busy).toBeNull()
  })

  it('keeps refined matches that couldn’t be saved, and says so', async () => {
    const error = new Error('No permission.')
    const fake = createFakeDataPort(config())
    const {result} = render({...fake, useWriteRecords: () => () => Promise.reject(error)})
    await waitFor(() => expect(result.current.topics.canRun).toBe(true))
    await act(() => result.current.topics.run())
    expect(result.current.topics.saveError).toEqual({error})
    expect(result.current.topics.matches).toMatchObject({stage: 'refined'})
  })

  it('saves refined matches again without searching, one save at a time', async () => {
    const error = new Error('Failed to fetch')
    const fake = createFakeDataPort(config())
    const write = fake.useWriteRecords()
    let online = false
    let attempts = 0
    let release = () => {}
    const flaky: typeof write = async (mutations) => {
      attempts += 1
      if (!online) throw error
      await new Promise<void>((resolve) => (release = resolve))
      await write(mutations)
    }
    const {result} = render({...fake, useWriteRecords: () => flaky})
    await waitFor(() => expect(result.current.topics.canRun).toBe(true))
    await act(() => result.current.topics.run())
    const spent = [fake.chunkSearches.length, fake.forwardSearches.length]

    // Still offline: it says so again.
    await act(() => result.current.topics.save())
    expect(attempts).toBe(2)
    expect(result.current.topics.saveError).toEqual({error})
    expect(result.current.topics.saving).toBe(false)

    online = true
    act(() => {
      void result.current.topics.save()
      void result.current.genre.save()
    })
    expect(result.current.genre.saving).toBe(true)
    await act(async () => release())
    expect(attempts).toBe(3)
    expect(fake.recordWrites).toHaveLength(1)
    expect(result.current.topics).toMatchObject({saveError: null, saving: false})
    expect(result.current.topics.matches).toMatchObject({stage: 'refined'})
    expect([fake.chunkSearches.length, fake.forwardSearches.length]).toEqual(spent)
  })

  describe('what needs review once ranked', () => {
    /** `g1` stands out in the text, and ranks at 0.1. */
    const doubtful = () =>
      config({
        chunkScores: CONCEPTS.map((c) => ({
          concept: c.id,
          score: c.id === 'k0' ? 8 : c.id === 'g1' ? 7.5 : 5,
        })),
      })

    it('is a match the ranking disagrees with, until the next search', async () => {
      const {result} = render(createFakeDataPort(doubtful()))
      await waitFor(() => expect(result.current.topics.canRun).toBe(true))
      await act(() => result.current.topics.run())
      const review = [{concept: 'g1', reason: 'mixed'}]
      expect(result.current.genre.matches).toEqual({stage: 'refined', matches: [], review})
      expect(result.current.topics.matches).toMatchObject({matches: [{concept: 'k0'}], review})
      act(() => mocks.form.edit({body: 'Edited.'}))
      expect(result.current.genre.matches).toMatchObject({review})
      await waitFor(() => expect(result.current.topics.canRun).toBe(true))
      await act(() => result.current.topics.run())
      expect(result.current.genre.matches).toEqual({stage: 'found', concepts: ['g1']})
    })

    it('is a match too new to be ranked', async () => {
      const concepts = CONCEPTS.map((c) => (c.id === 'k0' ? {...c, definition: 'New.'} : c))
      const {result} = render(createFakeDataPort(config({schemeConcepts: concepts})))
      await waitFor(() => expect(result.current.topics.canRun).toBe(true))
      await act(() => result.current.topics.run())
      expect(result.current.topics.matches).toMatchObject({
        matches: [],
        review: [{concept: 'k0', reason: 'unscored'}],
      })
    })
  })

  it('has nothing to save again when nothing failed to be', async () => {
    const port = createFakeDataPort(config())
    const {result} = render(port)
    await waitFor(() => expect(result.current.topics.canRun).toBe(true))
    await act(() => result.current.topics.save())
    expect(port.recordWrites).toEqual([])
  })

  describe('what stops a search', () => {
    const ON = {enabled: true, projection: '{ title }', status: 'ready'} as const

    it.each([
      [
        'embeddings are off',
        {embeddingsSettings: {enabled: false, projection: null, status: 'ready'}} as const,
        'Embeddings are off for this dataset',
      ],
      [
        'the index has an error',
        {embeddingsSettings: {...ON, status: 'error'}} as const,
        'The embeddings index has an error',
      ],
      [
        'the projection leaves out its type',
        {coverage: {article: 'unprojected', skosConcept: 'projected'}} as const,
        'article isn’t embedded',
      ],
      [
        'the projection leaves out the concepts',
        {coverage: {article: 'projected', skosConcept: 'unprojected'}} as const,
        'Concepts aren’t embedded',
      ],
    ])('says so when %s, and runs none', async (_, over, title) => {
      const port = createFakeDataPort(config(over))
      const {result} = render(port)
      await waitFor(() => expect(result.current.topics.unavailable).not.toBeNull())
      expect(result.current.topics.unavailable).toMatchObject([{title}])
      expect(result.current.topics.canRun).toBe(false)
      await act(() => result.current.topics.run())
      expect(port.chunkSearches).toEqual([])
      expect(port.forwardSearches).toEqual([])
    })

    // The saved matches may be current, which only the text can say.
    it('says nothing until the document’s text is known', async () => {
      const over = {
        embeddingsSettings: {enabled: false, projection: null, status: 'ready'},
      } as const
      const fake = createFakeDataPort(config(over))
      let release = () => {}
      const read = fake.useReadTypeCoverage()
      // Held for the watch alone, which asks after the one type.
      const held: typeof read = async (params) => {
        if (params.types.length === 1) await new Promise<void>((resolve) => (release = resolve))
        return read(params)
      }
      const {result} = render({...fake, useReadTypeCoverage: () => held})
      await waitFor(() => expect(fake.settingsReads).toBeGreaterThan(1))
      expect(result.current.topics).toMatchObject({action: null, unavailable: null})
      await act(async () => release())
      await waitFor(() => expect(result.current.topics.unavailable).not.toBeNull())
    })

    it('says why the scheme couldn’t be read', async () => {
      const fake = createFakeDataPort(config())
      const refused = () => Promise.reject(new Error('Refused'))
      const {result} = render({...fake, useReadSchemeConcepts: () => refused})
      await waitFor(() =>
        expect(result.current.topics.unavailable).toEqual([
          {title: 'The concept scheme couldn’t be read.', text: 'Refused.'},
        ]),
      )
    })

    // D17: a role that can't read the settings can still search.
    it('stops nothing when the settings can’t be read', async () => {
      const {result} = render(createFakeDataPort(config({embeddingsSettings: null})))
      await waitFor(() => expect(result.current.topics.canRun).toBe(true))
      expect(result.current.topics.unavailable).toBeNull()
    })

    // They're changed outside Studio, and were last read as it loaded (#291).
    it('reads the settings again before standing by them', async () => {
      const fake = createFakeDataPort(config())
      let reads = 0
      const read = () => {
        reads += 1
        return Promise.resolve(
          reads === 1 ? ({enabled: false, projection: null, status: 'ready'} as const) : ON,
        )
      }
      const {result} = render({...fake, useReadEmbeddingsSettings: () => read})
      await waitFor(() => expect(result.current.topics.canRun).toBe(true))
      expect(result.current.topics.unavailable).toBeNull()
      // As Studio loaded, then once for each of the two fields here.
      expect(reads).toBe(3)
    })

    it('tells a field whose branch has no concepts from the document’s others', async () => {
      const concepts = CONCEPTS.filter((c) => c.id !== 'g1')
      const {result} = render(createFakeDataPort(config({schemeConcepts: concepts})))
      await waitFor(() => expect(result.current.topics.canRun).toBe(true))
      expect(result.current.topics.noConcepts).toBe(false)
      expect(result.current.genre.noConcepts).toBe(true)
      expect(result.current.genre.canRun).toBe(false)
    })
  })

  // #306: pinned and blocked, by document and field.
  describe('marks', () => {
    /** Records with marks on the document's `topics`. */
    const marked = (marks: Record<string, MarkKind>, from = config().records) => ({
      schemes: from?.schemes ?? [],
      concepts: (from?.concepts ?? []).map((record) =>
        marks[record.concept]
          ? withMark(record, {doc: 'd1', field: 'topics', kind: marks[record.concept], at: 't'})
          : record,
      ),
    })
    const NONE = {pinned: new Set(), blocked: new Set()}

    it('reads each field’s own, on a scheme with no calibration too', async () => {
      const records = marked({k1: 'blocked', k2: 'pinned'}, uncalibrated())
      mocks.form.document = formDocument({topics: [{_ref: 'k2'}]})
      const {result} = render(createFakeDataPort(config({records})))
      await waitFor(() =>
        expect(result.current.topics.marks).toEqual({
          pinned: new Set(['k2']),
          blocked: new Set(['k1']),
        }),
      )
      expect(result.current.genre.marks).toEqual(NONE)
    })

    it('blocks a match at once, saves it, and brings it back when it’s unblocked', async () => {
      const port = createFakeDataPort(config(scored(mocks.form.document)))
      const {result} = render(port)
      const strong = {matches: [{concept: 'k0', tier: 'strong'}]}
      await waitFor(() => expect(result.current.topics.matches).toMatchObject(strong))
      await act(async () => result.current.topics.mark('k0', 'K0', 'blocked', true))
      expect(result.current.topics.marks?.blocked).toEqual(new Set(['k0']))
      expect(result.current.topics.matches).toMatchObject({matches: []})
      const {at} = JSON.parse(JSON.stringify(port.recordWrites[0])).at(-1).patch.insert.items[0]
      const place = {doc: 'd1', field: 'topics'}
      expect(port.recordWrites).toEqual([markWrite('k0', {...place, kind: 'blocked', at})])

      await act(async () => result.current.topics.mark('k0', 'K0', 'blocked', false))
      expect(result.current.topics.matches).toMatchObject(strong)
      expect(port.recordWrites[1]).toEqual(markClear('k0', place))
      expect([port.chunkSearches, port.forwardSearches]).toEqual([[], []])
    })

    it('puts a mark back that couldn’t be saved, and says so', async () => {
      const fake = createFakeDataPort(config())
      const refused = () => Promise.reject(new Error('Failed to fetch'))
      const {result} = render({...fake, useWriteRecords: () => refused})
      await waitFor(() => expect(result.current.topics.marks).toEqual(NONE))
      await act(async () => result.current.topics.mark('k0', 'Themes', 'blocked', true))
      expect(result.current.topics.marks).toEqual(NONE)
      expect(await screen.findByText('Couldn’t block “Themes”')).toBeInTheDocument()
      expect(screen.getByText('Failed to fetch.')).toBeInTheDocument()
    })

    it('saves them one at a time, in the order they were set', async () => {
      const fake = createFakeDataPort(config())
      const write = fake.useWriteRecords()
      const waiting: (() => void)[] = []
      const slow: typeof write = async (mutations) => {
        await new Promise<void>((resolve) => waiting.push(resolve))
        await write(mutations)
      }
      const {result} = render({...fake, useWriteRecords: () => slow})
      await waitFor(() => expect(result.current.topics.marks).toEqual(NONE))
      await act(async () => {
        result.current.topics.mark('k0', 'K0', 'blocked', true)
        result.current.topics.mark('k0', 'K0', 'blocked', false)
      })
      expect(result.current.topics.marks).toEqual(NONE)
      expect(waiting).toHaveLength(1)
      await act(async () => waiting[0]())
      expect(waiting).toHaveLength(2)
      await act(async () => waiting[1]())
      expect(fake.recordWrites[1]).toEqual(markClear('k0', {doc: 'd1', field: 'topics'}))
    })

    // D13: each describes the field as it stands.
    it('clears a pin when its tag is taken out, and a block when its concept is applied', async () => {
      mocks.form.document = formDocument({topics: [{_ref: 'k2'}]})
      const records = marked({k1: 'blocked', k2: 'pinned'})
      const port = createFakeDataPort(config({records}))
      const {result} = render(port)
      await waitFor(() => expect(result.current.topics.marks?.pinned.size).toBe(1))
      expect(port.recordWrites).toEqual([])
      await act(async () => mocks.form.edit({topics: [{_ref: 'k1'}]}))
      expect(result.current.topics.marks).toEqual(NONE)
      const place = {doc: 'd1', field: 'topics'}
      await waitFor(() =>
        expect(port.recordWrites).toEqual([markClear('k2', place), markClear('k1', place)]),
      )
    })

    // An old version in the form isn't the field as it stands.
    it.each([
      ['a form that can’t be edited', undefined, {readOnly: true}],
      ['a release’s view', 'rSpring', {}],
    ] as const)('clears nothing from %s', async (_, perspective, options) => {
      const port = createFakeDataPort(config({records: marked({k2: 'pinned'})}))
      const {result} = render(port, perspective, options)
      await waitFor(() => expect(result.current.topics.marks?.pinned.size).toBe(1))
      expect(port.recordWrites).toEqual([])
    })

    // #306: a search each.
    it('costs and searches less for what’s pinned or blocked, unless another field needs it', async () => {
      // `g1` is all the branch has; both fields could take it.
      mocks.form.document = formDocument({topics: [{_ref: 'k0'}]})
      const few = CONCEPTS.slice(0, 6)
      const port = createFakeDataPort(config({schemeConcepts: few}))
      const {result} = render(port)
      const cost = () => {
        const {action} = result.current.topics
        return action && 'searches' in action ? action.searches : null
      }
      // The text, then the six.
      await waitFor(() => expect(cost()).toBe(7))
      await act(async () => {
        result.current.topics.mark('k0', 'K0', 'pinned', true)
        result.current.topics.mark('k1', 'K1', 'blocked', true)
      })
      expect(cost()).toBe(5)
      await act(async () => result.current.topics.mark('g1', 'G1', 'blocked', true))
      expect(cost()).toBe(5)

      await act(() => result.current.topics.run())
      const searched = port.forwardSearches.map((search) => search.concept)
      expect(searched).toContain('g1')
      expect(searched).not.toContain('k0')
      expect(searched).not.toContain('k1')
      expect(searched.length).toBeLessThanOrEqual(4)
    })

    it('keeps the chip of a match pinned since, until the next search', async () => {
      mocks.form.document = formDocument({topics: [{_ref: 'k0'}], _updatedAt: agoISO(10)})
      const {result} = render(createFakeDataPort(config()))
      await waitFor(() => expect(result.current.topics.canRun).toBe(true))
      await waitFor(() => expect(result.current.topics.marks).toEqual(NONE))
      await act(() => result.current.topics.run())
      expect(result.current.topics.matches).toMatchObject({concepts: ['k0']})
      await act(async () => result.current.topics.mark('k0', 'K0', 'pinned', true))
      expect(result.current.topics.matches).toMatchObject({concepts: ['k0']})
      // The next search is one it was pinned before.
      act(() => mocks.form.edit({body: 'Edited.', _updatedAt: agoISO(0)}))
      vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 61_000)
      await waitFor(() => expect(result.current.topics.canRun).toBe(true), {timeout: 3000})
      await act(() => result.current.topics.run())
      expect(result.current.topics.matches).toMatchObject({stage: 'refined', matches: []})
      vi.restoreAllMocks()
    })

    it('gives a pinned tag’s place among the matches found to the next in line', async () => {
      mocks.form.document = formDocument({topics: [{_ref: 'k0'}], _updatedAt: agoISO(10)})
      const records = marked({k0: 'pinned'})
      const {result} = render(createFakeDataPort(config({records})))
      await waitFor(() => expect(result.current.topics.marks?.pinned.size).toBe(1))
      await waitFor(() => expect(result.current.topics.canRun).toBe(true))
      await act(() => result.current.topics.run())
      expect(result.current.topics.matches).toEqual({stage: 'found', concepts: ['g1']})
    })

    it('sets none in a release’s view, whose field has terms of its own', async () => {
      const port = createFakeDataPort(config())
      const {result} = render(port, 'rSpring')
      await waitFor(() => expect(result.current.topics.marks).toEqual(NONE))
      expect(result.current.topics.canMark).toBe(false)
      await act(async () => result.current.topics.mark('k0', 'K0', 'blocked', true))
      expect(port.recordWrites).toEqual([])
    })
  })
})
