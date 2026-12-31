import {act, renderHook, waitFor} from '@testing-library/react'
import type {ReactNode} from 'react'
import {describe, expect, it, vi} from 'vitest'

import {draftedEntries} from '../core/autoTag/drafted'
import {SchemeRunProvider} from '../components/SchemeRunProvider'
import type {AutoTagConfig} from '../core/autoTag/config'
import {withFilterOptions} from '../core/autoTag/fieldOptions'
import {emptySchemeRecord, fieldKey} from '../core/autoTag/records'
import type {RunDocument} from '../core/autoTag/run'
import {DEFAULT_SELECTION_RULES} from '../core/autoTag/selection'
import type {ReadRunDocumentsParams, TaxonomyDataPort} from '../core/ports'
import {TaxonomyPortProvider} from '../seams/TaxonomyPortContext'
import {createFakeDataPort, type FakeDataPortConfig} from '../test/FakeDataPort'
import {UiProviders} from '../test/renderWithUi'

/** Studio's compiled schema: an article and a post with a field each, and a page with AutoTag off. */
const mocks = vi.hoisted(() => ({schema: null as unknown}))
vi.mock('sanity', () => ({useSchema: () => mocks.schema}))

import {useAutoTagPanel} from './useAutoTagPanel'

const filter = (autoTag: boolean) =>
  withFilterOptions((props: unknown) => props, {
    schemeId: 'sch1',
    branchId: null,
    autoTag: autoTag ? {contentFields: ['body']} : null,
  })
const documentType = (name: string, field: string, autoTag = true) => ({
  name,
  title: name[0].toUpperCase() + name.slice(1),
  jsonType: 'object',
  type: {name: 'document'},
  fields: [
    {
      name: field,
      type: {
        name: 'array',
        title: field,
        jsonType: 'array',
        of: [{options: {filter: filter(autoTag)}}],
      },
    },
  ],
})
const types: Record<string, unknown> = {
  article: documentType('article', 'themes'),
  post: documentType('post', 'topics'),
  page: documentType('page', 'subjects', false),
}
mocks.schema = {getTypeNames: () => Object.keys(types), get: (name: string) => types[name]}

const AUTO_TAG: AutoTagConfig = {enabled: true, rules: DEFAULT_SELECTION_RULES, searchCap: 100}

const config = (over: FakeDataPortConfig = {}): FakeDataPortConfig => ({
  embeddingsSettings: {enabled: true, projection: null, status: 'ready'},
  coverage: {article: 'projected', post: 'projected', page: 'projected', skosConcept: 'projected'},
  schemeConcepts: [],
  runDocuments: [] as RunDocument[],
  documentCounts: {article: 73, post: 22, page: 12},
  records: {schemes: [emptySchemeRecord('scheme')]},
  ...over,
})

/** A port that records every documents read, the first thing `prepare` does. */
function counting(fake: ReturnType<typeof createFakeDataPort>) {
  const prepared: ReadRunDocumentsParams[] = []
  const read = fake.useReadRunDocuments()
  const port: TaxonomyDataPort = {
    ...fake,
    useReadRunDocuments: () => (params) => {
      prepared.push(params)
      return read(params)
    },
  }
  return {port, prepared}
}

function render(port: TaxonomyDataPort, debounceMs = 0, initialSchemeId = 'sch1') {
  return renderHook(
    ({schemeId}: {schemeId: string}) =>
      useAutoTagPanel({scheme: 'scheme', schemeId, perspective: undefined, debounceMs}),
    {
      initialProps: {schemeId: initialSchemeId},
      wrapper: ({children}: {children: ReactNode}) => (
        <UiProviders>
          <TaxonomyPortProvider port={port}>
            <SchemeRunProvider autoTag={AUTO_TAG}>{children}</SchemeRunProvider>
          </TaxonomyPortProvider>
        </UiProviders>
      ),
    },
  )
}

const fieldsOf = (params: ReadRunDocumentsParams) =>
  params.specs.map((s) => `${s.documentType}.${s.field}`)

