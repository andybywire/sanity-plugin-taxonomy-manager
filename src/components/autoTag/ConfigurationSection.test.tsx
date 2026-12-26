import {render, screen, waitFor, within} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'

import type {AutoTagConfig} from '../../core/autoTag/config'
import {withFilterOptions} from '../../core/autoTag/fieldOptions'
import {emptySchemeRecord} from '../../core/autoTag/records'
import type {RunConcept, RunDocument} from '../../core/autoTag/run'
import {DEFAULT_SELECTION_RULES} from '../../core/autoTag/selection'
import {AUTO_TAG_NARROW_HEADER_WIDTH, AUTO_TAG_NARROW_WIDTH} from '../../core/paneLayout'
import type {TaxonomyDataPort} from '../../core/ports'
import {TaxonomyPortProvider} from '../../seams/TaxonomyPortContext'
import {axeViolations} from '../../test/axe'
import {createFakeDataPort, type FakeDataPortConfig} from '../../test/FakeDataPort'
import {installPaneObserver, reportPaneWidth, restorePaneObserver} from '../../test/paneWidth'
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

const filter = withFilterOptions((props: unknown) => props, {
  schemeId: 'sch1',
  branchId: null,
  autoTag: {contentFields: ['body']},
})
/** Article, with one field AutoTag can tag. */
const SCHEMA = {
  article: {
    name: 'article',
    title: 'Article',
    jsonType: 'object',
    type: {name: 'document'},
    fields: [
      {
        name: 'themes',
        type: {name: 'array', title: 'Themes', jsonType: 'array', of: [{options: {filter}}]},
      },
    ],
  },
}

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

const AUTO_TAG: AutoTagConfig = {enabled: true, rules: DEFAULT_SELECTION_RULES, searchCap: 100}

/** A scheme past its first run. */
const calibrated = {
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
  embeddingsSettings: {
    enabled: true,
    projection: '{ _type == "article" => { body } }',
    status: 'ready',
  },
  coverage: {article: 'projected', skosConcept: 'projected'},
  schemeConcepts: [concept('a'), concept('b'), concept('c')],
  runDocuments: [doc('d1'), doc('d2')],
  documentCounts: {article: 2},
  forwardScores: {
    a: {self: 9, scores: {d1: 8, d2: 6}},
    b: {self: 9, scores: {d1: 6, d2: 8}},
    c: {self: 9, scores: {d1: 5.5, d2: 5.5}},
  },
  records: {schemes: [calibrated]},
  ...over,
})

const studio = (port: TaxonomyDataPort, schemeId = 'sch1') => (
  <UiProviders>
    <TaxonomyPortProvider port={port}>
      <SchemeRunProvider autoTag={AUTO_TAG}>
        <AutoTagPanel scheme="scheme" schemeId={schemeId} perspective={undefined} debounceMs={0} />
      </SchemeRunProvider>
    </TaxonomyPortProvider>
  </UiProviders>
)
function renderPanel(port: TaxonomyDataPort) {
  mocks.types = SCHEMA
  return render(studio(port))
}
const FIRST = {records: {schemes: [emptySchemeRecord('scheme')]}}
const panel = () => within(screen.getByTestId('configuration'))
const item = (key: string) => {
  const found = screen
    .getByTestId('configuration')
    .querySelector<HTMLElement>(`[data-setup="${key}"]`)
  if (!found) throw new Error(`no ${key}`)
  return found
}
const icon = (key: string) => within(item(key)).getByRole('img').getAttribute('aria-label')

afterEach(() => vi.restoreAllMocks())

