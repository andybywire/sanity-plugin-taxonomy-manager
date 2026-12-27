import {act, fireEvent, render, screen, waitFor} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {useState} from 'react'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'

import {withFilterOptions} from '../../core/autoTag/fieldOptions'
import {MARK_TIPS} from '../../core/autoTag/marks'
import {CHIP_TIPS} from '../../core/autoTag/matchChips'
import {AUTO_TAG_NARROW_DIALOG_WIDTH} from '../../core/paneLayout'
import {TaxonomyPortProvider} from '../../seams/TaxonomyPortContext'
import {
  agoISO,
  AUTO_TAG,
  config,
  formDocument,
  SCHEMA_TYPES,
  scored,
  uncalibrated,
} from '../../test/documentMatches'
import {createFakeDataPort} from '../../test/FakeDataPort'
import {
  arrayFieldProps,
  fakeSchemeClient,
  filterFor,
  referenceFieldProps,
} from '../../test/inputHarness'
import {installPaneObserver, reportPaneWidth, restorePaneObserver} from '../../test/paneWidth'
import {UiProviders} from '../../test/renderWithUi'
import type {DocumentConcepts} from '../../types'
import {DocumentMatchProvider} from '../DocumentMatchProvider'
import {SchemeRunProvider} from '../SchemeRunProvider'

const mocks = vi.hoisted(() => ({
  client: undefined as unknown,
  document: {} as Record<string, unknown>,
  schema: {getTypeNames: () => [] as string[], get: (_: string): unknown => undefined},
}))
vi.mock('sanity', async (importOriginal) => ({
  ...(await importOriginal<typeof import('sanity')>()),
  useClient: () => mocks.client,
  usePerspective: () => ({selectedPerspectiveName: undefined}),
  useSchema: () => mocks.schema,
  useFormValue: () => mocks.document,
}))
mocks.schema = {
  getTypeNames: () => Object.keys(SCHEMA_TYPES),
  get: (name) => SCHEMA_TYPES[name],
}

import {HierarchyInput} from './HierarchyInput'

/** `k0`, the text's match, two levels down one branch; nothing that matches in the other. */
const TREE: DocumentConcepts = {
  topConcepts: [
    {
      id: 'outer',
      prefLabel: 'Outer',
      childConcepts: [
        {
          id: 'inner',
          prefLabel: 'Inner',
          level: 1,
          childConcepts: [{id: 'k0', prefLabel: 'Matched', level: 2}],
        },
      ],
    },
    {
      id: 'aside',
      prefLabel: 'Aside',
      childConcepts: [{id: 'k1', prefLabel: 'Unmatched', level: 1}],
    },
  ],
  concepts: [],
}

const filter = withFilterOptions(filterFor({schemeId: 'sch1'}), {
  schemeId: 'sch1',
  branchId: null,
  autoTag: {contentFields: ['title', 'body']},
})

/** A field whose value a pick changes, as the form would. */
function Field({kind}: {kind: 'array' | 'reference'}) {
  const [value, setValue] = useState<unknown>(kind === 'array' ? [] : undefined)
  const pick = () => setValue(kind === 'array' ? [{_ref: 'k0', _key: 'a'}] : {_ref: 'k0'})
  const inputProps = {onChange: pick, elementProps: {}}
  const props =
    kind === 'array'
      ? arrayFieldProps({
          value,
          inputProps,
          schemaType: {jsonType: 'array', of: [{options: {filter}}]},
        })
      : referenceFieldProps({
          value,
          inputProps,
          name: 'topics',
          schemaType: {jsonType: 'object', options: {filter}},
        })
  return <HierarchyInput {...props} />
}

/** What the port answers from, which a test can change. */
let data: ReturnType<typeof config>

