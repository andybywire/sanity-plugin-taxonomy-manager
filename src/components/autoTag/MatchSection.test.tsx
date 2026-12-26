import {act, fireEvent, render, screen, waitFor, within} from '@testing-library/react'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'

import type {AutoTagConfig} from '../../core/autoTag/config'
import {AUTO_TAG_DOCS} from '../../core/autoTag/docs'
import {withFilterOptions} from '../../core/autoTag/fieldOptions'
import {conceptFingerprint} from '../../core/autoTag/fingerprint'
import {
  emptyConceptRecord,
  emptySchemeRecord,
  fieldKey,
  withScores,
} from '../../core/autoTag/records'
import {RECALIBRATE, RECALIBRATION_INCLUDED} from '../../core/autoTag/match'
import type {RunConcept, RunDocument} from '../../core/autoTag/run'
import type {ForwardScores} from '../../core/autoTag/search'
import {DEFAULT_SELECTION_RULES} from '../../core/autoTag/selection'
import {AUTO_TAG_NARROW_WIDTH} from '../../core/paneLayout'
import type {ForwardSearchParams, TaxonomyDataPort} from '../../core/ports'
import {TaxonomyPortProvider} from '../../seams/TaxonomyPortContext'
import {
  createFakeDataPort,
  type FakeDataPort,
  type FakeDataPortConfig,
} from '../../test/FakeDataPort'
import {axeViolations} from '../../test/axe'
import {installPaneObserver, reportPaneWidth, restorePaneObserver} from '../../test/paneWidth'
import {UiProviders} from '../../test/renderWithUi'
import {SchemeRunProvider} from '../SchemeRunProvider'

/** Studio's compiled schema. */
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

const concept = (id: string, over: Partial<RunConcept> = {}): RunConcept => ({
  id,
  prefLabel: id.toUpperCase(),
  definition: `${id} defined.`,
  example: `${id}, for example.`,
  top: false,
  hasNarrower: false,
  broader: [],
  ...over,
})
const doc = (id: string): RunDocument => ({
  id,
  type: 'article',
  fingerprint: `fp-${id}`,
  chunks: [`${id} text.`],
  fields: [{field: 'themes', existing: [], limit: null}],
})
const CONCEPTS = [concept('a'), concept('b'), concept('c')]
const SCORES: Record<string, Record<string, number>> = {
  a: {d1: 8, d2: 6, d3: 7},
  b: {d1: 6, d2: 8, d3: 6.5},
  c: {d1: 5.5, d2: 5.5, d3: 6},
}

/** Records current for d1 and d2, kept by the scheme: a scheme past its first run. */
const records = (concepts: readonly RunConcept[] = CONCEPTS) => ({
  concepts: concepts.map((c) =>
    withScores(emptyConceptRecord(c.id), {
      scheme: 'scheme',
      queryFingerprint: conceptFingerprint(c),
      self: 9,
      scoredAt: 't0',
      scores: ['d1', 'd2'].map((d) => ({
        doc: d,
        raw: SCORES[c.id][d],
        docFingerprint: `fp-${d}`,
        kept: true,
      })),
    }),
  ),
  schemes: [
    {
      ...emptySchemeRecord('scheme'),
      calibration: {
        floor: 5,
        mins: [0.45, 0.54],
        shares: [0.2, 0.08],
        pairs: 6,
        documents: 2,
        concepts: 3,
        thin: true,
        at: '2026-12-07T15:00:00Z',
      },
    },
  ],
})

const AUTO_TAG: AutoTagConfig = {enabled: true, rules: DEFAULT_SELECTION_RULES, searchCap: 100}

const config = (over: FakeDataPortConfig = {}): FakeDataPortConfig => ({
  embeddingsSettings: {
    enabled: true,
    projection: '{ _type == "article" => { body } }',
    status: 'ready',
  },
  coverage: {article: 'projected', skosConcept: 'projected'},
  schemeConcepts: CONCEPTS,
  runDocuments: [doc('d1'), doc('d2')],
  documentCounts: {article: 2},
  forwardScores: Object.fromEntries(
    Object.entries(SCORES).map(([c, scores]) => [c, {self: 9, scores}]),
  ),
  records: records(),
  ...over,
})

