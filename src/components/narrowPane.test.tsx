import {screen, within} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'

import {ReleaseContext, SchemeContext} from '../context'
import {NARROW_PANE_WIDTH} from '../core/paneLayout'
import {TaxonomyPortProvider} from '../seams/TaxonomyPortContext'
import {createFakeDataPort} from '../test/FakeDataPort'
import {installPaneObserver, reportPaneWidth, restorePaneObserver} from '../test/paneWidth'
import {renderWithUi} from '../test/renderWithUi'
import type {ConceptSchemeDocument, DocumentConcepts} from '../types'

import {Hierarchy} from './Hierarchy'
import {StatsHierarchy} from './stats/StatsHierarchy'
import {COUNT_WIDTH} from './stats/lane'
import {
  ADD_CHILD_LABEL,
  ADD_CHILD_MESSAGE,
  INSERT_CHILD_LABEL,
  INSERT_CHILD_MESSAGE,
} from './interactions/ConceptRowMenu'
import {
  CREATE_CONCEPT_LABEL,
  CREATE_TOP_CONCEPT_LABEL,
  INSERT_CONCEPT_LABEL,
  INSERT_TOP_CONCEPT_LABEL,
  MORE_ACTIONS_TOOLTIP,
} from './interactions/SchemeActionsMenu'

/**
 * What a narrow pane does to the Tree View's header.
 *
 * The threshold itself is not observable here — jsdom has no layout engine, so
 * every element in it is zero by zero — but everything downstream of it is, and
 * that is where the behaviour lives. `test/paneWidth` drives the one observer
 * the measurement comes through, and these render the real view on both sides
 * of it.
 *
 * The rule being pinned is that the two sets are **exclusive**. A control that
 * is on screen is not also in the menu: carrying it in both at one width would
 * put the same action in two places and read as two different actions.
 */

const mocks = vi.hoisted(() => ({usePaneRouter: vi.fn()}))

vi.mock('sanity/structure', async (importOriginal) => ({
  ...(await importOriginal<typeof import('sanity/structure')>()),
  usePaneRouter: mocks.usePaneRouter,
}))

beforeEach(() => {
  vi.clearAllMocks()
  mocks.usePaneRouter.mockReturnValue({routerPanesState: [[{id: 'scheme-1'}]], groupIndex: 0})
  installPaneObserver()
})

afterEach(restorePaneObserver)

const scheme = {
  displayed: {_id: 'scheme-1', _type: 'skosConceptScheme', title: 'Subjects'},
} as unknown as ConceptSchemeDocument

/** A branch, so the header draws its Collapse | Expand pair. */
const TREE: DocumentConcepts = {
  topConcepts: [
    {
      id: 'animals',
      prefLabel: 'Animals',
      childConcepts: [{id: 'birds', prefLabel: 'Birds', level: 1}],
    },
  ],
  concepts: [{id: 'birds', prefLabel: 'Birds', isOrphan: false}],
}

function renderHierarchy() {
  return renderWithUi(
    <TaxonomyPortProvider port={createFakeDataPort({tree: TREE})}>
      <SchemeContext.Provider value={scheme}>
        <ReleaseContext.Provider value={undefined}>
          <Hierarchy inputComponent={false} />
        </ReleaseContext.Provider>
      </SchemeContext.Provider>
    </TaxonomyPortProvider>,
  )
}

/**
 * Open the header's overflow menu and read its items, top to bottom.
 *
 * Waits on an item that is in the menu at every width rather than on the menu
 * element: `@sanity/ui` portals its popover and leaves it out of the
 * accessibility tree until it has been positioned, which jsdom never does, so
 * `findByRole('menu')` waits forever. The items themselves are in the document
 * as soon as it opens.
 */
async function schemeMenuItems(user: ReturnType<typeof userEvent.setup>): Promise<string[]> {
  await user.click(screen.getByRole('button', {name: MORE_ACTIONS_TOOLTIP}))
  await screen.findByText(INSERT_CONCEPT_LABEL)

  return [...document.querySelectorAll('[data-ui="MenuItem"]')].map((item) =>
    (item.textContent ?? '').trim(),
  )
}

const WIDE = NARROW_PANE_WIDTH + 200
const NARROW = NARROW_PANE_WIDTH - 200

describe('the Tree View header, in a wide pane', () => {
  it('offers both creates as buttons', () => {
    renderHierarchy()
    reportPaneWidth(WIDE)

    expect(screen.getByRole('button', {name: /top concept of this scheme/i})).toBeInTheDocument()
    expect(screen.getByRole('button', {name: /add a new concept to this scheme/i})).toBeVisible()
  })

  it('keeps them out of the menu', async () => {
    const user = userEvent.setup()
    renderHierarchy()
    reportPaneWidth(WIDE)

    expect(await schemeMenuItems(user)).toEqual([INSERT_TOP_CONCEPT_LABEL, INSERT_CONCEPT_LABEL])
  })
})