async function openTree(
  kind: 'array' | 'reference' = 'array',
  over: Parameters<typeof config>[0] = {},
) {
  data = config({tree: TREE, ...over})
  const port = createFakeDataPort(data)
  render(
    <UiProviders>
      <TaxonomyPortProvider port={port}>
        <SchemeRunProvider autoTag={AUTO_TAG}>
          <DocumentMatchProvider>
            <Field kind={kind} />
          </DocumentMatchProvider>
        </SchemeRunProvider>
      </TaxonomyPortProvider>
    </UiProviders>,
  )
  await browse()
  return port
}

const browse = async () => fireEvent.click(await screen.findByText('Browse taxonomy tree'))
const press = async (name: string) => {
  await waitFor(() => expect(screen.getByRole('button', {name})).toBeEnabled())
  await act(async () => void fireEvent.click(screen.getByRole('button', {name})))
}
/** A row's own button, found whether or not its branch is open. */
const row = (name: string) => screen.getByRole('button', {name, hidden: true})
const chips = () =>
  [...document.querySelectorAll('[data-match-chip]')].map((chip) => chip.textContent)
/** Each branch by whether it's open, from its caret. */
const carets = () =>
  [...document.querySelectorAll('[data-taxonomy-slot="caret"]')].map((caret) =>
    caret.getAttribute('aria-expanded'),
  )
const closeOuter = () =>
  fireEvent.click(document.querySelector('[data-taxonomy-slot="caret"]') as HTMLElement)

beforeEach(() => {
  mocks.client = fakeSchemeClient({_id: 'scheme', _type: 'skosConceptScheme', title: 'Scheme'})
  // Edited just now: Find matches finds, and refining waits.
  mocks.document = formDocument({_updatedAt: agoISO(10)})
})
afterEach(() => {
  vi.restoreAllMocks()
})

