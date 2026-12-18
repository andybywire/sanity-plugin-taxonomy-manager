import {fireEvent, render, screen, waitFor} from '@testing-library/react'
import {describe, expect, it, vi} from 'vitest'

import type {AutoTagConfig} from '../../core/autoTag/config'
import {withFilterOptions} from '../../core/autoTag/fieldOptions'
import {emptySchemeRecord, fieldKey} from '../../core/autoTag/records'
import type {RunDocument} from '../../core/autoTag/run'
import {DEFAULT_SELECTION_RULES} from '../../core/autoTag/selection'
import type {TaxonomyDataPort} from '../../core/ports'
import {TaxonomyPortProvider} from '../../seams/TaxonomyPortContext'
import {createFakeDataPort, type FakeDataPortConfig} from '../../test/FakeDataPort'
import {UiProviders} from '../../test/renderWithUi'
import {SchemeRunProvider} from '../SchemeRunProvider'

/** Studio's compiled schema, set per test. */
const mocks = vi.hoisted(() => ({types: {} as Record<string, unknown>}))
vi.mock('sanity', () => ({
  useSchema: () => ({
    getTypeNames: () => Object.keys(mocks.types),
    get: (name: string) => mocks.types[name],
  }),
}))

import {AutoTagPanel} from './AutoTagPanel'

const filter = (autoTag: boolean) =>
  withFilterOptions((props: unknown) => props, {
    schemeId: 'sch1',
    branchId: null,
    autoTag: autoTag ? {contentFields: ['body']} : null,
  })
const arrayField = (name: string, title: string, autoTag = true) => ({
  name,
  type: {name: 'array', title, jsonType: 'array', of: [{options: {filter: filter(autoTag)}}]},
})
const referenceField = (name: string, title: string) => ({
  name,
  type: {name: 'reference', title, jsonType: 'object', options: {filter: filter(true)}},
})
const documentType = (name: string, title: string, fields: unknown[]) => ({
  name,
  title,
  jsonType: 'object',
  type: {name: 'document'},
  fields,
})

/** Article with one field; Post with three, one off; Page with AutoTag off. */
const SCHEMA = {
  article: documentType('article', 'Article', [arrayField('themes', 'Themes')]),
  post: documentType('post', 'Post', [
    arrayField('themes', 'Themes'),
    arrayField('topics', 'Topics', false),
    referenceField('subject', 'Subject'),
  ]),
  page: documentType('page', 'Page', [arrayField('subjects', 'Subjects', false)]),
}

const AUTO_TAG: AutoTagConfig = {enabled: true, rules: DEFAULT_SELECTION_RULES, searchCap: 100}

/** A scheme past its first run, as the field rows show only after one (#285). */
const CALIBRATED = {
  ...emptySchemeRecord('scheme'),
  calibration: {
    floor: 5,
    mins: [0.45, 0.54],
    shares: [0.2, 0.08],
    pairs: 6,
    documents: 2,
    concepts: 3,
    thin: true,
    at: 't0',
  },
}

const config = (over: FakeDataPortConfig = {}): FakeDataPortConfig => ({
  embeddingsSettings: {enabled: true, projection: null, status: 'ready'},
  coverage: {article: 'projected', post: 'projected', page: 'projected', skosConcept: 'projected'},
  schemeConcepts: [],
  runDocuments: [],
  documentCounts: {article: 73, post: 22, page: 1},
  records: {schemes: [CALIBRATED]},
  ...over,
})

function renderPanel(port: TaxonomyDataPort, types: Record<string, unknown> = SCHEMA) {
  mocks.types = types
  return render(
    <UiProviders>
      <TaxonomyPortProvider port={port}>
        <SchemeRunProvider autoTag={AUTO_TAG}>
          <AutoTagPanel scheme="scheme" schemeId="sch1" perspective={undefined} debounceMs={0} />
        </SchemeRunProvider>
      </TaxonomyPortProvider>
    </UiProviders>,
  )
}

const checkbox = (name: string) => screen.getByRole('checkbox', {name}) as HTMLInputElement

describe('Select Documents', () => {
  it('lists each type with its field, the limit, and its document count', async () => {
    renderPanel(createFakeDataPort(config()))
    expect(await screen.findByText('1. Select Documents')).toBeInTheDocument()
    expect(screen.getByText('Article')).toBeInTheDocument()
    // Article's field, and Post's first: both Themes, with no limit of their own.
    // #268, D46: a field with no limit of its own takes the default max.
    expect(screen.getAllByText('Field: Themes · up to 4 tags (default)')).toHaveLength(2)
    expect(screen.getByText('73 documents')).toBeInTheDocument()
    expect(screen.getByText('1 document')).toBeInTheDocument()
    // A type with several fields lists each beneath it.
    expect(screen.getByText('Field: Subject · 1 tag')).toBeInTheDocument()
  })

  it('selects every field a type can tag, and shows mixed when only some are', async () => {
    renderPanel(createFakeDataPort(config()))
    await screen.findByText('1. Select Documents')
    // Before any run, every field that can be tagged is selected.
    await waitFor(() => expect(checkbox('Post').checked).toBe(true))
    fireEvent.click(checkbox('Post: Subject'))
    expect(checkbox('Post').checked).toBe(false)
    expect(checkbox('Post').indeterminate).toBe(true)
    fireEvent.click(checkbox('Post'))
    expect(checkbox('Post: Subject').checked).toBe(true)
    expect(checkbox('Post: Themes').checked).toBe(true)
  })

  it("can't select a field with AutoTag off, and says why", async () => {
    renderPanel(createFakeDataPort(config()))
    await screen.findByText('1. Select Documents')
    expect(checkbox('Page').disabled).toBe(true)
    expect(checkbox('Post: Topics').disabled).toBe(true)
    expect(screen.getAllByText('AutoTag disabled')).toHaveLength(2)
  })

  // #290: with a projection, a type it leaves out isn't embedded at all.
  it('warns about a type the projection leaves out', async () => {
    renderPanel(
      createFakeDataPort(
        config({
          embeddingsSettings: {
            enabled: true,
            projection: '{ _type == "post" => { title } }',
            status: 'ready',
          },
          coverage: {
            article: 'unprojected',
            post: 'projected',
            page: 'unprojected',
            skosConcept: 'projected',
          },
        }),
      ),
    )
    expect(await screen.findByText('Not embedded')).toBeInTheDocument()
    expect(
      screen.getByText(
        /“Article” isn’t in the embeddings projection, so its documents aren’t embedded/,
      ),
    ).toBeInTheDocument()
  })

  it('says so when no field bound to the scheme can be tagged', async () => {
    renderPanel(createFakeDataPort(config()), {page: SCHEMA.page})
    expect(
      await screen.findByText(/No field bound to this scheme has AutoTag on/),
    ).toBeInTheDocument()
  })

  it('shows, per type, the documents added since the last matching run', async () => {
    const lastRun = {
      at: 't',
      spent: 1,
      fields: [{_key: fieldKey('article', 'themes'), documentType: 'article', field: 'themes'}],
    }
    const documents: RunDocument[] = ['a1', 'a2'].map((id) => ({
      id,
      type: 'article',
      fingerprint: `fp-${id}`,
      chunks: [],
      fields: [{field: 'themes', existing: [], limit: null}],
    }))
    renderPanel(
      createFakeDataPort(
        config({
          runDocuments: documents,
          records: {schemes: [{...CALIBRATED, lastRun}]},
        }),
      ),
    )
    expect(await screen.findByText('Changes since last matching run')).toBeInTheDocument()
    expect(screen.getByText('2 Article documents have been added')).toBeInTheDocument()
  })
})
