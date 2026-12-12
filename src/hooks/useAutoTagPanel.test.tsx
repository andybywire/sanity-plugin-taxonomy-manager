import {act, renderHook, waitFor} from '@testing-library/react'
import type {ReactNode} from 'react'
import {describe, expect, it, vi} from 'vitest'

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

function render(port: TaxonomyDataPort, debounceMs = 0) {
  return renderHook(
    () => useAutoTagPanel({scheme: 'scheme', schemeId: 'sch1', perspective: undefined, debounceMs}),
    {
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

  it("selects the last run's fields when there is one", async () => {
    const lastRun = {
      at: 't',
      spent: 36,
      fields: [{_key: fieldKey('post', 'topics'), documentType: 'post', field: 'topics'}],
    }
    const {port, prepared} = counting(
      createFakeDataPort(config({records: {schemes: [{...emptySchemeRecord('scheme'), lastRun}]}})),
    )
    render(port)
    await waitFor(() => expect(prepared).toHaveLength(1))
    expect(fieldsOf(prepared[0])).toEqual(['post.topics'])
  })

  it('prepares again after a change, once, for the newest selection', async () => {
    const {port, prepared} = counting(createFakeDataPort(config()))
    const {result} = render(port, 20)
    await waitFor(() => expect(prepared).toHaveLength(1))
    act(() => {
      result.current.toggleType('article')
      result.current.toggleType('article')
      result.current.toggleType('post')
    })
    await waitFor(() => expect(prepared).toHaveLength(2))
    expect(fieldsOf(prepared[1])).toEqual(['article.themes'])
    await new Promise((resolve) => setTimeout(resolve, 60))
    expect(prepared).toHaveLength(2)
  })

  it('prepares nothing with nothing selected', async () => {
    const {port, prepared} = counting(createFakeDataPort(config()))
    const {result} = render(port)
    await waitFor(() => expect(prepared).toHaveLength(1))
    act(() => {
      result.current.toggleType('article')
      result.current.toggleType('post')
    })
    await new Promise((resolve) => setTimeout(resolve, 30))
    expect(prepared).toHaveLength(1)
    expect(result.current.selectedCount).toBe(0)
  })

  it('offers a reset once the selection differs from the last run, and restores it', async () => {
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
    expect(result.current.canReset).toBe(false)

    act(() => result.current.toggleType('article'))
    expect(result.current.canReset).toBe(true)
    act(() => result.current.reset())
    expect(result.current.canReset).toBe(false)
    expect(result.current.typeState('article')).toBe('none')
    expect(result.current.typeState('post')).toBe('all')
  })
})