// #308, D97: AutoTag's setup, in Getting Started's place.
describe('Configuration', () => {
  it('lists what’s required and recommended, each with its state', async () => {
    const some = [concept('a'), {...concept('b'), definition: null}, concept('c')]
    renderPanel(
      createFakeDataPort(
        config({
          ...FIRST,
          schemeConcepts: some.map((c) => ({...c, example: null})),
          coverage: {article: 'unprojected', skosConcept: 'projected'},
        }),
      ),
    )
    await screen.findByText('Required configuration')
    await waitFor(() => expect(icon('coverage')).toBe('Missing'))
    expect(icon('embeddings')).toBe('Done')
    expect(icon('fields')).toBe('Done')
    expect(icon('definitions')).toBe('Partly done')
    expect(icon('examples')).toBe('To do')
    expect(icon('projection')).toBe('Partly done')
    expect(
      within(item('coverage')).getByRole('button', {name: 'tagged types and concepts'}),
    ).toHaveAccessibleDescription(/leaves out Article/)
  })

  it('explains an item on its own words, and links to Sanity’s docs in a new tab', async () => {
    renderPanel(createFakeDataPort(config(FIRST)))
    await screen.findByText('Required configuration')
    expect(panel().getByRole('button', {name: 'concept definitions'})).toHaveAccessibleDescription(
      /^All 3 concepts have a definition\./,
    )
    const link = panel().getByRole('link', {name: 'dataset embeddings'})
    expect(link).toHaveAttribute(
      'href',
      'https://www.sanity.io/docs/content-lake/dataset-embeddings',
    )
    expect(link).toHaveAttribute('target', '_blank')
  })

  it('says so at the end of an item it couldn’t read (D2)', async () => {
    renderPanel(createFakeDataPort(config({...FIRST, embeddingsSettings: null})))
    await screen.findByText('Required configuration')
    expect(icon('embeddings')).toBe('Unknown')
    expect(
      within(item('embeddings')).getByRole('button', {name: 'couldn’t be read'}),
    ).toHaveAccessibleDescription(/Your role may not be allowed to read them/)
    expect(within(item('fields')).queryByRole('button', {name: 'couldn’t be read'})).toBeNull()
  })

  it('shows its icons in the header only while closed, said in words', async () => {
    renderPanel(createFakeDataPort(config()))
    const header = await screen.findByTestId('configuration')
    expect(within(header).getByRole('img', {name: '6 of 6 done'})).toBeInTheDocument()
    await userEvent.click(panel().getByRole('button', {name: 'Configuration'}))
    expect(within(header).queryByRole('img', {name: '6 of 6 done'})).toBeNull()
  })

  it('copies a prompt for the scheme as it stands, and says so', async () => {
    const user = userEvent.setup()
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    renderPanel(createFakeDataPort(config(FIRST)))
    await screen.findByText('Required configuration')
    await user.click(panel().getByRole('button', {name: 'Copy AutoTag configuration prompt'}))
    expect(write).toHaveBeenCalledOnce()
    expect(write.mock.calls[0][0]).toContain('(schemeId "sch1")')
    expect(await screen.findByText('Configuration prompt copied')).toBeInTheDocument()
  })

  it('says when the browser refuses the clipboard', async () => {
    const user = userEvent.setup()
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'))
    renderPanel(createFakeDataPort(config(FIRST)))
    await screen.findByText('Required configuration')
    await user.click(panel().getByRole('button', {name: 'Copy AutoTag configuration prompt'}))
    expect(await screen.findByText('Couldn’t copy the prompt')).toBeInTheDocument()
  })

  it('has nothing axe finds wrong, open or closed', async () => {
    renderPanel(createFakeDataPort(config(FIRST)))
    await screen.findByText('Required configuration')
    expect(await axeViolations(screen.getByTestId('configuration'))).toEqual([])
    await userEvent.click(panel().getByRole('button', {name: 'Configuration'}))
    expect(await axeViolations(screen.getByTestId('configuration'))).toEqual([])
  })
})

// D105: six icons run over the title at 320px.
describe('Configuration’s closed header, in a narrow pane', () => {
  beforeEach(installPaneObserver)
  afterEach(restorePaneObserver)

  const icons = async (width: number, over: FakeDataPortConfig = {}, name = '6 of 6 done') => {
    renderPanel(createFakeDataPort(config(over)))
    const summary = await screen.findByRole('img', {name})
    reportPaneWidth(width)
    return summary.querySelectorAll('svg')
  }

  it('shows one icon for them all, said in the same words', async () => {
    expect(await icons(AUTO_TAG_NARROW_HEADER_WIDTH - 1)).toHaveLength(1)
    expect(screen.getByRole('img', {name: '6 of 6 done'})).toBeInTheDocument()
    expect(await axeViolations(screen.getByTestId('configuration'))).toEqual([])
  })

  /** The one icon's state, with the panel closed by hand where its load opened it. */
  const overall = async (over: FakeDataPortConfig) => {
    const {unmount} = renderPanel(createFakeDataPort(config(over)))
    const header = await screen.findByRole('button', {name: 'Configuration'})
    reportPaneWidth(AUTO_TAG_NARROW_HEADER_WIDTH - 1)
    if (header.getAttribute('aria-expanded') === 'true') await userEvent.click(header)
    const summary = await screen.findByRole('img', {name: /of 6 done/})
    const states = [...summary.querySelectorAll('[aria-label]')].map((e) => e.ariaLabel)
    unmount()
    return states
  }

  it('says the worst of them: missing, then partly done, and done only when all are', async () => {
    const undefinedConcepts = [{...concept('a'), definition: null}]
    const off = {embeddingsSettings: {enabled: false, projection: null, status: 'ready' as const}}
    expect(await overall({})).toEqual(['Done'])
    expect(await overall({schemeConcepts: undefinedConcepts})).toEqual(['Partly done'])
    expect(await overall({embeddingsSettings: null})).toEqual(['Partly done'])
    expect(await overall(off)).toEqual(['Missing'])
  })

  // Andy's review: they fit long after the rest of the panel has turned narrow.
  it('keeps an icon for each until then, though the panel is narrow already', async () => {
    expect(AUTO_TAG_NARROW_HEADER_WIDTH).toBeLessThan(AUTO_TAG_NARROW_WIDTH)
    expect(await icons(AUTO_TAG_NARROW_HEADER_WIDTH)).toHaveLength(6)
  })
})
