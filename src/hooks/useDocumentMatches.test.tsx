import {act, renderHook, waitFor} from '@testing-library/react'
import {useSyncExternalStore, type ReactNode} from 'react'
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

/** Two of the document's fields, as two inputs in its form would have them. */
function render(port: TaxonomyDataPort, perspective?: string) {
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
                <DocumentWatch scheme="scheme" schemeId="sch1" perspective={perspective} />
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
      expect(result.current.topics.readError).toBeNull()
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
    expect(result.current.genre.matches).toEqual({stage: 'refined', matches: []})
    expect(result.current.genre.action).toEqual({action: 'none'})
    expect(result.current.genre.scores?.get('g1')).toBeCloseTo(0.1, 10)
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
})