describe('HierarchyInput, a document’s matches', () => {
  it('opens on the matches a scheme’s run has saved, with nothing to search for', async () => {
    const port = await openTree('array', scored(mocks.document))
    await waitFor(() => expect(chips()).toEqual(['strong match']))
    expect(carets()).toEqual(['true', 'true', 'false'])
    // The chips can come first: the footer also waits to hear whether the text has changed.
    expect(
      await screen.findByText('Tag recommendations are up to date.', {ignore: '[role="status"]'}),
    ).toBeVisible()
    expect(screen.queryByRole('button', {name: 'Find matches'})).toBeNull()
    expect(port.chunkSearches).toEqual([])
  })

  it('has no chips until a search with none saved, then marks the match and opens the branches holding it', async () => {
    await openTree()
    expect(chips()).toEqual([])
    expect(carets()).toEqual(['false', 'false', 'false'])
    await press('Find matches')
    await waitFor(() => expect(chips()).toEqual(['match']))
    // Outer and Inner open; Aside, which holds none, stays closed.
    expect(carets()).toEqual(['true', 'true', 'false'])
  })

  it('describes the row with its chip, and keeps its name', async () => {
    await openTree()
    expect(row('Matched')).not.toHaveAccessibleDescription()
    await press('Find matches')
    await waitFor(() =>
      expect(row('Matched')).toHaveAccessibleDescription(`match. ${CHIP_TIPS.match}`),
    )
    expect(row('Unmatched')).not.toHaveAccessibleDescription()
  })

  it('leaves a branch closed once it’s been closed, until a new set arrives', async () => {
    await openTree()
    await press('Find matches')
    await waitFor(() => expect(carets()).toEqual(['true', 'true', 'false']))
    closeOuter()
    const before = screen.getByText(/^Rank matches in/).textContent
    await waitFor(() => expect(screen.getByText(/^Rank matches in/).textContent).not.toBe(before), {
      timeout: 3000,
    })
    expect(carets()).toEqual(['false', 'true', 'false'])

    const later = Date.now() + 61_000
    vi.spyOn(Date, 'now').mockReturnValue(later)
    await waitFor(() => expect(screen.getByRole('button', {name: 'Rank matches'})).toBeEnabled(), {
      timeout: 3000,
    })
    await press('Rank matches')
    await waitFor(() => expect(chips()).toEqual(['strong match']))
    expect(carets()).toEqual(['true', 'true', 'false'])
  })

  it('keeps the chip on a tag that’s applied, and reopens nothing for it', async () => {
    await openTree()
    await press('Find matches')
    await waitFor(() => expect(chips()).toEqual(['match']))
    fireEvent.click(row('Matched'))
    await waitFor(() => expect(row('Matched')).toHaveAttribute('aria-pressed', 'true'))
    expect(chips()).toEqual(['match'])
    closeOuter()
    expect(carets()).toEqual(['false', 'true', 'false'])
  })

  // A single reference's dialog closes on a pick: opening it again costs no search.
  it('has the matches again when the dialog is opened again', async () => {
    const port = await openTree('reference')
    await press('Find matches')
    await waitFor(() => expect(chips()).toEqual(['match']))
    fireEvent.click(row('Matched'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await browse()
    await waitFor(() => expect(chips()).toEqual(['match']))
    expect(row('Matched')).toHaveAttribute('aria-pressed', 'true')
    expect(carets()).toEqual(['true', 'true', 'false'])
    expect(port.chunkSearches).toHaveLength(1)
  })

  // #326: a scheme that can't be read again puts a notice in place of all the field draws.
  it('has the matches again after its scheme couldn’t be read, at no cost', async () => {
    const port = await openTree()
    await press('Find matches')
    await waitFor(() => expect(chips()).toEqual(['match']))
    const read = mocks.client
    const dropped = fakeSchemeClient()
    vi.mocked(dropped.fetch).mockRejectedValue(new Error('Failed to fetch'))
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    mocks.client = dropped
    // The pick draws the field again, now with the client that can't read.
    fireEvent.click(row('Matched'))
    expect(await screen.findByText(/taxonomy for this field couldn't be loaded/)).toBeVisible()
    expect(chips()).toEqual([])

    vi.mocked(dropped.fetch).mockImplementation((read as typeof dropped).fetch)
    await press('Try again')
    await waitFor(() => expect(chips()).toEqual(['match']))
    expect(row('Matched')).toHaveAttribute('aria-pressed', 'true')
    expect(port.chunkSearches).toHaveLength(1)
    expect(port.forwardSearches).toEqual([])
  })

  it('doesn’t suggest ranking on a scheme that can’t', async () => {
    await openTree('array', {records: uncalibrated()})
    await press('Find matches')
    await waitFor(() =>
      expect(row('Matched')).toHaveAccessibleDescription(`match. ${CHIP_TIPS.unranked}`),
    )
  })

  // #305: one tooltip, since the chip is inside the button that has it.
  it('explains a chip in its row’s tooltip, under what a click does', async () => {
    await openTree()
    await press('Find matches')
    await waitFor(() => expect(chips()).toEqual(['match']))
    await userEvent.hover(row('Matched'))
    await waitFor(
      () => expect(screen.getByText(CHIP_TIPS.match, {ignore: '[hidden]'})).toBeVisible(),
      {
        timeout: 3000,
      },
    )
    expect(screen.getByText('Add "Matched"')).toBeVisible()
  })

  // Ranking saves its scores, and the dialog reads them back as it opens.
  it('keeps what needs review when the dialog is opened again, until others score it', async () => {
    mocks.document = formDocument()
    // `k1` stands out in the text, and ranks low.
    const chunkScores = (config().chunkScores ?? []).map((s) =>
      s.concept === 'k1' ? {...s, score: 7.5} : s,
    )
    const now = Date.now()
    vi.spyOn(Date, 'now').mockReturnValue(now)
    await openTree('array', {chunkScores})
    await press('Find matches')
    await waitFor(() => expect(chips()).toEqual(['strong match', 'needs review']))
    expect(row('Unmatched')).toHaveAccessibleDescription(`needs review. ${CHIP_TIPS.mixed}`)
    // Its branch opens too.
    expect(carets()).toEqual(['true', 'true', 'true'])

    const reopen = async (scoredAt: number) => {
      const {records, runDocuments} = scored(mocks.document)
      data.runDocuments = runDocuments
      data.records = {
        schemes: records?.schemes ?? [],
        concepts: (records?.concepts ?? []).map((record) => ({
          ...record,
          scores: record.scores.map((entry) =>
            entry.doc === 'd1' ? {...entry, at: new Date(scoredAt).toISOString()} : entry,
          ),
        })),
      }
      fireEvent.click(screen.getByRole('button', {name: 'Close dialog'}))
      await browse()
      await screen.findByText('Tag recommendations are up to date.', {ignore: '[role="status"]'})
    }
    await reopen(now)
    expect(chips()).toEqual(['strong match', 'needs review'])
    // A scheme's run since has scored them all: nothing's in doubt but by its own lights.
    await reopen(now + 60_000)
    expect(chips()).toEqual(['strong match'])
  })

  // Both answer Escape: the box from its own keydown, the dialog from the window's.
  it('closes the footer’s details on Escape, and the dialog only on the next', async () => {
    const embeddingsSettings = {enabled: false, projection: null, status: 'ready'} as const
    await openTree('array', {embeddingsSettings})
    await press('Details')
    const box = () => screen.queryByRole('dialog', {name: /^Embeddings are off/, hidden: true})
    const tree = () => document.getElementById('concept-select-dialog')
    expect(box()).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    expect(box()).toBeNull()
    expect(tree()).toBeInTheDocument()
    expect(screen.getByRole('button', {name: 'Details'})).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(tree()).toBeNull())
  })

  // #306 (Andy): one button a row, Pin on what's applied and Block on a match that isn't.
  describe('pinning and blocking', () => {
    const action = (name: string) => screen.queryByRole('button', {name, hidden: true})

    it('offers Block on a match, takes its chip away, and keeps Unblock in its place', async () => {
      const port = await openTree('array', scored(mocks.document))
      await waitFor(() => expect(chips()).toEqual(['strong match']))
      expect(action('Block “Unmatched”')).toBeNull()
      const block = action('Block “Matched”') as HTMLElement
      // There for the keyboard, out of sight until its row is hovered or it has the focus.
      expect(block).toHaveStyle({opacity: 0})
      act(() => row('Matched').focus())
      // jsdom doesn't say which focus the keyboard gave: a browser does.
      const matches = block.matches.bind(block)
      vi.spyOn(block, 'matches').mockImplementation(
        (selector) => selector === ':focus-visible' || matches(selector),
      )
      await userEvent.tab()
      expect(block).toHaveFocus()
      expect(block).toHaveStyle({opacity: 1})
      fireEvent.click(block)
      expect(chips()).toEqual([])
      expect(action('Unblock “Matched”')).toHaveStyle({opacity: 1})
      // The icon says all of it (Andy): the row says only what a click does, and its match.
      expect(action('Unblock “Matched”')).toHaveAccessibleDescription(MARK_TIPS.blocked.marked)
      expect(row('Matched')).not.toHaveAccessibleDescription()
      await waitFor(() => expect(port.recordWrites).toHaveLength(1))
      fireEvent.click(action('Unblock “Matched”') as HTMLElement)
      expect(chips()).toEqual(['strong match'])
    })

    it('offers Pin once the match is applied, and keeps its chip', async () => {
      await openTree('array', scored(mocks.document))
      await waitFor(() => expect(chips()).toEqual(['strong match']))
      fireEvent.click(row('Matched'))
      await waitFor(() => expect(action('Pin “Matched”')).not.toBeNull())
      expect(action('Block “Matched”')).toBeNull()
      fireEvent.click(action('Pin “Matched”') as HTMLElement)
      expect(action('Unpin “Matched”')).toHaveStyle({opacity: 1})
      expect(chips()).toEqual(['strong match'])
      expect(action('Unpin “Matched”')).toHaveAccessibleDescription(MARK_TIPS.pinned.marked)
      expect(row('Matched')).toHaveAccessibleDescription(`strong match. ${CHIP_TIPS.strong}`)
    })

    // Andy: unpinned and left, it stayed, as though it were still set. A click leaves it the focus.
    it('hides the button again once it’s unpinned and the pointer has left', async () => {
      await openTree('array', scored(mocks.document))
      await waitFor(() => expect(chips()).toEqual(['strong match']))
      const user = userEvent.setup()
      await user.click(row('Matched'))
      await waitFor(() => expect(action('Pin “Matched”')).not.toBeNull())
      await user.click(action('Pin “Matched”') as HTMLElement)
      await user.click(action('Unpin “Matched”') as HTMLElement)
      expect(action('Pin “Matched”')).toHaveStyle({opacity: 1})
      await user.hover(row('Unmatched'))
      expect(action('Pin “Matched”')).toHaveStyle({opacity: 0})
    })

    // Andy: with no details to show, the chip and the button moved out of line with the others.
    it('holds the details button’s place on a row with none', async () => {
      const detailed = structuredClone(TREE)
      Object.assign(detailed.topConcepts[1].childConcepts?.[0] ?? {}, {definition: 'Defined.'})
      await openTree('array', {tree: detailed})
      const slots = (name: string) =>
        row(name)
          .closest('[data-ui="Flex"]')
          ?.parentElement?.querySelectorAll('[data-ui="Inline"] button')
      await waitFor(() => expect(slots('Unmatched')).toHaveLength(2))
      expect(slots('Matched')).toHaveLength(2)
      expect(slots('Matched')?.[1]).not.toBeVisible()
    })

    it('clears a block when the concept is picked, though a single reference’s dialog closes', async () => {
      const port = await openTree('reference', scored(mocks.document))
      await waitFor(() => expect(chips()).toEqual(['strong match']))
      fireEvent.click(action('Block “Matched”') as HTMLElement)
      await waitFor(() => expect(port.recordWrites).toHaveLength(1))
      fireEvent.click(row('Matched'))
      await waitFor(() => expect(port.recordWrites).toHaveLength(2))
      expect(screen.queryByRole('dialog')).toBeNull()
      await browse()
      await waitFor(() => expect(action('Pin “Matched”')).not.toBeNull())
    })
  })

  // D107: at 320px a chip and a badge beside the name left one letter of it.
  describe('in a narrow dialog', () => {
    beforeEach(installPaneObserver)
    afterEach(restorePaneObserver)

    const NARROW = AUTO_TAG_NARROW_DIALOG_WIDTH - 1
    const WIDE = AUTO_TAG_NARROW_DIALOG_WIDTH
    const chip = () => document.querySelector<HTMLElement>('[data-match-chip]')!
    const direction = (element: HTMLElement) => getComputedStyle(element).flexDirection
    const badge = () => row('Outer top concept').querySelector('[data-ui="Badge"]')

    it('sets a chip under its name, and beside it again in a wide one', async () => {
      await openTree('array', scored(mocks.document))
      await waitFor(() => expect(chip()).not.toBeNull())
      const button = row('Matched')
      reportPaneWidth(NARROW)
      expect(direction(chip().parentElement!)).toBe('column')
      reportPaneWidth(WIDE)
      expect(direction(chip().parentElement!)).toBe('row')
      expect(row('Matched')).toBe(button)
    })

    it('takes the top concept badge off, and keeps it in the row’s name', async () => {
      await openTree('array', scored(mocks.document))
      expect(badge()).not.toBeNull()
      reportPaneWidth(NARROW)
      expect(badge()).toBeNull()
      expect(row('Outer top concept')).toBeInTheDocument()
    })

    it('sets the footer’s button under its line', async () => {
      await openTree()
      await waitFor(() => expect(screen.getByRole('button', {name: 'Find matches'})).toBeEnabled())
      const footer = screen.getByTestId('document-search-action')
      expect(direction(footer)).toBe('row')
      reportPaneWidth(NARROW)
      expect(direction(footer)).toBe('column')
    })
  })
})
