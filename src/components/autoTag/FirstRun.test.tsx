import {act, fireEvent, render, screen, waitFor, within} from '@testing-library/react'
import {describe, expect, it, vi} from 'vitest'

import type {AutoTagConfig} from '../../core/autoTag/config'
import {AUTO_TAG_DOCS} from '../../core/autoTag/docs'
import {withFilterOptions} from '../../core/autoTag/fieldOptions'
import {emptySchemeRecord} from '../../core/autoTag/records'
import type {RunConcept, RunDocument} from '../../core/autoTag/run'
import type {ForwardScores} from '../../core/autoTag/search'
import {DEFAULT_SELECTION_RULES} from '../../core/autoTag/selection'
import type {ForwardSearchParams, TaxonomyDataPort} from '../../core/ports'
import {TaxonomyPortProvider} from '../../seams/TaxonomyPortContext'
import {createFakeDataPort, type FakeDataPortConfig} from '../../test/FakeDataPort'
import {recordStore} from '../../test/recordStore'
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
  records: {schemes: [emptySchemeRecord('scheme')]},
  ...over,
})

/**
 * A port whose records live in an in-memory store, so a finished run's
 * calibration is read back, and whose forward searches wait until released.
 */
function storing(over: FakeDataPortConfig = {}) {
  const fake = createFakeDataPort(config(over))
  const store = recordStore()
  store.apply([{createIfNotExists: emptySchemeRecord('scheme')}])
  const waiting: (() => void)[] = []
  const inner = fake.useForwardSearch()
  // Each made once: the hooks read again when a port function changes.
  const forward = (params: ForwardSearchParams) =>
    new Promise<ForwardScores>((resolve) => waiting.push(() => resolve(inner(params))))
  const read = () => {
    const scheme = store.scheme('scheme')
    return Promise.resolve({concepts: store.concepts(), schemes: scheme ? [scheme] : []})
  }
  const port: TaxonomyDataPort = {
    ...fake,
    useForwardSearch: () => forward,
    useWriteRecords: () => store.write,
    useReadRecords: () => read,
  }
  /** Releases each search as it's sent, until `searches` have been. */
  const release = async (searches: number) => {
    for (let i = 0; i < searches; i++) {
      await waitFor(() => expect(waiting).toHaveLength(1))
      await act(async () => {
        waiting.shift()?.()
        await Promise.resolve()
      })
    }
  }
  return {port, waiting, release}
}

function renderPanel(port: TaxonomyDataPort, autoTag: AutoTagConfig = AUTO_TAG) {
  mocks.types = SCHEMA
  return render(
    <UiProviders>
      <TaxonomyPortProvider port={port}>
        <SchemeRunProvider autoTag={autoTag}>
          <AutoTagPanel scheme="scheme" schemeId="sch1" perspective={undefined} debounceMs={0} />
        </SchemeRunProvider>
      </TaxonomyPortProvider>
    </UiProviders>,
  )
}

const match = () => within(screen.getByTestId('match'))
const findMatches = () => screen.getByRole('button', {name: 'Find matches'})

