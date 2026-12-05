import {screen, within} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {beforeEach, describe, expect, it, vi} from 'vitest'

import {ReleaseContext, SchemeContext} from '../context'
import {TaxonomyPortProvider} from '../seams/TaxonomyPortContext'
import {createFakeDataPort} from '../test/FakeDataPort'
import {renderWithUi} from '../test/renderWithUi'
import type {ConceptSchemeDocument, DocumentConcepts} from '../types'

import {Hierarchy} from './Hierarchy'

const mocks = vi.hoisted(() => ({usePaneRouter: vi.fn()}))

vi.mock('sanity/structure', async (importOriginal) => ({
  ...(await importOriginal<typeof import('sanity/structure')>()),
  usePaneRouter: mocks.usePaneRouter,
}))

beforeEach(() => {
  vi.clearAllMocks()
  mocks.usePaneRouter.mockReturnValue({routerPanesState: [[{id: 'scheme-1'}]], groupIndex: 0})
})

const scheme = {
  displayed: {_id: 'scheme-1', _type: 'skosConceptScheme', title: 'Test Scheme'},
} as unknown as ConceptSchemeDocument

/**
 * Animals ─┬─ Birds ── Falcons
 *          └─ Mammals
 */
const tree = (): DocumentConcepts => ({
  topConcepts: [
    {
      id: 'animals',
      prefLabel: 'Animals',
      childConcepts: [
        {
          id: 'birds',
          prefLabel: 'Birds',
          level: 1,
          childConcepts: [{id: 'falcons', prefLabel: 'Falcons', level: 2}],
        },
        {id: 'mammals', prefLabel: 'Mammals', level: 1},
      ],
    },
  ],
  concepts: [],
})

function renderHierarchy(
  port: ReturnType<typeof createFakeDataPort>,
  releaseContext: string | undefined = undefined,
  schemeDocument: ConceptSchemeDocument = scheme,
) {
  return renderWithUi(
    <TaxonomyPortProvider port={port}>
      <SchemeContext.Provider value={schemeDocument}>
        <ReleaseContext.Provider value={releaseContext}>
          <Hierarchy inputComponent={false} />
        </ReleaseContext.Provider>
      </SchemeContext.Provider>
    </TaxonomyPortProvider>,
  )
}

/** Open the row menu for a concept and choose Move to…, returning the dialog. */
async function openMoveDialog(user: ReturnType<typeof userEvent.setup>, label: string) {
  await user.click(screen.getByRole('button', {name: `More actions for ${label}`}))
  await user.click(await screen.findByText('Move to…'))
  return screen.getByRole('dialog')
}

/**
 * A menu's items are not in the DOM until it is opened, and once opened they sit
 * in a container @sanity/ui leaves hidden without a layout engine to position
 * against. So presence after opening is the signal here, not visibility.
 */
async function openRowMenu(user: ReturnType<typeof userEvent.setup>, label: string) {
  await user.click(screen.getByRole('button', {name: `More actions for ${label}`}))
}

describe('the move command, where it is offered', () => {
  it('offers a move on a nested concept', () => {
    renderHierarchy(createFakeDataPort({tree: tree()}))
    expect(screen.getByRole('button', {name: 'More actions for Falcons'})).toBeInTheDocument()
  })

  it('gives a top concept a menu, but no move — it has no broader term to leave', async () => {
    const user = userEvent.setup()
    renderHierarchy(createFakeDataPort({tree: tree()}))

    await openRowMenu(user, 'Animals')
    expect(await screen.findByText('Remove from scheme')).toBeInTheDocument()
    expect(screen.queryByText('Move to…')).not.toBeInTheDocument()
  })

  it('does not offer one in the published perspective', () => {
    renderHierarchy(createFakeDataPort({tree: tree()}), 'published')
    expect(screen.queryByRole('button', {name: 'More actions for Falcons'})).not.toBeInTheDocument()
  })

  it('offers move inside a release, which the edit action can now target', async () => {
    // `EditAction` names a release version through `versionId`, creating it
    // from the published document — so a move is no longer drafts-only.
    const user = userEvent.setup()
    renderHierarchy(createFakeDataPort({tree: tree()}), 'rSummerDrop')

    await openRowMenu(user, 'Falcons')
    expect(await screen.findByText('Remove from scheme')).toBeInTheDocument()
    expect(screen.getByText('Move to…')).toBeInTheDocument()
  })
})