describe('useAutoTagPanel', () => {
  it('selects every field that can be tagged before any run, and prepares it', async () => {
    const {port, prepared} = counting(createFakeDataPort(config()))
    const {result} = render(port)
    await waitFor(() => expect(prepared).toHaveLength(1))
    expect(fieldsOf(prepared[0])).toEqual(['article.themes', 'post.topics'])
    expect(result.current.typeState('page')).toBe('none')
  })

  // #253, D41: a run covers every field it can tag; the selection only narrows staging.
  // Studio draws the view before the scheme document loads, so its schemeId is empty at first. The
  // types read then, none, were taken as the choice, and every row stayed unchecked.
  it('selects every field once the scheme document has loaded, when the panel opens first', async () => {
    const {result, rerender} = render(createFakeDataPort(config()), 0, '')
    await waitFor(() => expect(result.current.status).not.toBeNull())
    expect(result.current.selectedCount).toBe(0)
    rerender({schemeId: 'sch1'})
    await waitFor(() => expect(result.current.groups).toHaveLength(3))
    await waitFor(() => expect(result.current.selectedCount).toBe(2))
  })

  it('keeps every field unchecked once the user unchecks them', async () => {
    const {result, rerender} = render(createFakeDataPort(config()))
    await waitFor(() => expect(result.current.selectedCount).toBe(2))
    act(() => {
      result.current.toggleType('article')
      result.current.toggleType('post')
    })
    rerender({schemeId: 'sch1'})
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    expect(result.current.selectedCount).toBe(0)
  })

  it('prepares every field that can be tagged, whatever the last run covered', async () => {
    const lastRun = {
      at: 't',
      spent: 36,
      fields: [{_key: fieldKey('post', 'topics'), documentType: 'post', field: 'topics'}],
    }
    const {port, prepared} = counting(
      createFakeDataPort(config({records: {schemes: [{...emptySchemeRecord('scheme'), lastRun}]}})),
    )
    const {result} = render(port)
    await waitFor(() => expect(prepared).toHaveLength(1))
    expect(fieldsOf(prepared[0])).toEqual(['article.themes', 'post.topics'])
    expect(result.current.typeState('article')).toBe('all')
  })

  it("doesn't prepare again when the selection changes, even to nothing", async () => {
    const {port, prepared} = counting(createFakeDataPort(config()))
    const {result} = render(port, 20)
    await waitFor(() => expect(prepared).toHaveLength(1))
    act(() => result.current.toggleType('article'))
    expect(result.current.selectedCount).toBe(1)
    await new Promise((resolve) => setTimeout(resolve, 60))
    expect(prepared).toHaveLength(1)
    act(() => result.current.toggleType('post'))
    expect(result.current.selectedCount).toBe(0)
    await new Promise((resolve) => setTimeout(resolve, 60))
    expect(prepared).toHaveLength(1)
  })

  it('prepares again when Recalibrate changes, with every field', async () => {
    const {port, prepared} = counting(createFakeDataPort(config()))
    const {result} = render(port)
    await waitFor(() => expect(prepared).toHaveLength(1))
    act(() => result.current.toggleType('post'))
    act(() => result.current.setRecalibrate(true))
    await waitFor(() => expect(prepared).toHaveLength(2))
    expect(fieldsOf(prepared[1])).toEqual(['article.themes', 'post.topics'])
  })

  // #291: a plan reads its documents through the projection, so a changed one plans again.
  it('prepares again, through the new projection, when a re-read finds it changed', async () => {
    const fixtures = config({
      embeddingsSettings: {enabled: true, projection: '{ title }', status: 'ready'},
      coverage: {article: 'unprojected', post: 'projected', skosConcept: 'projected'},
    })
    const fake = createFakeDataPort(fixtures)
    const {port, prepared} = counting(fake)
    render(port)
    await waitFor(() => expect(prepared).toHaveLength(1))
    expect(prepared[0].projection).toBe('{ title }')

    fixtures.embeddingsSettings = {enabled: true, projection: '{ title, body }', status: 'ready'}
    fixtures.coverage = {article: 'projected', post: 'projected', skosConcept: 'projected'}
    act(() => {
      window.dispatchEvent(new Event('focus'))
    })
    await waitFor(() => expect(prepared).toHaveLength(2))
    expect(prepared[1].projection).toBe('{ title, body }')
  })

  // D124: it went on showing, refreshing and staging the view it was opened in.
  it('prepares again when the perspective changes', async () => {
    const {port, prepared} = counting(createFakeDataPort(config()))
    const {rerender} = renderHook(
      ({perspective}: {perspective: string | undefined}) =>
        useAutoTagPanel({scheme: 'scheme', schemeId: 'sch1', perspective, debounceMs: 0}),
      {
        initialProps: {perspective: undefined as string | undefined},
        wrapper: ({children}: {children: ReactNode}) => (
          <UiProviders>
            <TaxonomyPortProvider port={port}>
              <SchemeRunProvider autoTag={AUTO_TAG}>{children}</SchemeRunProvider>
            </TaxonomyPortProvider>
          </UiProviders>
        ),
      },
    )
    await waitFor(() => expect(prepared).toHaveLength(1))
    rerender({perspective: 'published'})
    await waitFor(() => expect(prepared).toHaveLength(2))
    expect(prepared.map((read) => read.perspective)).toEqual([undefined, 'published'])
  })

  // D125: putting the tags back held the turn, the plan was turned away, and none was made again.
  it('still plans when it opens on a draft whose tags it has to put back', async () => {
    const documents = draftedEntries([
      {
        document: 'a1',
        hadDraft: false,
        rev: 'r',
        publishedRev: 'p1',
        before: {themes: null},
        after: {themes: ['c1']},
      },
    ])
    const fake = createFakeDataPort(
      config({
        records: {schemes: [{...emptySchemeRecord('scheme'), drafted: {at: 't', documents}}]},
        taggedVersions: [{_id: 'a1', _rev: 'p1', _type: 'article'}],
      }),
    )
    const {port, prepared} = counting(fake)
    const stage = fake.useStageToDrafts()
    const slowly: typeof stage = async (params) => {
      await new Promise((resolve) => setTimeout(resolve, 60))
      return stage(params)
    }
    render({...port, useStageToDrafts: () => slowly}, 20)
    await waitFor(() => expect(fake.draftStagings).toHaveLength(1))
    await waitFor(() => expect(prepared).toHaveLength(1))
  })

  it("doesn't prepare again when a re-read finds the settings unchanged", async () => {
    const fake = createFakeDataPort(
      config({
        embeddingsSettings: {enabled: true, projection: '{ title }', status: 'ready'},
        coverage: {article: 'unprojected', post: 'projected', skosConcept: 'projected'},
      }),
    )
    const {port, prepared} = counting(fake)
    render(port)
    await waitFor(() => expect(prepared).toHaveLength(1))
    const reads = fake.settingsReads

    act(() => {
      window.dispatchEvent(new Event('focus'))
    })
    await waitFor(() => expect(fake.settingsReads).toBeGreaterThan(reads))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(prepared).toHaveLength(1)
  })

  it('offers no reset to the most recent run, since every run covers every field', async () => {
    const {port, prepared} = counting(createFakeDataPort(config()))
    const {result} = render(port)
    await waitFor(() => expect(prepared).toHaveLength(1))
    expect(result.current).not.toHaveProperty('reset')
    expect(result.current).not.toHaveProperty('canReset')
  })
})
