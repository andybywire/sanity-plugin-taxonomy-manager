import {fireEvent, render, screen, waitFor, within} from '@testing-library/react'
import {describe, expect, it, vi} from 'vitest'

import type {AutoTagConfig} from '../../core/autoTag/config'
import {withFilterOptions} from '../../core/autoTag/fieldOptions'
import {conceptFingerprint} from '../../core/autoTag/fingerprint'
import {
  emptyConceptRecord,
  emptySchemeRecord,
  fieldKey,
  withScores,
} from '../../core/autoTag/records'
import type {RunConcept, RunDocument} from '../../core/autoTag/run'
import {DEFAULT_SELECTION_RULES} from '../../core/autoTag/selection'
import type {TaxonomyDataPort} from '../../core/ports'
import {TaxonomyPortProvider} from '../../seams/TaxonomyPortContext'
import {axeViolations} from '../../test/axe'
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

/** A projection that names every type, so a row says something only when something's wrong. */
const PROJECTION =
  '{ _type == "article" => { title }, _type == "post" => { title }, _type == "page" => { title } }'

const config = (over: FakeDataPortConfig = {}): FakeDataPortConfig => ({
  embeddingsSettings: {enabled: true, projection: PROJECTION, status: 'ready'},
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
const tag = () => within(screen.getByTestId('tag'))
/** A row's status icon: a button named for the row and what it says (#295). */
const status = (name: string) => screen.getByRole('button', {name})

describe('3. Tag', () => {
  it('lists each type with its field, its max, and its document count', async () => {
    renderPanel(createFakeDataPort(config()))
    expect(await screen.findByText('3. Tag')).toBeInTheDocument()
    expect(tag().getByText('Document types')).toBeInTheDocument()
    expect(tag().getByText('Article')).toBeInTheDocument()
    // Article's field, and Post's first: both Themes, with no limit of their own, under the
    // panel's max (D46's 4).
    expect(tag().getAllByText('Field: Themes · max 4 tags')).toHaveLength(2)
    expect(tag().getByText('73 documents')).toBeInTheDocument()
    expect(tag().getByText('1 document')).toBeInTheDocument()
    // A type with several fields says how many, and lists each beneath it.
    expect(tag().getByText('3 Fields')).toBeInTheDocument()
    expect(tag().getByText('Field: Subject · 1 tag')).toBeInTheDocument()
  })

  it('selects every field a type can tag, and shows mixed when only some are', async () => {
    renderPanel(createFakeDataPort(config()))
    await screen.findByText('3. Tag')
    // Before any run, every field that can be tagged is selected.
    await waitFor(() => expect(checkbox('Post').checked).toBe(true))
    fireEvent.click(checkbox('Post: Subject'))
    expect(checkbox('Post').checked).toBe(false)
    expect(checkbox('Post').indeterminate).toBe(true)
    fireEvent.click(checkbox('Post'))
    expect(checkbox('Post: Subject').checked).toBe(true)
    expect(checkbox('Post: Themes').checked).toBe(true)
  })

  it("can't select a field with AutoTag off, and its status icon says why", async () => {
    renderPanel(createFakeDataPort(config()))
    await screen.findByText('3. Tag')
    expect(checkbox('Page').disabled).toBe(true)
    expect(checkbox('Post: Topics').disabled).toBe(true)
    expect(status('Page: can’t be tagged')).toHaveAccessibleDescription(
      /^AutoTag disabled: AutoTag is off for this field/,
    )
    expect(status('Post Topics: can’t be tagged')).toHaveAccessibleDescription(/^AutoTag disabled:/)
    // A row with nothing to say has no icon (D78): its summary is beneath its bar.
    expect(screen.queryByRole('button', {name: /^Post Subject:/})).toBeNull()
    expect(screen.queryByRole('button', {name: /^Article:/})).toBeNull()
  })

  // #290: with a projection, a type it leaves out isn't embedded at all.
  it('says a type the projection leaves out can’t be tagged', async () => {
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
    await screen.findByText('3. Tag')
    await waitFor(() =>
      expect(status('Article: can’t be tagged')).toHaveAccessibleDescription(
        /^Not embedded: “Article” isn’t in the embeddings projection/,
      ),
    )
  })

  it('says so when no field bound to the scheme can be tagged', async () => {
    renderPanel(createFakeDataPort(config()), {page: SCHEMA.page})
    expect(
      await screen.findByText(/No field bound to this scheme has AutoTag on/),
    ).toBeInTheDocument()
  })

  // D46, D71: in place of the "Changes since last matching run" box.
  it('warns, per type, of documents added since the last refresh', async () => {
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
    await screen.findByText('3. Tag')
    await waitFor(() =>
      expect(status('Article: warning')).toHaveAccessibleDescription(
        'Changed since the last refresh: 2 added since their matches were found. They can’t be tagged until the matches are refreshed.',
      ),
    )
    expect(screen.queryByText('Changes since last matching run')).toBeNull()
  })

  it('warns of every type embedded whole when there’s no projection', async () => {
    renderPanel(
      createFakeDataPort(
        config({embeddingsSettings: {enabled: true, projection: null, status: 'ready'}}),
      ),
    )
    await screen.findByText('3. Tag')
    await waitFor(() =>
      expect(status('Article: warning')).toHaveAccessibleDescription(
        'Document embedded whole: With no embeddings projection, “Article” is embedded whole. Expect weaker matches.',
      ),
    )
  })

  it('has nothing axe finds wrong', async () => {
    renderPanel(createFakeDataPort(config()))
    await waitFor(() => expect(checkbox('Post').checked).toBe(true))
    expect(await axeViolations(screen.getByTestId('tag'))).toEqual([])
  })
})

/** Article alone, past its first run, with every document scored: a bar to draw. */
describe('3. Tag: a field’s bar', () => {
  const ARTICLE = {article: SCHEMA.article}
  const concept = (id: string): RunConcept => ({
    id,
    prefLabel: id.toUpperCase(),
    definition: `${id} defined.`,
    example: `${id}, for example.`,
    top: false,
    hasNarrower: false,
    broader: [],
  })
  const doc = (id: string): RunDocument => ({
    id,
    type: 'article',
    fingerprint: `fp-${id}`,
    chunks: [`${id} text.`],
    fields: [{field: 'themes', existing: [], limit: null}],
  })
  const CONCEPTS = ['a', 'b', 'c', 'e', 'f'].map(concept)
  const DOCS = ['d1', 'd2', 'd3', 'd4'].map(doc)
  const raw = (c: number, d: number) => 5.4 + ((c * 7 + d * 3) % 11) * 0.3
  const scored = config({
    embeddingsSettings: {
      enabled: true,
      projection: '{ _type == "article" => { body } }',
      status: 'ready',
    },
    coverage: {article: 'projected', skosConcept: 'projected'},
    schemeConcepts: CONCEPTS,
    runDocuments: DOCS,
    documentCounts: {article: DOCS.length},
    gettingStartedDismissed: true,
    records: {
      concepts: CONCEPTS.map((c, ci) =>
        withScores(emptyConceptRecord(c.id), {
          scheme: 'scheme',
          queryFingerprint: conceptFingerprint(c),
          self: 9,
          scoredAt: 't0',
          scores: DOCS.map((d, di) => ({
            doc: d.id,
            raw: raw(ci, di),
            docFingerprint: d.fingerprint,
            kept: true,
          })),
        }),
      ),
      schemes: [{...CALIBRATED, calibration: {...CALIBRATED.calibration, mins: [0.3, 0.45]}}],
    },
  })
  const bar = () => within(screen.getByTestId('bar-article-themes'))

  it('draws a chosen field’s bar, removed left of 0, with every whole-number tick to its max', async () => {
    renderPanel(createFakeDataPort(scored), ARTICLE)
    await screen.findByTestId('bar-article-themes')
    // One tag left of 0, then 0 to the field's max, D46's 4.
    expect(
      within(screen.getByTestId('ticks-article-themes'))
        .getAllByText(/^-?\d+$/)
        .map((tick) => tick.textContent),
    ).toEqual(['-1', '0', '1', '2', '3', '4'])
    // Ten tags to a full row (D79): a max of 4 ends halfway, one tag left of 0 and four past it.
    const ticks = Array.from(screen.getByTestId('ticks-article-themes').children) as HTMLElement[]
    expect(ticks.map((tick) => tick.style.left)).toEqual(['0%', '10%', '20%', '30%', '40%', '50%'])
    expect(bar().getByText(/^\d\.\d average · \d+ new · \d+ removed$/)).toBeInTheDocument()
    expect(bar().getByText(/^\d of 4 documents change · \d with no tags$/)).toBeInTheDocument()
  })

  it('gives the bar’s numbers in a table, for screen readers', async () => {
    renderPanel(createFakeDataPort(scored), ARTICLE)
    const table = await screen.findByRole('table', {name: 'Article, Themes: tags per document'})
    const heads = within(table)
      .getAllByRole('rowheader')
      .map((cell) => cell.textContent)
    expect(heads).toEqual(['Removed', 'Kept', 'New strong', 'New good', 'New next best'])
  })

  it('draws no bar for a field that isn’t chosen', async () => {
    renderPanel(createFakeDataPort(scored), ARTICLE)
    await screen.findByTestId('bar-article-themes')
    fireEvent.click(checkbox('Article'))
    expect(screen.queryByTestId('bar-article-themes')).toBeNull()
  })

  it('has nothing axe finds wrong, bars and all', async () => {
    renderPanel(createFakeDataPort(scored), ARTICLE)
    await screen.findByTestId('bar-article-themes')
    expect(await axeViolations(screen.getByTestId('tag'))).toEqual([])
  })
})