// #308, D97: the first run lives in Match, which it was in Getting Started for (#285).
describe('The first run', () => {
  it('is Match before a scheme’s calibration: what it does, its cost, and Find matches', async () => {
    renderPanel(createFakeDataPort(config()))
    expect(
      await screen.findByText(
        'Finding matching tags will use 3 Semantic Search Embedding Queries.',
      ),
    ).toBeInTheDocument()
    expect(match().getByRole('heading', {name: 'First Run'})).toBeInTheDocument()
    expect(within(match().getByTestId('cost-note')).getByText('First matching run')).toBeVisible()
    expect(findMatches()).toBeEnabled()
    expect(screen.getByRole('link', {name: 'Included plan queries'})).toHaveAttribute(
      'href',
      'https://www.sanity.io/pricing',
    )
    // #309: in Figma's words, each to its own section.
    const docs = (name: string) =>
      screen.getAllByRole('link', {name}).map((a) => a.getAttribute('href'))
    expect(docs('Read more about AutoTag calibration')).toEqual([AUTO_TAG_DOCS.firstRun])
    // No tiles, and nothing to recalibrate, until it's calibrated.
    expect(screen.queryByTestId('tile-calibration')).toBeNull()
    expect(screen.queryByLabelText('Recalibrate scheme')).toBeNull()
  })

  // A first run calibrates whatever Recalibrate says, so its plan never waits on another (#312).
  it('shows the cost settled once it’s planned, not as if it were being remade', async () => {
    renderPanel(createFakeDataPort(config()))
    await waitFor(() => expect(screen.getByRole('button', {name: 'Find matches'})).toBeEnabled())
    expect(screen.getByTestId('cost-note')).toHaveAttribute('aria-busy', 'false')
  })

  it('says in Tune and Tag what will be there, once they’re opened', async () => {
    renderPanel(createFakeDataPort(config()))
    await waitFor(() => expect(findMatches()).toBeEnabled())
    const tune = within(screen.getByTestId('tune'))
    const tag = within(screen.getByTestId('tag'))
    fireEvent.click(tune.getByRole('button', {name: 'Tune'}))
    fireEvent.click(tag.getByRole('button', {name: 'Tag'}))
    expect(tune.getByText(/^Tuning controls will appear here/)).toBeInTheDocument()
    expect(tune.getByText(/concept examples, titles, and descriptions\./)).toBeInTheDocument()
    expect(tag.getByText(/^Tagging controls will appear here/)).toBeInTheDocument()
    expect(tune.queryByRole('radiogroup')).toBeNull()
    expect(tag.queryByRole('checkbox')).toBeNull()
  })

  it('says what stops the run, and keeps Find matches off', async () => {
    renderPanel(
      createFakeDataPort(
        config({embeddingsSettings: {enabled: false, projection: null, status: 'ready'}}),
      ),
    )
    // Required configuration is missing, so Match starts closed.
    fireEvent.click(within(await screen.findByTestId('match')).getByRole('button', {name: 'Match'}))
    expect(await screen.findByText('Embeddings are off for this dataset')).toBeInTheDocument()
    expect(findMatches()).toBeDisabled()
  })

  it('refuses a first run over the search cap, and says so', async () => {
    renderPanel(createFakeDataPort(config()), {...AUTO_TAG, searchCap: 2})
    // One yellow card: the cost, over the limit, and what to do (#308, D97).
    expect(await screen.findByText('Query limit exceeded')).toBeInTheDocument()
    const card = within(match().getByTestId('cost-note'))
    expect(card.getByText(/will use 3 Semantic Search Embedding Queries\./)).toBeInTheDocument()
    expect(card.getByText(/AutoTag is currently limited to 2 searches per run/)).toBeInTheDocument()
    expect(screen.queryByText('First matching run')).toBeNull()
    expect(findMatches()).toBeDisabled()
  })

  it('shows the run’s progress, then opens Tune and Tag once it has finished', async () => {
    const {port, waiting, release} = storing()
    renderPanel(port)
    await waitFor(() => expect(findMatches()).toBeEnabled())
    fireEvent.click(findMatches())
    await waitFor(() => expect(waiting).toHaveLength(1))
    const progress = await screen.findByRole('progressbar', {name: 'Finding matches'})
    expect(progress).toHaveAttribute('aria-valuemax', '3')
    expect(screen.getByText('0 of 3 searches')).toBeInTheDocument()
    expect(findMatches()).toBeDisabled()
    await release(3)
    // Calibrated, Match shows its tiles, and Tune and Tag open by themselves (D97).
    expect(await screen.findByTestId('tile-calibration')).toBeInTheDocument()
    expect(screen.queryByRole('button', {name: 'Find matches'})).not.toBeInTheDocument()
    for (const id of ['tag', 'tune']) {
      expect(screen.getByTestId(id).querySelector('h2 > button')).toHaveAttribute(
        'aria-expanded',
        'true',
      )
    }
  })

  // #287: a first run with nothing to calibrate from says why, and stays in view.
  it('says why a first run failed, keeps it in view, and offers Find matches again', async () => {
    const unembedded = {
      a: {self: 0, scores: {}},
      b: {self: 0, scores: {}},
      c: {self: 0, scores: {}},
    }
    const {port, release} = storing({forwardScores: unembedded})
    renderPanel(port)
    await waitFor(() => expect(findMatches()).toBeEnabled())
    fireEvent.click(findMatches())
    await release(3)
    expect(await screen.findByText('The last run failed')).toBeInTheDocument()
    expect(
      screen.getByText(
        /None of the scheme’s concepts matched its own text, so AutoTag can’t calibrate\./,
      ),
    ).toBeInTheDocument()
    await waitFor(() => expect(findMatches()).toBeEnabled())
    expect(screen.getByText('The last run failed')).toBeInTheDocument()
  })

  // #289: only published concepts are evaluated; a first run that leaves some confirms first.
  it('confirms a first run that won’t evaluate every concept as it stands', async () => {
    const port = createFakeDataPort(
      config({conceptDrafts: {edited: [], unpublished: ['z'], inRelease: []}}),
    )
    renderPanel(port)
    await waitFor(() => expect(findMatches()).toBeEnabled())
    fireEvent.click(findMatches())
    const dialog = await screen.findByRole('dialog')
    expect(
      within(dialog).getByText('Only published concepts will be evaluated'),
    ).toBeInTheDocument()
    expect(
      within(dialog).getByText(/1 concept isn’t published yet, so it’s left out\./),
    ).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', {name: 'Find matches'}))
    await waitFor(() => expect(port.forwardSearches.length).toBeGreaterThan(0))
  })

  // #290: a tagged type the projection leaves out isn't embedded (measured on dev): no run.
  it('keeps Find matches off when the projection leaves out a tagged type, and says why', async () => {
    renderPanel(
      createFakeDataPort(
        config({
          embeddingsSettings: {
            enabled: true,
            projection: '{ _type == "skosConcept" => { prefLabel } }',
            status: 'ready',
          },
          coverage: {article: 'unprojected', skosConcept: 'projected'},
        }),
      ),
    )
    fireEvent.click(within(await screen.findByTestId('match')).getByRole('button', {name: 'Match'}))
    expect(await screen.findByText('Article isn’t embedded')).toBeInTheDocument()
    expect(findMatches()).toBeDisabled()
  })

  // #290: the holder keeps the last failure, so leaving the panel doesn't lose its reason.
  it('keeps the last run’s failure in view after the panel goes away and comes back', async () => {
    const unembedded = {
      a: {self: 0, scores: {}},
      b: {self: 0, scores: {}},
      c: {self: 0, scores: {}},
    }
    const {port, release} = storing({forwardScores: unembedded})
    mocks.types = SCHEMA
    const studio = (open: boolean) => (
      <UiProviders>
        <TaxonomyPortProvider port={port}>
          <SchemeRunProvider autoTag={AUTO_TAG}>
            {open ? (
              <AutoTagPanel
                scheme="scheme"
                schemeId="sch1"
                perspective={undefined}
                debounceMs={0}
              />
            ) : null}
          </SchemeRunProvider>
        </TaxonomyPortProvider>
      </UiProviders>
    )
    const view = render(studio(true))
    await waitFor(() => expect(findMatches()).toBeEnabled())
    fireEvent.click(findMatches())
    await release(3)
    expect(await screen.findByText('The last run failed')).toBeInTheDocument()
    view.rerender(studio(false))
    expect(screen.queryByText('The last run failed')).not.toBeInTheDocument()
    view.rerender(studio(true))
    expect(await screen.findByText('The last run failed')).toBeInTheDocument()
  })

  it('plans again after a canceled first run, so Find matches comes back', async () => {
    const {port, waiting} = storing()
    renderPanel(port)
    await waitFor(() => expect(findMatches()).toBeEnabled())
    fireEvent.click(findMatches())
    await waitFor(() => expect(waiting).toHaveLength(1))
    fireEvent.click(screen.getByRole('button', {name: 'Cancel'}))
    await act(async () => {
      waiting.shift()?.()
      await Promise.resolve()
    })
    // One search spent and no round finished: nothing saved, still the first run.
    await waitFor(() => expect(findMatches()).toBeEnabled())
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  })
})
