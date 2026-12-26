import {fireEvent, render, screen, waitFor, within} from '@testing-library/react'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'

import type {AutoTagConfig} from '../../core/autoTag/config'
import {withFilterOptions} from '../../core/autoTag/fieldOptions'
import {conceptFingerprint} from '../../core/autoTag/fingerprint'
import {
  emptyConceptRecord,
  emptySchemeRecord,
  withScores,
  type SchemeRecord,
} from '../../core/autoTag/records'
import type {RunConcept, RunDocument} from '../../core/autoTag/run'
import {DEFAULT_SELECTION_RULES} from '../../core/autoTag/selection'
import {DEFAULT_SELECTION_SETTINGS} from '../../core/autoTag/settings'
import {AUTO_TAG_NARROW_WIDTH} from '../../core/paneLayout'
import type {TaxonomyDataPort} from '../../core/ports'
import {TaxonomyPortProvider} from '../../seams/TaxonomyPortContext'
import {createFakeDataPort, type FakeDataPortConfig} from '../../test/FakeDataPort'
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
import {buckets, tickWidth} from './TagsPerDocumentChart'
import {TUNE_HELP} from './TuneSection'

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

const CALIBRATION = {
  floor: 5,
  mins: [0.3, 0.45],
  shares: [0.2, 0.08],
  pairs: 20,
  documents: 4,
  concepts: 5,
  thin: true,
  at: '2026-12-07T15:00:00Z',
}

/** Records current for every document: a scheme past its first run, with nothing changed. */
const records = (matching: SchemeRecord['matching'] = null) => ({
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
  schemes: [{...emptySchemeRecord('scheme'), calibration: CALIBRATION, matching}],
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
  runDocuments: DOCS,
  documentCounts: {article: DOCS.length},
  records: records(),
  ...over,
})