describe('the Tree View header, in a narrow pane', () => {
  it('takes both create buttons off the header', () => {
    renderHierarchy()
    reportPaneWidth(NARROW)

    expect(screen.queryByRole('button', {name: /top concept of this scheme/i})).toBeNull()
    expect(screen.queryByRole('button', {name: /add a new concept to this scheme/i})).toBeNull()
  })

  it('puts them at the top of the menu, above the two inserts', async () => {
    const user = userEvent.setup()
    renderHierarchy()
    reportPaneWidth(NARROW)

    expect(await schemeMenuItems(user)).toEqual([
      CREATE_TOP_CONCEPT_LABEL,
      CREATE_CONCEPT_LABEL,
      INSERT_TOP_CONCEPT_LABEL,
      INSERT_CONCEPT_LABEL,
    ])
  })

  // The header's own controls. Whatever else goes, these stay side by side —
  // they used to break across lines, taking the `|` with them.
  it('keeps Collapse and Expand', () => {
    renderHierarchy()
    reportPaneWidth(NARROW)

    expect(screen.getByRole('button', {name: 'Collapse'})).toBeVisible()
    expect(screen.getByRole('button', {name: 'Expand'})).toBeVisible()
  })
})

// A pane an editor drags in and back out, which is the case a media query
// cannot see: the window never changes size.
describe('the Tree View header, as the pane is dragged', () => {
  it('moves the creates between the header and the menu', async () => {
    const user = userEvent.setup()
    renderHierarchy()

    reportPaneWidth(WIDE)
    expect(screen.getByRole('button', {name: /top concept of this scheme/i})).toBeInTheDocument()

    reportPaneWidth(NARROW)
    expect(screen.queryByRole('button', {name: /top concept of this scheme/i})).toBeNull()
    expect(await schemeMenuItems(user)).toContain(CREATE_TOP_CONCEPT_LABEL)
  })
})

/** A row's own trailing controls. Rows nested beneath it sit outside this. */
function rowActions(label: string): HTMLElement {
  const row = screen.getByRole('button', {name: new RegExp(`^${label}`)}).closest('.open')!
  const line = row.querySelector(':scope > [data-ui="Card"]')!
  return line.querySelector('[data-ui="Inline"]') as HTMLElement
}

/** Open a row's overflow menu and read its items, top to bottom. */
async function rowMenuItems(
  user: ReturnType<typeof userEvent.setup>,
  label: string,
): Promise<string[]> {
  await user.click(screen.getByRole('button', {name: `More actions for ${label}`}))
  await screen.findByText('Remove from scheme')

  return [...document.querySelectorAll('[data-ui="MenuItem"]')].map((item) =>
    (item.textContent ?? '').trim(),
  )
}

describe('a concept row, in a wide pane', () => {
  it('offers both adds as buttons on the row', () => {
    renderHierarchy()
    reportPaneWidth(WIDE)

    const actions = within(rowActions('Animals'))
    expect(actions.getByRole('button', {name: ADD_CHILD_MESSAGE})).toBeInTheDocument()
    expect(actions.getByRole('button', {name: INSERT_CHILD_MESSAGE})).toBeInTheDocument()
  })

  it('keeps them out of the row menu', async () => {
    const user = userEvent.setup()
    renderHierarchy()
    reportPaneWidth(WIDE)

    const items = await rowMenuItems(user, 'Animals')
    expect(items).not.toContain(ADD_CHILD_LABEL)
    expect(items).not.toContain(INSERT_CHILD_LABEL)
  })
})

describe('a concept row, in a narrow pane', () => {
  it('takes both adds off the row', () => {
    renderHierarchy()
    reportPaneWidth(NARROW)

    expect(screen.queryByRole('button', {name: ADD_CHILD_MESSAGE})).toBeNull()
    expect(screen.queryByRole('button', {name: INSERT_CHILD_MESSAGE})).toBeNull()
  })

  it('puts them at the top of the row menu', async () => {
    const user = userEvent.setup()
    renderHierarchy()
    reportPaneWidth(NARROW)

    const items = await rowMenuItems(user, 'Animals')
    expect(items.slice(0, 2)).toEqual([ADD_CHILD_LABEL, INSERT_CHILD_LABEL])
    // And the row's own commands still follow them.
    expect(items).toContain('Remove from scheme')
  })

  // Every row keeps its menu, so the trailing group goes from four controls to
  // one. Asserted as a count rather than by name: what matters is that nothing
  // but the menu is left holding width the pane does not have.
  it('leaves the menu as the row’s only trailing control', () => {
    renderHierarchy()
    reportPaneWidth(NARROW)

    expect(rowActions('Animals').querySelectorAll('button')).toHaveLength(1)
  })
})