function renderPanel(port: TaxonomyDataPort, autoTag = AUTO_TAG) {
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

/** A port whose plans wait, once `hold` is called, until `release`. */
function heldPlans(from: FakeDataPort) {
  const read = from.useReadRunDocuments()
  const held: (() => void)[] = []
  let gate = false
  const wait: typeof read = (params) =>
    gate ? new Promise((resolve) => held.push(() => resolve(read(params)))) : read(params)
  return {
    port: {...from, useReadRunDocuments: () => wait},
    held,
    hold: () => {
      gate = true
    },
    release: async () => {
      await waitFor(() => expect(held.length).toBeGreaterThan(0))
      gate = false
      await act(async () => held.splice(0).forEach((resolve) => resolve()))
    },
  }
}

const match = () => within(screen.getByTestId('match'))
const refresh = () => match().getByRole('button', {name: 'Refresh matches'})
const tile = (name: string) => screen.getByTestId(`tile-${name}`)

describe('Match (#286)', () => {
  it('draws the tiles, and with nothing changed keeps Refresh matches off', async () => {
    renderPanel(createFakeDataPort(config()))
    await waitFor(() => expect(match().getByText('Dec 7, 2026')).toBeInTheDocument())
    expect(within(tile('calibration')).getByText('2 documents')).toBeInTheDocument()
    expect(within(tile('concepts')).getByText('3 in scheme')).toBeInTheDocument()
    expect(within(tile('documents')).getByText('2 in scope')).toBeInTheDocument()
    await waitFor(() =>
      expect(within(tile('documents')).getByText('0 new or edited')).toBeInTheDocument(),
    )
    expect(tile('documents')).toHaveAttribute('data-icon', 'ok')
    expect(refresh()).toBeDisabled()
    expect(match().queryByTestId('cost-note')).not.toBeInTheDocument()
  })

  // #308, D97 (Andy): the whole tile opens its details beside it, on a click.
  it('opens a tile’s details from anywhere on it, saying why its icon shows', async () => {
    renderPanel(createFakeDataPort(config()))
    await waitFor(() => expect(tile('documents')).toHaveAttribute('data-icon', 'ok'))
    await waitFor(() =>
      expect(tile('documents')).toHaveAccessibleName(
        'Documents: 2 in scope, 0 new or edited. Up to date',
      ),
    )
    expect(await axeViolations(screen.getByTestId('match'))).toEqual([])
    expect(screen.queryByText('Every document in scope has its matches.')).toBeNull()
    fireEvent.click(within(tile('documents')).getByText('2 in scope'))
    // jsdom has no layout, so the popover hides itself: read by presence (D83).
    const details = screen.getByRole('dialog', {name: 'Documents', hidden: true})
    expect(
      within(details).getByText('Every document in scope has its matches.'),
    ).toBeInTheDocument()
    expect(within(details).getByRole('link', {name: 'AutoTag docs', hidden: true})).toHaveAttribute(
      'href',
      AUTO_TAG_DOCS.current,
    )
  })

  it('advises a refresh when a document is new: its cost, and a Refresh matches that runs it', async () => {
    const port = createFakeDataPort(config({runDocuments: [doc('d1'), doc('d2'), doc('d3')]}))
    renderPanel(port)
    await waitFor(() => expect(tile('documents')).toHaveAttribute('data-icon', 'refresh'))
    expect(within(tile('documents')).getByText('1 new or edited')).toBeInTheDocument()
    // What changed is in the tile's details, not up front (Andy, 2026-12-23).
    expect(screen.queryByText(/new since the last refresh/)).toBeNull()
    fireEvent.click(tile('documents'))
    const details = within(screen.getByRole('dialog', {name: 'Documents', hidden: true}))
    expect(details.getByText('Refresh recommended')).toBeInTheDocument()
    expect(details.getByText(/^1 document is new since the last refresh/)).toBeInTheDocument()
    fireEvent.click(tile('documents'))
    const cost = match().getByTestId('cost-note')
    expect(within(cost).getByText('Refresh recommended')).toBeInTheDocument()
    expect(
      within(cost).getByText(/Finding matching tags will use (up to )?\d+ Semantic Search/),
    ).toBeInTheDocument()
    await waitFor(() => expect(refresh()).toBeEnabled())
    fireEvent.click(refresh())
    await waitFor(() => expect(port.forwardSearches.length).toBeGreaterThan(0))
    // Run and saved, the matches are up to date again.
    await waitFor(() => expect(refresh()).toBeDisabled())
    expect(match().queryByText('Refresh recommended')).toBeNull()
  })

  // #308, D97: one card for the state, yellow over the plugin's own cap.
  it('says a refresh over the search cap is over the limit, in place of advising it', async () => {
    renderPanel(createFakeDataPort(config({runDocuments: [doc('d1'), doc('d2'), doc('d3')]})), {
      ...AUTO_TAG,
      searchCap: 1,
    })
    await screen.findByTestId('tile-documents')
    expect(await match().findByText('Query limit exceeded')).toBeInTheDocument()
    expect(match().getAllByTestId('cost-note')).toHaveLength(1)
    expect(match().queryByText('Refresh recommended')).toBeNull()
    expect(refresh()).toBeDisabled()
  })

  // Andy, 2026-12-19 (D81): a finished run held the plan it ran, and the panel read that plan's
  // changes as still to come, so Tag warned of new documents the refresh had just matched.
  it('says nothing has changed once a refresh has run, in the tiles and in Tag', async () => {
    const lastRun = {
      at: 't0',
      spent: 3,
      fields: [{_key: fieldKey('article', 'themes'), documentType: 'article', field: 'themes'}],
    }
    const scheme = {...records().schemes[0], lastRun}
    const port = createFakeDataPort(
      config({
        runDocuments: [doc('d1'), doc('d2'), doc('d3')],
        records: {...records(), schemes: [scheme]},
      }),
    )
    renderPanel(port)
    await waitFor(() => expect(tile('documents')).toHaveAttribute('data-icon', 'refresh'))
    expect(screen.getByRole('button', {name: 'Article: warning'})).toBeInTheDocument()
    await waitFor(() => expect(refresh()).toBeEnabled())
    fireEvent.click(refresh())
    await waitFor(() => expect(refresh()).toBeDisabled())
    await waitFor(() => expect(tile('documents')).toHaveAttribute('data-icon', 'ok'))
    expect(within(tile('documents')).getByText('0 new or edited')).toBeInTheDocument()
    expect(screen.queryByRole('button', {name: 'Article: warning'})).toBeNull()
  }, 15_000)

  // Andy, 2026-12-18: the card left and came back as the plan was remade, shifting the layout.
  it('holds the cost card in place, dimmed, while Recalibrate remakes the plan', async () => {
    // One edited concept: a refresh of one search, so Recalibrate is still a choice.
    const edited = [concept('a', {definition: 'a, redefined.'}), concept('b'), concept('c')]
    const fake = createFakeDataPort(config({schemeConcepts: edited}))
    const read = fake.useReadRunDocuments()
    const held: (() => void)[] = []
    let gate = false
    const readRunDocuments: typeof read = (params) =>
      gate ? new Promise((resolve) => held.push(() => resolve(read(params)))) : read(params)
    renderPanel({...fake, useReadRunDocuments: () => readRunDocuments})
    await waitFor(() =>
      expect(match().getByTestId('cost-note')).toHaveAttribute('aria-busy', 'false'),
    )
    gate = true
    fireEvent.click(match().getByLabelText('Recalibrate scheme'))
    await waitFor(() => expect(held).toHaveLength(1))
    // Remaking the plan: the last cost stays, marked busy, and Refresh waits for the new one.
    expect(match().getByTestId('cost-note')).toHaveAttribute('aria-busy', 'true')
    expect(refresh()).toBeDisabled()
    await act(async () => {
      held.shift()?.()
      await Promise.resolve()
    })
    await waitFor(() =>
      expect(match().getByTestId('cost-note')).toHaveAttribute('aria-busy', 'false'),
    )
  })

  it('warns on the concepts tile when a concept has no definition', async () => {
    const bare = [concept('a', {definition: null}), concept('b'), concept('c')]
    renderPanel(createFakeDataPort(config({schemeConcepts: bare, records: records(bare)})))
    await waitFor(() => expect(tile('concepts')).toHaveAttribute('data-icon', 'warning'))
  })

  // #312 (Andy): the cost waited for a dialog behind Refresh matches, which its card replaces.
  describe('with Recalibrate checked and nothing advised', () => {
    const box = () => match().getByLabelText('Recalibrate scheme')
    const card = () => match().queryByTestId('cost-note')

    it('shows its card at once, then the cost, and Refresh matches runs it', async () => {
      const {port, hold, release} = heldPlans(createFakeDataPort(config()))
      renderPanel(port)
      await waitFor(() => expect(tile('documents')).toHaveTextContent('0 new or edited'))
      expect(card()).toBeNull()
      hold()
      fireEvent.click(box())
      // No wait for a plan: it says what recalibrating does while the cost is worked out.
      expect(card()).toHaveTextContent('Recalibrate and refresh matches')
      expect(card()).toHaveTextContent(RECALIBRATE.text)
      expect(card()).toHaveTextContent('Working out what finding matches will cost…')
      expect(refresh()).toBeDisabled()
      await release()
      await waitFor(() => expect(refresh()).toBeEnabled())
      expect(card()).toHaveTextContent(
        'Finding matching tags will use 3 Semantic Search Embedding Queries.',
      )
      expect(port.forwardSearches).toEqual([])
      fireEvent.click(refresh())
      expect(screen.queryByRole('dialog')).toBeNull()
      await waitFor(() => expect(port.forwardSearches).toHaveLength(3))
      // Run, there's nothing left to ask for.
      await waitFor(() => expect(box()).not.toBeChecked())
      await waitFor(() => expect(card()).toBeNull())
    })

    it('takes the card away as soon as it’s unchecked', async () => {
      renderPanel(createFakeDataPort(config()))
      await waitFor(() => expect(refresh()).toBeDisabled())
      fireEvent.click(box())
      await waitFor(() => expect(refresh()).toBeEnabled())
      fireEvent.click(box())
      expect(card()).toBeNull()
      expect(refresh()).toBeDisabled()
    })

    it('says so when it’s over the search cap', async () => {
      renderPanel(createFakeDataPort(config()), {...AUTO_TAG, searchCap: 1})
      await waitFor(() => expect(tile('documents')).toHaveTextContent('0 new or edited'))
      fireEvent.click(box())
      expect(await match().findByText('Query limit exceeded')).toBeInTheDocument()
      expect(refresh()).toBeDisabled()
    })
  })

  // The plan on screen is of the box as it was: running it would do something else.
  it('holds Refresh matches from the moment Recalibrate changes', async () => {
    const edited = [concept('a', {definition: 'a, redefined.'}), concept('b'), concept('c')]
    const port = createFakeDataPort(config({schemeConcepts: edited}))
    renderPanel(port)
    await waitFor(() => expect(refresh()).toBeEnabled())
    fireEvent.click(match().getByLabelText('Recalibrate scheme'))
    expect(refresh()).toBeDisabled()
    expect(match().getByTestId('cost-note')).toHaveAttribute('aria-busy', 'true')
    await waitFor(() => expect(refresh()).toBeEnabled())
    expect(match().getByTestId('cost-note')).toHaveTextContent('will use 3 Semantic Search')
  })

  // #312 (Andy): the line left and came back as a plan was made, and the page moved with it.
  describe('while the changes are worked out', () => {
    it('keeps the tiles’ line, empty, before the first plan', async () => {
      const {port, hold, release} = heldPlans(createFakeDataPort(config()))
      hold()
      renderPanel(port)
      await screen.findByTestId('tile-documents')
      const line = () => within(tile('documents')).getByTestId('tile-note')
      expect(line().textContent).toBe('\u00a0')
      expect(tile('documents')).toHaveAccessibleName('Documents: 2 in scope. Up to date')
      await release()
      await waitFor(() => expect(line()).toHaveTextContent('0 new or edited'))
    })

    it('keeps the last counts while the next plan is made', async () => {
      const {port, hold, held, release} = heldPlans(createFakeDataPort(config()))
      renderPanel(port)
      await waitFor(() => expect(tile('documents')).toHaveTextContent('0 new or edited'))
      hold()
      fireEvent.click(match().getByLabelText('Recalibrate scheme'))
      await waitFor(() => expect(held).toHaveLength(1))
      expect(tile('documents')).toHaveTextContent('0 new or edited')
      expect(tile('concepts')).toHaveTextContent('0 new or edited')
      await release()
    })
  })

  // #303, D95 (Andy): it advised recalibrating with the box off, and Refresh matches disabled.
  describe('with recalibrating advised', () => {
    const shifted = () => ({
      ...records(),
      schemes: [
        {
          ...records().schemes[0],
          modelShift: {compared: 3, moved: 3, median: 0.05, at: '2026-12-19T15:00:00Z'},
        },
      ],
    })
    const recalibrate = () => match().getByLabelText('Recalibrate scheme')

    it('starts checked, its cost showing, and Refresh matches runs it', async () => {
      const port = createFakeDataPort(config({records: shifted()}))
      renderPanel(port)
      await waitFor(() => expect(refresh()).toBeEnabled())
      expect(recalibrate()).toBeChecked()
      expect(match().getByTestId('cost-note')).toHaveTextContent('will use 3 Semantic Search')
      // Advised, the card is the confirmation.
      fireEvent.click(refresh())
      await waitFor(() => expect(port.forwardSearches).toHaveLength(3))
      // It answers the advice: the box clears, and nothing is left to run.
      await waitFor(() => expect(tile('calibration')).toHaveAttribute('data-icon', 'ok'))
      await waitFor(() => expect(recalibrate()).not.toBeChecked())
      await waitFor(() => expect(refresh()).toBeDisabled())
      expect(port.forwardSearches).toHaveLength(3)
    })

    it('stays off once unchecked', async () => {
      renderPanel(createFakeDataPort(config({records: shifted()})))
      await waitFor(() => expect(refresh()).toBeEnabled())
      fireEvent.click(recalibrate())
      await waitFor(() => expect(refresh()).toBeDisabled())
      expect(recalibrate()).not.toBeChecked()
      expect(tile('calibration')).toHaveAttribute('data-icon', 'warning')
    })
  })

  // #303, D95: these are a recalibration's searches, so there's nothing to choose.
  it('checks Recalibrate, and says why, when a refresh searches everything anyway', async () => {
    const port = createFakeDataPort(config({runDocuments: [doc('d1'), doc('d2'), doc('d3')]}))
    renderPanel(port)
    await waitFor(() => expect(refresh()).toBeEnabled())
    const box = match().getByLabelText('Recalibrate scheme')
    expect(box).toBeChecked()
    expect(box).toBeDisabled()
    expect(box).toHaveAccessibleDescription(RECALIBRATION_INCLUDED)
    fireEvent.click(refresh())
    await waitFor(() => expect(refresh()).toBeDisabled())
    await waitFor(() => expect(box).not.toBeChecked())
    expect(box).not.toHaveAccessibleDescription(RECALIBRATION_INCLUDED)
    expect(port.forwardSearches).toHaveLength(3)
  })

  it('clears a Recalibrate checked by hand once it has run', async () => {
    const port = createFakeDataPort(config())
    renderPanel(port)
    await waitFor(() => expect(refresh()).toBeDisabled())
    const box = match().getByLabelText('Recalibrate scheme')
    fireEvent.click(box)
    await waitFor(() => expect(refresh()).toBeEnabled())
    fireEvent.click(refresh())
    await waitFor(() => expect(port.forwardSearches).toHaveLength(3))
    await waitFor(() => expect(box).not.toBeChecked())
  })

  // #289: only published concepts are evaluated; a run that leaves some confirms first.
  describe('with concepts not evaluated as they stand', () => {
    const drafts = {edited: ['a'], unpublished: ['z'], inRelease: []}

    it('reads the concepts as published, and warns on the concepts tile', async () => {
      const port = createFakeDataPort(config({conceptDrafts: drafts}))
      renderPanel(port)
      await waitFor(() => expect(tile('concepts')).toHaveAttribute('data-icon', 'warning'))
      expect(port.schemeConceptsReads.every((read) => read.perspective === 'published')).toBe(true)
      expect(port.conceptDraftsReads[0]).toEqual({scheme: 'scheme', release: null})
    })

    it('confirms an advised refresh first, saying what isn’t evaluated', async () => {
      const port = createFakeDataPort(
        config({conceptDrafts: drafts, runDocuments: [doc('d1'), doc('d2'), doc('d3')]}),
      )
      renderPanel(port)
      await waitFor(() => expect(refresh()).toBeEnabled())
      fireEvent.click(refresh())
      const dialog = await screen.findByRole('dialog')
      expect(
        within(dialog).getByText('Only published concepts will be evaluated'),
      ).toBeInTheDocument()
      expect(within(dialog).getByText(/1 concept has unpublished changes/)).toBeInTheDocument()
      fireEvent.click(within(dialog).getByRole('button', {name: 'Cancel'}))
      expect(port.forwardSearches).toEqual([])
      fireEvent.click(refresh())
      fireEvent.click(
        within(await screen.findByRole('dialog')).getByRole('button', {name: 'Refresh matches'}),
      )
      await waitFor(() => expect(port.forwardSearches.length).toBeGreaterThan(0))
    })

    it('confirms a recalibration first too, its cost in the card', async () => {
      renderPanel(createFakeDataPort(config({conceptDrafts: drafts})))
      await waitFor(() => expect(refresh()).toBeDisabled())
      fireEvent.click(match().getByLabelText('Recalibrate scheme'))
      await waitFor(() => expect(refresh()).toBeEnabled())
      fireEvent.click(refresh())
      const dialogs = await screen.findAllByRole('dialog')
      expect(dialogs).toHaveLength(1)
      expect(
        within(dialogs[0]).getByText('Only published concepts will be evaluated'),
      ).toBeInTheDocument()
      expect(match().getByTestId('cost-note')).toHaveTextContent('will use 3 Semantic Search')
      expect(within(dialogs[0]).getByText(/1 concept has unpublished changes/)).toBeInTheDocument()
    })
  })

  it('shows the refresh’s progress, with Refresh matches off until it ends', async () => {
    const fake = createFakeDataPort(config({runDocuments: [doc('d1'), doc('d2'), doc('d3')]}))
    const waiting: (() => void)[] = []
    const inner = fake.useForwardSearch()
    const forward = (params: ForwardSearchParams) =>
      new Promise<ForwardScores>((resolve) => waiting.push(() => resolve(inner(params))))
    renderPanel({...fake, useForwardSearch: () => forward})
    await waitFor(() => expect(refresh()).toBeEnabled())
    fireEvent.click(refresh())
    await waitFor(() => expect(waiting).toHaveLength(1))
    expect(
      await match().findByRole('progressbar', {name: 'Refreshing matches'}),
    ).toBeInTheDocument()
    expect(refresh()).toBeDisabled()
    expect(match().getByLabelText('Recalibrate scheme')).toBeDisabled()
    fireEvent.click(match().getByRole('button', {name: 'Cancel'}))
    await act(async () => {
      waiting.shift()?.()
      await Promise.resolve()
    })
    await waitFor(() => expect(match().queryByRole('progressbar')).not.toBeInTheDocument())
  })
})

// D105: how it looks is Andy's to check; this pins what switches.
describe('Match, in a narrow pane', () => {
  beforeEach(installPaneObserver)
  afterEach(restorePaneObserver)

  it('stacks its tiles, the same ones, and sets them in a row again in a wide one', async () => {
    renderPanel(createFakeDataPort(config()))
    const tile = await screen.findByTestId('tile-concepts')
    const direction = () => getComputedStyle(screen.getByTestId('match-tiles')).flexDirection
    expect(direction()).toBe('row')
    reportPaneWidth(AUTO_TAG_NARROW_WIDTH - 1)
    expect(direction()).toBe('column')
    expect(screen.getByTestId('tile-concepts')).toBe(tile)
    reportPaneWidth(AUTO_TAG_NARROW_WIDTH)
    expect(direction()).toBe('row')
  })
})