function renderPanel(port: TaxonomyDataPort) {
  mocks.types = SCHEMA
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

const tune = () => within(screen.getByTestId('tune'))
const radio = (name: string) => tune().getByLabelText(name) as HTMLInputElement
const stepperValue = (label: string) =>
  within(tune().getByRole('group', {name: label})).getByText(/^\d+$/).textContent
const more = (label: string) => tune().getByRole('button', {name: `More: ${label}`})
const fewer = (label: string) => tune().getByRole('button', {name: `Fewer: ${label}`})

describe('Tune (#288)', () => {
  it('opens on the defaults, and counts what they select', async () => {
    renderPanel(createFakeDataPort(config()))
    await screen.findByLabelText('Permissive')
    expect(radio('Strict').checked).toBe(true)
    expect(radio('Re-evaluate existing tags').checked).toBe(true)
    expect(stepperValue('Min tag count')).toBe('1')
    expect(stepperValue('Max tag count')).toBe('4')
    expect((tune().getByLabelText('Matches to stage') as HTMLSelectElement).value).toBe('strong')
    // Four documents, each in one of the chart's columns, in its table.
    const rows = within(screen.getByTestId('tags-per-document')).getAllByRole('row').slice(1)
    const counted = rows.reduce(
      (sum, row) =>
        sum +
        within(row)
          .getAllByRole('cell')
          .reduce((n, cell) => n + Number(cell.textContent), 0),
      0,
    )
    expect(counted).toBe(4)
  })

  // Andy, 2026-12-19 (D81): the chart's axes were unlabeled.
  it('labels the chart’s axes', async () => {
    renderPanel(createFakeDataPort(config()))
    const chart = within(await screen.findByTestId('tags-per-document'))
    expect(chart.getByText('Documents')).toBeInTheDocument()
    expect(chart.getByText('Tags after staging')).toBeInTheDocument()
  })

  it('keeps the y-axis’s tick column 20px wide, wider only for a four-digit top tick', () => {
    expect([tickWidth(5), tickWidth(30), tickWidth(500), tickWidth(1000)]).toEqual([20, 20, 20, 28])
  })

  // #308, D97: a tip with nothing to act on is its label, underlined with dots. The keyboard and
  // screen readers reach it, as they did its icon (#295).
  it('makes each control’s heading its own help, with no icon beside it', async () => {
    renderPanel(createFakeDataPort(config()))
    await screen.findByLabelText('Permissive')
    const label = (name: string) =>
      within(tune().getByRole('heading', {level: 3, name})).getByRole('button', {name})
    expect(label('Precision')).toHaveAccessibleDescription(TUNE_HELP.precision)
    expect(label('Existing tags')).toHaveAccessibleDescription(TUNE_HELP.existingTags)
    expect(label('Min tag count')).toHaveAccessibleDescription(TUNE_HELP.min)
    expect(label('Max tag count')).toHaveAccessibleDescription(TUNE_HELP.max)
    expect(tune().queryByRole('button', {name: /^About /})).toBeNull()
    expect(await axeViolations(screen.getByTestId('tune'))).toEqual([])
  })

  it('caps the max at 8, and keeps the min within it', async () => {
    renderPanel(createFakeDataPort(config()))
    await screen.findByLabelText('Permissive')
    for (let i = 0; i < 6; i++) fireEvent.click(more('Max tag count'))
    expect(stepperValue('Max tag count')).toBe('8')
    expect(more('Max tag count')).toBeDisabled()
    for (let i = 0; i < 8; i++) fireEvent.click(fewer('Max tag count'))
    expect(stepperValue('Max tag count')).toBe('1')
    expect(fewer('Max tag count')).toBeDisabled()
    expect(more('Min tag count')).toBeDisabled()
  })

  // #318, D110: it was off outside All matches.
  it('sets the min under either choice of matches, and shows what it adds', async () => {
    renderPanel(createFakeDataPort(config()))
    await screen.findByLabelText('Permissive')
    const nextBest = () =>
      Number(
        tune()
          .getByTestId('counts-New Tags')
          .textContent?.match(/Next best(\d+)$/)?.[1],
      )
    for (const value of ['strong', 'strong-and-good']) {
      fireEvent.change(tune().getByLabelText('Matches to stage'), {target: {value}})
      fireEvent.click(fewer('Min tag count'))
      expect(stepperValue('Min tag count')).toBe('0')
      expect(nextBest()).toBe(0)
      for (let i = 0; i < 4; i++) fireEvent.click(more('Min tag count'))
      expect(stepperValue('Min tag count')).toBe('4')
      expect(nextBest()).toBeGreaterThan(0)
      for (let i = 0; i < 3; i++) fireEvent.click(fewer('Min tag count'))
    }
  })

  it('names what’s staged by its strength', async () => {
    renderPanel(createFakeDataPort(config()))
    await screen.findByLabelText('Permissive')
    const options = within(tune().getByLabelText('Matches to stage')).getAllByRole('option')
    expect(options.map((option) => option.textContent)).toEqual([
      'Strong matches',
      'Strong and good matches',
    ])
  })

  it('resets to the defaults', async () => {
    renderPanel(createFakeDataPort(config()))
    await screen.findByLabelText('Permissive')
    const reset = tune().getByRole('button', {name: 'Reset to default'})
    // Off at the defaults (#308, D97).
    expect(reset).toBeDisabled()
    fireEvent.click(radio('Permissive'))
    expect(reset).toBeEnabled()
    fireEvent.click(radio('Keep existing tags'))
    fireEvent.click(more('Max tag count'))
    expect(radio('Permissive').checked).toBe(true)
    fireEvent.click(reset)
    expect(reset).toBeDisabled()
    expect(radio('Strict').checked).toBe(true)
    expect(radio('Re-evaluate existing tags').checked).toBe(true)
    expect(stepperValue('Max tag count')).toBe(String(DEFAULT_SELECTION_SETTINGS.max))
  })

  it('opens on the settings last staged under (D51)', async () => {
    const matching: SchemeRecord['matching'] = {
      settings: {
        precision: 'rigorous',
        existingTags: 'keep',
        matches: 'every-field',
        min: 2,
        max: 6,
      },
      thresholds: {strong: 0.6, good: 0.51},
      at: 't0',
    }
    renderPanel(createFakeDataPort(config({records: records(matching)})))
    await screen.findByLabelText('Permissive')
    expect(radio('Rigorous').checked).toBe(true)
    expect(radio('Keep existing tags').checked).toBe(true)
    expect(stepperValue('Max tag count')).toBe('6')
    expect(stepperValue('Min tag count')).toBe('2')
    // Saved under All matches, which selects the same tags (D112).
    expect((tune().getByLabelText('Matches to stage') as HTMLSelectElement).value).toBe(
      'strong-and-good',
    )
  })

  it('tunes from what’s stored while a refresh waits, leaving out what changed', async () => {
    renderPanel(createFakeDataPort(config({runDocuments: [...DOCS, doc('d5')]})))
    await waitFor(() => expect(screen.getByTestId('match')).toBeInTheDocument())
    // The refresh is advised, and Tune shows meanwhile, from the four stored documents.
    await waitFor(() =>
      expect(within(screen.getByTestId('match')).getByTestId('cost-note')).toBeInTheDocument(),
    )
    const rows = within(screen.getByTestId('tags-per-document')).getAllByRole('row').slice(1)
    const counted = rows.reduce(
      (sum, row) =>
        sum +
        within(row)
          .getAllByRole('cell')
          .reduce((n, cell) => n + Number(cell.textContent), 0),
      0,
    )
    expect(counted).toBe(4)
  })

  // #320, D113: a small scheme's floor can hold several levels at one threshold.
  it('says which levels give the same tags, whichever is chosen, and only where some do', async () => {
    const floored = records()
    floored.schemes[0] = {...floored.schemes[0], floors: {strong: 0.99, good: 0.5, at: 't0'}}
    const {unmount} = renderPanel(createFakeDataPort(config({records: floored})))
    await screen.findByLabelText('Permissive')
    const note = /^All four levels give the same tags in this scheme/
    expect(tune().getByText(note)).toBeInTheDocument()
    expect(tune().getByRole('radiogroup', {name: 'Precision'})).toHaveAccessibleDescription(note)
    fireEvent.click(radio('Rigorous'))
    expect(tune().getByText(note)).toBeInTheDocument()
    unmount()

    renderPanel(createFakeDataPort(config()))
    await screen.findByLabelText('Permissive')
    expect(tune().queryByText(/the same tags in this scheme/)).toBeNull()
    expect(tune().getByRole('radiogroup', {name: 'Precision'})).not.toHaveAttribute(
      'aria-describedby',
    )
  })

  // Andy (D92): matching settles the thresholds, with nothing to apply again.
  it('selects at the level’s fresh thresholds, whatever was staged under before', async () => {
    const matching: SchemeRecord['matching'] = {
      settings: {...DEFAULT_SELECTION_SETTINGS, matches: 'strong-and-good'},
      thresholds: {strong: 0.99, good: 0.98},
      at: 't0',
    }
    const text = async (held?: SchemeRecord['matching']) => {
      const {unmount} = renderPanel(
        createFakeDataPort(
          config({records: records(held ?? {...matching, thresholds: {strong: 0.1, good: 0.05}})}),
        ),
      )
      const rows = (await screen.findByTestId('tags-per-document')).textContent
      expect(screen.queryByRole('button', {name: /^Apply/})).toBeNull()
      unmount()
      return rows
    }
    expect(await text(matching)).toBe(await text())
  })
})

// D104: how it looks is Andy's to check; these pin what switches, and that nothing is lost.
describe('Tune, in a narrow pane', () => {
  beforeEach(installPaneObserver)
  afterEach(restorePaneObserver)

  const NARROW = AUTO_TAG_NARROW_WIDTH - 1
  const WIDE = AUTO_TAG_NARROW_WIDTH
  const open = async (width: number) => {
    renderPanel(createFakeDataPort(config()))
    await screen.findByLabelText('Permissive')
    reportPaneWidth(width)
  }
  const layout = () => [
    tune().getByRole('radiogroup', {name: 'Precision'}),
    screen.getByTestId('tag-settings'),
    screen.getByTestId('tag-counts'),
  ]
  const directions = () => layout().map((element) => getComputedStyle(element).flexDirection)
  /** The space around a stepper's icon, which makes its target. */
  const target = () => getComputedStyle(more('Max tag count').querySelector('span')!).padding

  it('sets the choices, the counts and the steppers one under another', async () => {
    await open(NARROW)
    expect(directions()).toEqual(['column', 'column', 'column'])
  })

  it('keeps them in rows in a wide one', async () => {
    await open(WIDE)
    expect(directions()).toEqual(['row', 'row', 'row'])
  })

  it('gives the steppers a bigger target', async () => {
    await open(WIDE)
    const wide = target()
    reportPaneWidth(NARROW)
    expect(parseFloat(target())).toBeGreaterThan(parseFloat(wide))
  })

  // A pane dragged across the threshold redraws the same controls, so none loses the focus.
  it('keeps every control, and the focus, as the pane is dragged', async () => {
    await open(WIDE)
    const button = more('Max tag count')
    button.focus()
    fireEvent.click(button)
    reportPaneWidth(NARROW)
    expect(more('Max tag count')).toBe(button)
    expect(document.activeElement).toBe(button)
    expect(stepperValue('Max tag count')).toBe('5')
    expect(tune().getAllByRole('radio')).toHaveLength(6)
    expect(tune().getByLabelText('Matches to stage')).toBeInTheDocument()
    expect(await axeViolations(screen.getByTestId('tune'))).toEqual([])
  })
})

describe('buckets', () => {
  it('counts 0 to the max, then more than the max in one column', () => {
    const counts = (unchanged: number, gains = 0, loses = 0) => ({unchanged, gains, loses})
    const columns = buckets(
      [counts(1), counts(0, 2), counts(3, 0, 1), counts(0), counts(1), counts(0, 1)],
      3,
    )
    expect(columns.map((c) => c.label)).toEqual(['0', '1', '2', '3', '4+'])
    expect(columns[4].counts).toEqual({unchanged: 1, gains: 1, loses: 0})
  })
})