/**
 * A branch reaching the depth cap. The row at level 5 has children that are
 * fetched and never rendered, so it trades its two adds for a notice saying so.
 */
const DEEP_TREE: DocumentConcepts = {
  topConcepts: [
    {
      id: 'l0',
      prefLabel: 'Level Zero',
      childConcepts: [
        {
          id: 'l1',
          prefLabel: 'Level One',
          level: 1,
          childConcepts: [
            {
              id: 'l2',
              prefLabel: 'Level Two',
              level: 2,
              childConcepts: [
                {
                  id: 'l3',
                  prefLabel: 'Level Three',
                  level: 3,
                  childConcepts: [
                    {
                      id: 'l4',
                      prefLabel: 'Level Four',
                      level: 4,
                      childConcepts: [
                        {
                          id: 'l5',
                          prefLabel: 'Level Five',
                          level: 5,
                          childConcepts: [{id: 'l6', prefLabel: 'Unlisted', level: 6}],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
  concepts: [{id: 'l1', prefLabel: 'Level One', isOrphan: false}],
}

function renderDeepHierarchy() {
  return renderWithUi(
    <TaxonomyPortProvider port={createFakeDataPort({tree: DEEP_TREE})}>
      <SchemeContext.Provider value={scheme}>
        <ReleaseContext.Provider value={undefined}>
          <Hierarchy inputComponent={false} />
        </ReleaseContext.Provider>
      </SchemeContext.Provider>
    </TaxonomyPortProvider>,
  )
}

const notice = (actions: HTMLElement) => actions.querySelector('[data-sanity-icon="error-outline"]')
const placeholder = (actions: HTMLElement) => actions.querySelector('button[aria-hidden="true"]')

describe('a row at the depth cap', () => {
  it('squares its notice against other rows in a wide pane', () => {
    renderDeepHierarchy()
    reportPaneWidth(WIDE)

    const actions = rowActions('Level Five')
    expect(notice(actions)).toBeInTheDocument()
    // The hidden add that keeps this row's menu under every other row's.
    expect(placeholder(actions)).toBeInTheDocument()
  })

  // With the adds gone there is nothing left to square, so the notice simply
  // takes a slot and this row's status markers sit out of line with the rest.
  // That is the intent: it is an error, and it should not blend in.
  it('keeps the notice and drops the placeholder in a narrow pane', () => {
    renderDeepHierarchy()
    reportPaneWidth(NARROW)

    const actions = rowActions('Level Five')
    expect(notice(actions)).toBeInTheDocument()
    expect(placeholder(actions)).toBeNull()
    // The notice and the menu, and nothing else.
    expect(actions.querySelectorAll('button')).toHaveLength(2)
  })
})

function renderStats() {
  return renderWithUi(
    <TaxonomyPortProvider port={createFakeDataPort({tree: TREE, usage: {animals: 0, birds: 3}})}>
      <SchemeContext.Provider value={scheme}>
        <ReleaseContext.Provider value={undefined}>
          <StatsHierarchy />
        </ReleaseContext.Provider>
      </SchemeContext.Provider>
    </TaxonomyPortProvider>,
  )
}

const bars = () => document.querySelectorAll('[data-taxonomy-usage-bar]')

describe('the governance view, in a wide pane', () => {
  it('draws a bar beside every count', () => {
    renderStats()
    reportPaneWidth(WIDE)

    expect(bars().length).toBeGreaterThan(0)
  })
})

describe('the governance view, in a narrow pane', () => {
  // The bar asks for 200px that nothing else in the plugin does, and the
  // number beside it already says the same thing.
  it('drops the bars and keeps the counts', () => {
    renderStats()
    reportPaneWidth(NARROW)

    expect(bars()).toHaveLength(0)
    expect(screen.getByText('3')).toBeInTheDocument()
  })

  it('lets the count hug its digits instead of holding the column open', () => {
    renderStats()

    // `getByText` lands on the span inside; the width is declared on the
    // `Text` element around it.
    const count = () => screen.getByText('3').closest('[data-ui="Text"]') as HTMLElement

    reportPaneWidth(WIDE)
    expect(count().style.width).toBe(`${COUNT_WIDTH}px`)

    reportPaneWidth(NARROW)
    expect(count().style.width).toBe('')
  })

  it('keeps the column label and the collapse controls', () => {
    renderStats()
    reportPaneWidth(NARROW)

    expect(screen.getByText('Tagged Resources')).toBeInTheDocument()
    expect(screen.getByRole('button', {name: 'Collapse'})).toBeInTheDocument()
    expect(screen.getByRole('button', {name: 'Expand'})).toBeInTheDocument()
  })
})
