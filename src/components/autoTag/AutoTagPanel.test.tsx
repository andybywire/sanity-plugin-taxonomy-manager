import {fireEvent, render, screen, waitFor, within} from '@testing-library/react'
import {describe, expect, it, vi} from 'vitest'

import type {AutoTagConfig} from '../../core/autoTag/config'
import {withFilterOptions} from '../../core/autoTag/fieldOptions'
import {emptySchemeRecord} from '../../core/autoTag/records'
import type {RunConcept, RunDocument} from '../../core/autoTag/run'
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
  gettingStartedDismissed: true,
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
/** A panel's header button. By test id: a query by role over the whole panel is slow. */
const header = (name: string) =>
  screen.queryByTestId(name.toLowerCase())?.querySelector<HTMLButtonElement>('h2 > button') ?? null
/** Whether a panel is open, or `null` while it isn't drawn. */
const isOpen = (name: string) => header(name)?.getAttribute('aria-expanded') ?? null
const toggle = (name: string) => fireEvent.click(header(name) as HTMLButtonElement)

const NOT_PROJECTED: FakeDataPortConfig = {
  coverage: {article: 'unprojected', skosConcept: 'projected'},
}

// #308, D97: Match, Tune and Tag open and close, by the scheme's state when the pane loads.
describe('AutoTag Panel: what’s open', () => {
  it('opens Match, Tune and Tag on a calibrated scheme, unnumbered', async () => {
    renderPanel(createFakeDataPort(config()))
    await screen.findByTestId('tune')
    expect(['Match', 'Tune', 'Tag'].map(isOpen)).toEqual(['true', 'true', 'true'])
    expect(['Match', 'Tune', 'Tag'].map((name) => header(name)?.textContent)).toEqual([
      'Match',
      'Tune',
      'Tag',
    ])
  })

  it('closes a panel to its header, and opens it again as it was', async () => {
    renderPanel(createFakeDataPort(config()))
    await screen.findByTestId('tune')
    fireEvent.click(screen.getByLabelText('Permissive'))
    toggle('Tune')
    expect(screen.queryByLabelText('Permissive')).toBeNull()
    expect(isOpen('Match')).toBe('true')
    toggle('Tune')
    expect(screen.getByLabelText('Permissive')).toBeChecked()
  })

  // Getting Started stands in for Configuration until it's built: it comes back, dismissed or
  // not, since every other panel is closed (Andy, 2026-12-23).
  it('closes them all while required configuration is missing, and shows the setup', async () => {
    renderPanel(createFakeDataPort(config(NOT_PROJECTED)))
    const setup = await screen.findByTestId('getting-started')
    expect(setup.querySelector('[data-setup="coverage"]')).toHaveAttribute('data-state', 'todo')
    expect(within(setup).queryByRole('button', {name: /Dismiss/})).toBeNull()
    expect(['Match', 'Tag'].map(isOpen)).toEqual(['false', 'false'])
    // Another can still be opened: Match says what's in the way, its action off.
    toggle('Match')
    const match = within(screen.getByTestId('match'))
    expect(match.getByText('Article isn’t embedded')).toBeInTheDocument()
    expect(match.getByRole('button', {name: 'Refresh matches'})).toBeDisabled()
  })

  it('opens as configured when the embeddings settings can’t be read', async () => {
    renderPanel(createFakeDataPort(config({embeddingsSettings: null})))
    await screen.findByTestId('tag')
    expect(['Match', 'Tag'].map(isOpen)).toEqual(['true', 'true'])
    expect(screen.queryByTestId('getting-started')).toBeNull()
  })

  // D94's trap: Studio draws the view while the scheme document loads, with no schemeId yet and
  // so no fields. Read as missing configuration, it would close every panel for the visit.
  it('waits for the scheme document before it decides', async () => {
    mocks.types = SCHEMA
    const port = createFakeDataPort(config())
    const view = render(studio(port, ''))
    await waitFor(() => expect(isOpen('Match')).toBe('false'))
    view.rerender(studio(port))
    await waitFor(() => expect(isOpen('Tune')).toBe('true'))
    expect(['Match', 'Tag'].map(isOpen)).toEqual(['true', 'true'])
  })

  it('decides on what it reads for the scheme’s own fields, not before', async () => {
    mocks.types = SCHEMA
    const fake = createFakeDataPort(config(NOT_PROJECTED))
    // Only the types asked for, as the dataset answers: before the scheme's fields are known,
    // Article's coverage is unknown, which isn't missing.
    const inner = fake.useReadTypeCoverage()
    const read: typeof inner = async (params) => {
      const found = await inner(params)
      const asked = [...found.coverage].filter(([type]) => params.types.includes(type))
      return {...found, coverage: new Map(asked)}
    }
    const port: TaxonomyDataPort = {...fake, useReadTypeCoverage: () => read}
    const view = render(studio(port, ''))
    await waitFor(() => expect(isOpen('Match')).toBe('false'))
    view.rerender(studio(port))
    await waitFor(() =>
      expect(
        screen.getByTestId('getting-started').querySelector('[data-setup="coverage"]'),
      ).toHaveAttribute('data-state', 'todo'),
    )
    expect(['Match', 'Tag'].map(isOpen)).toEqual(['false', 'false'])
  })
})