describe('the move command, choosing a destination', () => {
  // The picker's tree is rendered inside the Tree View, so it inherits the
  // version status the Tree View provides. It is an input tree all the same,
  // and draws no markers. Most of its rows are select links, which never
  // would; a concept with no label gets the detail link instead, and that one
  // would, but for the row's own input-tree gate.
  it('draws no version markers in the picker, which sits inside the Tree View', async () => {
    const user = userEvent.setup()
    const withUnlabelled = tree()
    withUnlabelled.topConcepts[0].childConcepts![1].childConcepts = [
      {id: 'unnamed', prefLabel: '', level: 2, _originalId: 'drafts.unnamed'},
    ]
    const port = createFakeDataPort({
      tree: withUnlabelled,
      conceptVersions: {unnamed: {draft: {updatedAt: '2020-11-17T12:00:00Z'}}},
    })
    renderHierarchy(port)

    const dialog = await openMoveDialog(user, 'Falcons')

    expect(within(dialog).getByText('[new concept]')).toBeInTheDocument()
    expect(within(dialog).queryAllByRole('img')).toEqual([])
  })

  it('routes a chosen destination through the port as a move plan', async () => {
    const user = userEvent.setup()
    const port = createFakeDataPort({tree: tree()})
    renderHierarchy(port)

    const dialog = await openMoveDialog(user, 'Falcons')
    await user.click(within(dialog).getByRole('button', {name: /^Mammals/}))

    expect(port.appliedPlans).toHaveLength(1)
    expect(port.appliedPlans[0]).toMatchObject({
      kind: 'move',
      concept: {publishedId: 'falcons'},
      unsetBroader: 'broader[_ref=="birds"]',
      insertBroader: {_ref: 'mammals', _type: 'reference'},
    })
  })

  it('targets the release version of the concept when the scheme is open in one', async () => {
    // The affordance showing is not the point — this is the write that used to
    // be refused, and the document it now names.
    const user = userEvent.setup()
    const port = createFakeDataPort({tree: tree()})
    // The scheme keeps its published id, as Studio displays one with no version
    // in the selected release yet: the release has to come from the perspective
    // (#173).
    renderHierarchy(port, 'rSummerDrop')

    const dialog = await openMoveDialog(user, 'Falcons')
    await user.click(within(dialog).getByRole('button', {name: /^Mammals/}))

    expect(port.appliedPlans).toHaveLength(1)
    expect(port.appliedPlans[0]).toMatchObject({
      kind: 'move',
      concept: {publishedId: 'falcons', targetId: 'versions.rSummerDrop.falcons'},
      insertBroader: {_ref: 'mammals'},
    })
  })

  it('re-parents the tree optimistically, before the listener catches up', async () => {
    const user = userEvent.setup()
    // The fake's watch data stays static, standing in for the refetch lag, so
    // anything that moves on screen moved because of the optimistic layer.
    renderHierarchy(createFakeDataPort({tree: tree()}))

    const dialog = await openMoveDialog(user, 'Falcons')
    await user.click(within(dialog).getByRole('button', {name: /^Mammals/}))

    const mammalsRow = screen.getByRole('button', {name: /^Mammals/}).closest('.open')
    expect(mammalsRow).toContainElement(screen.getByRole('button', {name: /^Falcons/}))
  })

  it('explains a destination the hierarchy cannot take, and applies nothing', async () => {
    const user = userEvent.setup()
    const port = createFakeDataPort({tree: tree()})
    renderHierarchy(port)

    const dialog = await openMoveDialog(user, 'Falcons')
    // Birds is where Falcons already sits.
    await user.click(within(dialog).getByRole('button', {name: /^Birds/}))

    expect(await within(dialog).findByText('This concept is already here.')).toBeVisible()
    expect(port.appliedPlans).toHaveLength(0)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('refuses a concept dropped onto itself', async () => {
    const user = userEvent.setup()
    const port = createFakeDataPort({tree: tree()})
    renderHierarchy(port)

    const dialog = await openMoveDialog(user, 'Falcons')
    await user.click(within(dialog).getByRole('button', {name: /^Falcons/}))

    expect(
      await within(dialog).findByText('A concept cannot be its own broader term.'),
    ).toBeVisible()
    expect(port.appliedPlans).toHaveLength(0)
  })

  it('drops the broader term when asked, with nothing to insert', async () => {
    const user = userEvent.setup()
    const port = createFakeDataPort({tree: tree()})
    renderHierarchy(port)

    const dialog = await openMoveDialog(user, 'Falcons')
    await user.click(within(dialog).getByRole('button', {name: /as a broader term/}))

    expect(port.appliedPlans[0]).toMatchObject({
      kind: 'move',
      unsetBroader: 'broader[_ref=="birds"]',
      insertBroader: null,
    })
  })
})

/** The same scheme, plus an orphan: a member with no broader term in the scheme. */
const treeWithOrphan = (): DocumentConcepts => ({
  ...tree(),
  concepts: [{id: 'unfiled', prefLabel: 'Unfiled', level: 0, isOrphan: true}],
})

describe('the move command, for an orphan', () => {
  it('offers a move, so an orphan can be brought into the hierarchy', () => {
    renderHierarchy(createFakeDataPort({tree: treeWithOrphan()}))
    expect(screen.getByRole('button', {name: 'More actions for Unfiled'})).toBeInTheDocument()
  })

  it('routes the new broader term through the port with nothing to unset', async () => {
    const user = userEvent.setup()
    const port = createFakeDataPort({tree: treeWithOrphan()})
    renderHierarchy(port)

    const dialog = await openMoveDialog(user, 'Unfiled')
    await user.click(within(dialog).getByRole('button', {name: /^Mammals/}))

    expect(port.appliedPlans).toHaveLength(1)
    expect(port.appliedPlans[0]).toMatchObject({
      kind: 'move',
      concept: {publishedId: 'unfiled'},
      unsetBroader: null,
      insertBroader: {_ref: 'mammals', _type: 'reference'},
    })
  })

  it('takes the orphan out of the root list optimistically', async () => {
    const user = userEvent.setup()
    renderHierarchy(createFakeDataPort({tree: treeWithOrphan()}))

    const dialog = await openMoveDialog(user, 'Unfiled')
    await user.click(within(dialog).getByRole('button', {name: /^Mammals/}))

    // One rendering left, and it is nested rather than at the root.
    const occurrences = screen.getAllByRole('button', {name: /^Unfiled/})
    expect(occurrences).toHaveLength(1)
    expect(screen.getByRole('button', {name: /^Mammals/}).closest('.open')).toContainElement(
      occurrences[0],
    )
  })

  it('offers no way to drop a broader term the orphan does not have', async () => {
    const user = userEvent.setup()
    renderHierarchy(createFakeDataPort({tree: treeWithOrphan()}))

    const dialog = await openMoveDialog(user, 'Unfiled')
    expect(
      within(dialog).queryByRole('button', {name: /as a broader term/}),
    ).not.toBeInTheDocument()
  })
})

/**
 * The handle is aria-hidden on purpose — dragging is a pointer accelerator and
 * the row menu is the accessible path — so it is found by its icon rather than
 * by role. The gesture itself needs layout, which jsdom has none of; what is
 * worth pinning is which rows can be grabbed, and when the grip shows itself.
 */
const rowOf = (label: string) =>
  screen.getByRole('button', {name: new RegExp(`^${label}`)}).closest('.open') as HTMLElement

/** A row's own line. Rows nested beneath it sit outside this element. */
const lineOf = (row: HTMLElement) => row.querySelector(':scope > [data-ui="Card"]') as HTMLElement

const handleIn = (row: HTMLElement) =>
  lineOf(row).querySelector('[data-sanity-icon="drag-handle"]')?.closest('button') ?? null

describe('the drag handle, where it is offered', () => {
  it('reveals a grip on a nested concept and on an orphan when the row is hovered', async () => {
    const user = userEvent.setup()
    renderHierarchy(createFakeDataPort({tree: treeWithOrphan()}))

    for (const label of ['Birds', 'Falcons', 'Mammals', 'Unfiled']) {
      const row = rowOf(label)
      const handle = handleIn(row)!
      expect(handle).not.toBeVisible()
      await user.hover(lineOf(row))
      expect(handle).toBeVisible()
    }
  })

  it('leaves the edge flush when nothing in the scheme can be dragged', () => {
    // Top concepts and nothing else: no row here has a broader term to take or
    // to change, so a reserved column would be dead space on every one of them.
    renderHierarchy(
      createFakeDataPort({
        tree: {
          topConcepts: [
            {id: 'animals', prefLabel: 'Animals'},
            {id: 'plants', prefLabel: 'Plants'},
          ],
          concepts: [],
        },
      }),
    )
    expect(handleIn(rowOf('Animals'))).toBeNull()
  })

  // A top concept wants a caret and never a grip, so a root of them is one
  // slot wide and the tree sits flush against the edge of its pane. The rows a
  // level deeper do want a grip, and get their own column for it — which is
  // the column this row's caret is in, since their level steps in by none.
  it('draws no grip column at a root of top concepts that have children', () => {
    renderHierarchy(createFakeDataPort({tree: tree()}))

    expect(handleIn(rowOf('Animals'))).toBeNull()
    expect(handleIn(rowOf('Birds'))).toBeInTheDocument()
  })

  // A root of top concepts with children beside a childless orphan: one row
  // wants a caret, another wants a grip, neither wants both. So the level is
  // one slot wide and the two controls share its column, rather than reserving
  // one each and leaving a strip down the left that nothing can ever draw in.
  it('shares one column between a top concept’s caret and an orphan’s grip', () => {
    renderHierarchy(createFakeDataPort({tree: treeWithOrphan()}))

    expect(handleIn(rowOf('Animals'))).toBeNull()
    expect(handleIn(rowOf('Unfiled'))).toBeInTheDocument()
    // Nothing pads the orphan out: the grip is the whole of the root's width.
    expect(lineOf(rowOf('Unfiled')).querySelectorAll('[data-taxonomy-slot="spacer"]')).toHaveLength(
      0,
    )
  })

  // The slot stays, the grip never arrives. Toggling the perspective should not
  // slide the tree sideways, so the published view holds open whatever the
  // drafts view would draw — and reveals none of it, since nothing there moves.
  it('holds the slots open in the published perspective, and reveals none of them', async () => {
    const user = userEvent.setup()
    renderHierarchy(createFakeDataPort({tree: treeWithOrphan()}), 'published')

    for (const label of ['Birds', 'Falcons', 'Unfiled']) {
      const row = rowOf(label)
      const handle = handleIn(row)!
      expect(handle).toBeInTheDocument()
      await user.hover(lineOf(row))
      expect(handle).not.toBeVisible()
    }
  })

  it('offers them inside a release, where dragging now reaches the version', () => {
    const {container} = renderHierarchy(createFakeDataPort({tree: treeWithOrphan()}), 'rSummerDrop')
    expect(container.querySelectorAll('[data-sanity-icon="drag-handle"]').length).toBeGreaterThan(0)
  })
})

describe('the drag handle, when it shows itself', () => {
  it('holds the space open so the label does not shift when it appears', () => {
    renderHierarchy(createFakeDataPort({tree: tree()}))
    // Hidden by visibility rather than removed, so it still occupies its slot.
    const handle = handleIn(rowOf('Falcons'))!
    expect(handle).toBeInTheDocument()
    expect(handle.style.visibility).toBe('hidden')
  })
})

describe('the row menu, across the kinds of row', () => {
  it.each(['Unfiled', 'Falcons'])('offers both commands on %s', async (label) => {
    const user = userEvent.setup()
    renderHierarchy(createFakeDataPort({tree: treeWithOrphan()}))

    await openRowMenu(user, label)
    expect(await screen.findByText('Move to…')).toBeInTheDocument()
    expect(screen.getByText('Remove from scheme')).toBeInTheDocument()
  })

  it('offers no menu at all in the published perspective', () => {
    renderHierarchy(createFakeDataPort({tree: treeWithOrphan()}), 'published')
    expect(screen.queryByRole('button', {name: /^More actions/})).not.toBeInTheDocument()
  })
})
