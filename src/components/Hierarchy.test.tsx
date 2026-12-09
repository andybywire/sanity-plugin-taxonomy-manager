import {screen, waitFor} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {beforeEach, describe, expect, it, vi} from 'vitest'

import {ReleaseContext, SchemeContext} from '../context'
import {TaxonomyPortProvider} from '../seams/TaxonomyPortContext'
import {createFakeDataPort} from '../test/FakeDataPort'
import {renderWithUi} from '../test/renderWithUi'
import {NEW_CONCEPT_TEMPLATE_ID} from '../core/newConcept'
import type {ReleaseSummary} from '../core/releases'
import type {ConceptSchemeDocument, DocumentConcepts} from '../types'

import {Hierarchy} from './Hierarchy'

// Concept links + new-pane navigation read Studio's pane router, which isn't
// present in jsdom. Stub it — navigation isn't what these tests exercise, but
// the pane open beside the tree drives which row is marked current.
const mocks = vi.hoisted(() => ({usePaneRouter: vi.fn()}))

vi.mock('sanity/structure', async (importOriginal) => ({
  ...(await importOriginal<typeof import('sanity/structure')>()),
  usePaneRouter: mocks.usePaneRouter,
}))

/*
 * Finding things without naming them.
 *
 * Every control in the tree is an icon button or an icon menu item, so the icon
 * is the stable handle: wording is a product decision and changing it should
 * not turn the suite red. Where two controls share an icon — the scheme menu's
 * two inserts — position is used instead. Concept labels like "Animals" are
 * fixture data rather than UI copy, so matching on those is fine.
 */

/** Every button inside the currently open menu, in render order. */
function openMenuItems(): HTMLElement[] {
  const menu = document.querySelector('[data-ui="Menu"]')
  return [...(menu?.querySelectorAll('button') ?? [])] as HTMLElement[]
}

/** The open menu's item carrying this icon, or null when it is not offered. */
function menuItem(icon: string): HTMLElement | null {
  return openMenuItems().find((item) => item.querySelector(`[data-sanity-icon="${icon}"]`)) ?? null
}

/** The row card for a concept, found by its label button. */
function rowCard(label: string): HTMLElement {
  const link = screen.getByRole('button', {name: new RegExp(`^${label}`)})
  const card = link.closest('[data-ui="Card"]')
  if (!card) throw new Error(`No row card found for ${label}`)
  return card as HTMLElement
}

/** A row's button carrying this icon, or null when the row does not offer it. */
function rowButton(label: string, icon: string): HTMLElement | null {
  const el = rowCard(label).querySelector(`[data-sanity-icon="${icon}"]`)
  return (el?.closest('button') as HTMLElement) ?? null
}

/** The overflow menu above the tree, which acts on the scheme rather than a row. */
function schemeMenuButton(): HTMLElement {
  // By id: the header sits inside Cards of its own, so "not in a row card" does
  // not tell this apart from a row's menu.
  const button = document.querySelector('#scheme-actions-button')
  if (!button) throw new Error('No scheme actions menu found')
  return button as HTMLElement
}

/** Icons the tree's menu items and controls are identified by. */
const ICON = {
  menu: 'ellipsis-horizontal',
  promote: 'arrow-up',
  demote: 'arrow-down',
  move: 'arrow-right',
  remove: 'remove-circle',
  insert: 'insert-below',
  add: 'add-circle',
} as const

/** Tree pane at index 0, so the concept pane — if any — is the group at index 1. */
function panes(openId?: string) {
  return {
    routerPanesState: openId ? [[{id: 'scheme-1'}], [{id: openId}]] : [[{id: 'scheme-1'}]],
    groupIndex: 0,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.usePaneRouter.mockReturnValue(panes())
})

const scheme = {
  displayed: {_id: 'scheme-1', _type: 'skosConceptScheme', title: 'Test Scheme'},
} as unknown as ConceptSchemeDocument

/**
 * A scheme that lists a top concept. The default fixture above has no
 * `topConcepts`, which silently switches the orphan badge off — `ConceptRow`
 * reads the scheme document, not the tree, to decide whether "orphan" means
 * anything in this scheme.
 */
const schemeWithTopConcepts = {
  displayed: {
    _id: 'scheme-1',
    _type: 'skosConceptScheme',
    title: 'Test Scheme',
    topConcepts: [{_key: 'k1', _ref: 'top-1', _type: 'reference'}],
  },
} as unknown as ConceptSchemeDocument

function renderHierarchy(
  port: ReturnType<typeof createFakeDataPort>,
  releaseContext: string | undefined = undefined,
  inputComponent = false,
  schemeDocument: ConceptSchemeDocument = scheme,
) {
  return renderWithUi(
    <TaxonomyPortProvider port={port}>
      <SchemeContext.Provider value={schemeDocument}>
        <ReleaseContext.Provider value={releaseContext}>
          <Hierarchy inputComponent={inputComponent} />
        </ReleaseContext.Provider>
      </SchemeContext.Provider>
    </TaxonomyPortProvider>,
  )
}

/** The publication marker group on a row, or null when the row shows none. */
function markersFor(label: string) {
  // Inside the label button, where the row draws them — not anywhere in the
  // row. The button's tooltip is a sibling of it, and `@sanity/ui` renders
  // tooltip content ahead of time into a hidden `<Activity>`, so the row also
  // holds the tooltip's own per-version markers, out of sight.
  const link = screen.getByRole('button', {name: new RegExp(`^${label}`)})
  return link.querySelector('[role="img"]')
}

/** The glyphs inside that group, in render order. */
function markerGlyphs(label: string) {
  const group = markersFor(label)
  return [...(group?.querySelectorAll('[data-sanity-icon]') ?? [])].map((el) =>
    el.getAttribute('data-sanity-icon'),
  )
}

/** Removing a concept lives in the row's overflow menu, not on the row itself. */
async function removeViaMenu(label: string) {
  const user = userEvent.setup()
  await user.click(rowButton(label, ICON.menu)!)
  await user.click(menuItem(ICON.remove)!)
}

describe('Hierarchy (trunk watch seam)', () => {
  it('watches the trunk tree with the document id and perspective', () => {
    const port = createFakeDataPort({loading: true})
    renderHierarchy(port)

    expect(document.querySelector('[data-ui="Spinner"]')).not.toBeNull()
    expect(port.lastWatchParams).toEqual({
      mode: 'trunk',
      documentId: 'scheme-1',
      perspective: undefined,
    })
  })

  it('renders the concepts delivered by the port', () => {
    const tree: DocumentConcepts = {
      topConcepts: [{id: 'concept-1', prefLabel: 'Animals'}],
      concepts: [],
    }
    renderHierarchy(createFakeDataPort({tree}))

    expect(screen.getByRole('button', {name: /^Animals/})).toBeInTheDocument()
  })

  it('routes a concept removal through the port as a remove plan', async () => {
    const tree: DocumentConcepts = {
      topConcepts: [{id: 'concept-1', prefLabel: 'Animals'}],
      concepts: [],
    }
    const port = createFakeDataPort({tree})
    renderHierarchy(port)

    await removeViaMenu('Animals')

    expect(port.appliedPlans).toHaveLength(1)
    expect(port.appliedPlans[0]).toMatchObject({
      kind: 'remove',
      unsetPaths: ['topConcepts[_ref=="concept-1"]'],
    })
  })

  it('optimistically removes the concept from the tree before the listener catches up', async () => {
    // The fake's watch data stays static, standing in for the listener's refetch lag.
    const tree: DocumentConcepts = {
      topConcepts: [{id: 'concept-1', prefLabel: 'Animals'}],
      concepts: [],
    }
    renderHierarchy(createFakeDataPort({tree}))

    expect(screen.getByRole('button', {name: /^Animals/})).toBeInTheDocument()
    await removeViaMenu('Animals')
    expect(screen.queryByRole('button', {name: /^Animals/})).not.toBeInTheDocument()
  })

  it('marks only the concept open in the pane to the right', () => {
    mocks.usePaneRouter.mockReturnValue(panes('concept-2'))
    const tree: DocumentConcepts = {
      topConcepts: [
        {id: 'concept-1', prefLabel: 'Animals'},
        {id: 'concept-2', prefLabel: 'Minerals'},
      ],
      concepts: [],
    }
    renderHierarchy(createFakeDataPort({tree}))

    expect(screen.getByRole('button', {name: /^Minerals/})).toHaveAttribute('aria-current', 'true')
    expect(screen.getByRole('button', {name: /^Animals/})).not.toHaveAttribute('aria-current')
  })

  it('marks every occurrence of a concept with more than one broader term', () => {
    mocks.usePaneRouter.mockReturnValue(panes('concept-3'))
    const tree: DocumentConcepts = {
      topConcepts: [
        {
          id: 'concept-1',
          prefLabel: 'Animals',
          childConcepts: [{id: 'concept-3', prefLabel: 'Carbon', level: 1}],
        },
        {
          id: 'concept-2',
          prefLabel: 'Minerals',
          childConcepts: [{id: 'concept-3', prefLabel: 'Carbon', level: 1}],
        },
      ],
      concepts: [],
    }
    renderHierarchy(createFakeDataPort({tree}))

    const occurrences = screen.getAllByRole('button', {name: /^Carbon/})
    expect(occurrences).toHaveLength(2)
    occurrences.forEach((row) => expect(row).toHaveAttribute('aria-current', 'true'))
  })
})

describe('Hierarchy (version markers)', () => {
  /** A scheme of one concept, whose `_originalId` is what the perspective read. */
  function treeOf(originalId: string): DocumentConcepts {
    return {
      topConcepts: [{id: 'concept-1', prefLabel: 'Animals', _originalId: originalId}],
      concepts: [],
    }
  }

  // Years back, so every date reads as a date whatever day the suite runs.
  const PUBLISHED = {createdAt: '2019-01-01T12:00:00Z', updatedAt: '2020-11-17T12:00:00Z'}
  const DRAFT = {createdAt: '2020-12-01T12:00:00Z', updatedAt: '2021-02-08T12:00:00Z'}
  const inRelease = (release: string) => ({
    release,
    createdAt: '2019-01-01T12:00:00Z',
    updatedAt: '2021-03-01T12:00:00Z',
  })
  const release = (
    name: string,
    releaseType: ReleaseSummary['releaseType'],
    title: string,
  ): ReleaseSummary => ({
    name,
    title,
    releaseType,
    createdAt: '2020-01-01T00:00:00Z',
    publishAt: undefined,
    intendedPublishAt: undefined,
  })
  const RELEASES = [
    release('rAsap', 'asap', 'Anthropology refresh'),
    release('rSchd', 'scheduled', 'Grade band rework'),
    release('rUndc', 'undecided', 'Life sciences cleanup'),
  ]

  /** Hovers a row's label and returns its tooltip's version lines, once visible. */
  async function hoverVersions(label: string) {
    await userEvent.setup().hover(screen.getByText(label).closest('button')!)
    // Visible, not merely present: the tooltip is pre-rendered hidden. These
    // trees have one row, so the first line is the hovered row's.
    await waitFor(() => expect(screen.getAllByTestId('version-status')[0]).toBeVisible(), {
      timeout: 2000,
    })
    return screen.getAllByTestId('version-status')
  }

  describe('in the drafts view', () => {
    it('shows the draft ring before the published dot for a concept with both', () => {
      const port = createFakeDataPort({
        tree: treeOf('drafts.concept-1'),
        conceptVersions: {'concept-1': {published: PUBLISHED, draft: DRAFT}},
      })
      renderHierarchy(port)

      expect(markersFor('Animals')).toHaveAttribute(
        'aria-label',
        'Published, with unpublished changes',
      )
      expect(markerGlyphs('Animals')).toEqual(['ring', 'circle-small'])
    })

    it('shows the published dot alone for a concept with no draft', () => {
      const port = createFakeDataPort({
        tree: treeOf('concept-1'),
        conceptVersions: {'concept-1': {published: PUBLISHED}},
      })
      renderHierarchy(port)

      expect(markersFor('Animals')).toHaveAttribute('aria-label', 'Published')
      expect(markerGlyphs('Animals')).toEqual(['circle-small'])
    })

    it('shows the draft ring alone for a concept that has never been published', () => {
      const port = createFakeDataPort({
        tree: treeOf('drafts.concept-1'),
        conceptVersions: {'concept-1': {draft: DRAFT}},
      })
      renderHierarchy(port)

      expect(markersFor('Animals')).toHaveAttribute('aria-label', 'Not published')
      expect(markerGlyphs('Animals')).toEqual(['ring'])
    })

    // The drafts perspective returned it and `_originalId` is not a draft, so
    // it is the published document, before any version query answers.
    it('marks an undrafted concept published before the versions land', () => {
      renderHierarchy(createFakeDataPort({tree: treeOf('concept-1')}))

      expect(markerGlyphs('Animals')).toEqual(['circle-small'])
    })

    it('leaves no row unmarked: a drafted concept shows its ring before the versions land', () => {
      renderHierarchy(createFakeDataPort({tree: treeOf('drafts.concept-1')}))

      expect(markerGlyphs('Animals')).toEqual(['ring'])
    })

    it("dates each version in the label's tooltip", async () => {
      const port = createFakeDataPort({
        tree: treeOf('drafts.concept-1'),
        conceptVersions: {'concept-1': {published: PUBLISHED, draft: DRAFT}},
        releases: RELEASES,
      })
      renderHierarchy(port)

      await hoverVersions('Animals')

      expect(screen.getByText('Published Nov 17, 2020')).toBeVisible()
      expect(screen.getByText('Edited Feb 8, 2021')).toBeVisible()
    })
  })

  // Studio draws the dots in the published view as well; the plugin did not.
  it('draws the publication markers in the published view too', () => {
    const port = createFakeDataPort({
      tree: treeOf('concept-1'),
      conceptVersions: {'concept-1': {published: PUBLISHED, draft: DRAFT}},
    })
    renderHierarchy(port, 'published')

    expect(markerGlyphs('Animals')).toEqual(['ring', 'circle-small'])
  })

  describe('in a release', () => {
    it('marks a concept with a version in the selected release with the release’s type', () => {
      const port = createFakeDataPort({
        tree: treeOf('versions.rAsap.concept-1'),
        conceptVersions: {'concept-1': {published: PUBLISHED, releases: [inRelease('rAsap')]}},
        releases: RELEASES,
      })
      renderHierarchy(port, 'rAsap')

      expect(markersFor('Animals')).toHaveAttribute('aria-label', 'In an ASAP release')
      expect(markerGlyphs('Animals')).toEqual(['bolt-small'])
    })

    it('draws a clock for a scheduled release, and a box for an undecided one', () => {
      const versions = {
        'concept-1': {releases: [inRelease('rSchd'), inRelease('rUndc')]},
      }
      const scheduled = renderHierarchy(
        createFakeDataPort({
          tree: treeOf('concept-1'),
          conceptVersions: versions,
          releases: RELEASES,
        }),
        'rSchd',
      )
      expect(markerGlyphs('Animals')).toEqual(['clock-small'])
      scheduled.unmount()

      renderHierarchy(
        createFakeDataPort({
          tree: treeOf('concept-1'),
          conceptVersions: versions,
          releases: RELEASES,
        }),
        'rUndc',
      )
      expect(markerGlyphs('Animals')).toEqual(['unknown-small'])
    })

    // Studio's rule: a release describes membership and nothing else, so a
    // draft or a published version earns no marker there.
    it('marks nothing for a concept with no version in it, drafted or not', () => {
      const port = createFakeDataPort({
        tree: treeOf('concept-1'),
        conceptVersions: {'concept-1': {published: PUBLISHED, draft: DRAFT}},
        releases: RELEASES,
      })
      renderHierarchy(port, 'rAsap')

      expect(markersFor('Animals')).toBeNull()
    })

    it('reads membership from the row’s own id before the versions land', () => {
      const port = createFakeDataPort({
        tree: treeOf('versions.rAsap.concept-1'),
        releases: RELEASES,
      })
      renderHierarchy(port, 'rAsap')

      expect(markerGlyphs('Animals')).toEqual(['bolt-small'])
    })

    it('waits for the release’s type rather than guess a glyph', () => {
      renderHierarchy(createFakeDataPort({tree: treeOf('versions.rAsap.concept-1')}), 'rAsap')

      expect(markersFor('Animals')).toBeNull()
    })

    it('lists every version in the tooltip, releases in Studio’s order', async () => {
      const port = createFakeDataPort({
        tree: treeOf('versions.rAsap.concept-1'),
        conceptVersions: {
          'concept-1': {
            published: PUBLISHED,
            draft: DRAFT,
            releases: [inRelease('rAsap'), inRelease('rUndc')],
          },
        },
        releases: RELEASES,
      })
      renderHierarchy(port, 'rAsap')

      const lines = await hoverVersions('Animals')

      expect(lines.map((line) => line.textContent)).toEqual([
        'PublishedPublished Nov 17, 2020',
        'DraftEdited Feb 8, 2021',
        'Life sciences cleanupEdited Mar 1, 2021',
        'Anthropology refreshEdited Mar 1, 2021',
      ])
    })

    // The tooltip lists every version wherever it is opened, so a row the
    // selected release leaves unmarked still says where its versions are.
    it('lists the versions of a concept it leaves unmarked, too', async () => {
      const port = createFakeDataPort({
        tree: treeOf('concept-1'),
        conceptVersions: {'concept-1': {published: PUBLISHED, releases: [inRelease('rAsap')]}},
        releases: RELEASES,
      })
      renderHierarchy(port, 'rSchd')

      expect(markersFor('Animals')).toBeNull()
      await hoverVersions('Animals')
      expect(screen.getByText('Anthropology refresh')).toBeVisible()
    })
  })

  it('draws the markers inside the label button, which carries the hover shading', () => {
    // Studio puts the same markers inside the row item's own background rather
    // than beside it. Outside the button they would sit past the shaded edge.
    renderHierarchy(createFakeDataPort({tree: treeOf('drafts.concept-1')}))

    const label = screen.getByRole('button', {name: /^Animals/})
    expect(label.querySelector('[role="img"]')).not.toBeNull()
  })

  it('lays the label and the markers out in a row, which Button does not do for children', () => {
    // Button applies its own `justify` only to the `text`/`icon` props and puts
    // children in a plain Box, which stacked the markers under the label. jsdom
    // cannot see that, so this pins the structure only — the look is an
    // eyeball check.
    renderHierarchy(createFakeDataPort({tree: treeOf('drafts.concept-1')}))

    expect(markersFor('Animals')?.parentElement).toHaveAttribute('data-ui', 'Flex')
  })

  it('marks nothing in an input tree', () => {
    const port = createFakeDataPort({
      tree: treeOf('drafts.concept-1'),
      conceptVersions: {'concept-1': {published: PUBLISHED, draft: DRAFT}},
    })
    renderHierarchy(port, undefined, true)

    expect(markersFor('Animals')).toBeNull()
  })
})

describe('Hierarchy (promote and demote)', () => {
  const ORPHAN: DocumentConcepts = {
    topConcepts: [{id: 'top-1', prefLabel: 'Animals'}],
    concepts: [{id: 'orphan-1', prefLabel: 'Minerals', isOrphan: true}],
  }

  /** Opens a row's overflow menu and leaves it open for inspection. */
  async function openRowMenu(label: string) {
    const user = userEvent.setup()
    await user.click(rowButton(label, ICON.menu)!)
    return user
  }

  it('offers promotion on an orphan, and routes it through the port', async () => {
    const port = createFakeDataPort({tree: ORPHAN})
    renderHierarchy(port)

    const user = await openRowMenu('Minerals')
    await user.click(menuItem(ICON.promote)!)

    expect(port.appliedPlans).toHaveLength(1)
    expect(port.appliedPlans[0]).toMatchObject({
      kind: 'setTopConcept',
      unsetPaths: ['concepts[_ref=="orphan-1"]'],
      appendField: 'topConcepts',
    })
  })

  // A scheme without a `topConcepts` field comes back with it as null (#228).
  it('promotes an orphan in a scheme with no top concepts yet', async () => {
    const tree = {topConcepts: null, concepts: ORPHAN.concepts} as unknown as DocumentConcepts
    const port = createFakeDataPort({tree})
    renderHierarchy(port)

    const user = await openRowMenu('Minerals')
    await user.click(menuItem(ICON.promote)!)

    expect(port.appliedPlans[0]).toMatchObject({kind: 'setTopConcept', appendField: 'topConcepts'})
    expect(screen.getByRole('button', {name: /^Minerals/})).toBeInTheDocument()
  })

  it('offers demotion on a top concept, and routes it through the port', async () => {
    const port = createFakeDataPort({tree: ORPHAN})
    renderHierarchy(port)

    const user = await openRowMenu('Animals')
    await user.click(menuItem(ICON.demote)!)

    expect(port.appliedPlans[0]).toMatchObject({
      kind: 'setTopConcept',
      unsetPaths: ['topConcepts[_ref=="top-1"]'],
      appendField: 'concepts',
    })
  })

  it('does not offer demotion on an orphan', async () => {
    renderHierarchy(createFakeDataPort({tree: ORPHAN}))
    await openRowMenu('Minerals')

    expect(menuItem(ICON.promote)).not.toBeNull()
    expect(menuItem(ICON.demote)).toBeNull()
  })

  it('does not offer promotion on a top concept', async () => {
    renderHierarchy(createFakeDataPort({tree: ORPHAN}))
    await openRowMenu('Animals')

    expect(menuItem(ICON.demote)).not.toBeNull()
    expect(menuItem(ICON.promote)).toBeNull()
  })

  it('does not offer promotion on a nested child, which has a broader term here', async () => {
    const nested: DocumentConcepts = {
      topConcepts: [
        {
          id: 'top-1',
          prefLabel: 'Animals',
          childConcepts: [{id: 'child-1', prefLabel: 'Carbon', level: 1}],
        },
      ],
      concepts: [],
    }
    renderHierarchy(createFakeDataPort({tree: nested}))
    await openRowMenu('Carbon')

    expect(menuItem(ICON.remove)).not.toBeNull()
    expect(menuItem(ICON.promote)).toBeNull()
  })

  it('moves the row to the top concepts before the listener catches up', async () => {
    // The fake's watch data stays static, standing in for the listener's lag.
    // Without the optimistic transform the row keeps its old place while the
    // toast says the change has landed.
    const port = createFakeDataPort({tree: ORPHAN})
    renderHierarchy(port)

    expect(screen.getByRole('button', {name: /^Minerals/})).not.toHaveTextContent('top concept')

    const user = await openRowMenu('Minerals')
    await user.click(menuItem(ICON.promote)!)

    expect(screen.getByRole('button', {name: /^Minerals/})).toHaveTextContent('top concept')
  })

  it('moves a demoted top concept down to the root concepts immediately', async () => {
    const port = createFakeDataPort({tree: ORPHAN})
    renderHierarchy(port)

    expect(screen.getByRole('button', {name: /^Animals/})).toHaveTextContent('top concept')

    const user = await openRowMenu('Animals')
    await user.click(menuItem(ICON.demote)!)

    expect(screen.getByRole('button', {name: /^Animals/})).not.toHaveTextContent('top concept')
  })

  it('puts promotion above Move to… in the menu', async () => {
    renderHierarchy(createFakeDataPort({tree: ORPHAN}))
    await openRowMenu('Minerals')

    const icons = openMenuItems().map((item) =>
      item.querySelector('[data-sanity-icon]')?.getAttribute('data-sanity-icon'),
    )
    expect(icons).toEqual([ICON.promote, ICON.move, ICON.remove])
  })

  it('offers promotion and move alike in a release', async () => {
    // Promotion patches the scheme and a move patches the concept document,
    // but both reach a release version now, so they share one gate.
    renderHierarchy(createFakeDataPort({tree: ORPHAN}), 'autumn')
    await openRowMenu('Minerals')

    expect(menuItem(ICON.promote)).not.toBeNull()
    expect(menuItem(ICON.move)).not.toBeNull()
  })

  it('offers neither in the published perspective', async () => {
    renderHierarchy(createFakeDataPort({tree: ORPHAN}), 'published')

    expect(rowButton('Minerals', ICON.menu)).toBeNull()
  })
})

describe('Hierarchy (orphan badge)', () => {
  const MIXED: DocumentConcepts = {
    topConcepts: [{id: 'top-1', prefLabel: 'Animals'}],
    concepts: [{id: 'orphan-1', prefLabel: 'Minerals', isOrphan: true}],
  }

  it('badges a root concept as an orphan while the scheme has top concepts', () => {
    renderHierarchy(createFakeDataPort({tree: MIXED}), undefined, false, schemeWithTopConcepts)

    expect(screen.getByRole('button', {name: /^Minerals/})).toHaveTextContent('orphan')
  })

  it('badges the top concept as such', () => {
    renderHierarchy(createFakeDataPort({tree: MIXED}), undefined, false, schemeWithTopConcepts)

    expect(screen.getByRole('button', {name: /^Animals/})).toHaveTextContent('top concept')
  })

  it('drops the orphan badge in a scheme with no top concepts, where it says nothing', () => {
    // Every root concept is simply a concept then — which is why demoting the
    // last top concept is "Demote to Concept" rather than "to Orphan".
    const orphansOnly: DocumentConcepts = {
      topConcepts: [],
      concepts: [{id: 'orphan-1', prefLabel: 'Minerals', isOrphan: true}],
    }
    renderHierarchy(createFakeDataPort({tree: orphansOnly}))

    expect(screen.getByRole('button', {name: /^Minerals/})).not.toHaveTextContent('orphan')
  })

  it('never badges an orphan in an input tree', () => {
    renderHierarchy(createFakeDataPort({tree: MIXED}), undefined, true, schemeWithTopConcepts)

    expect(screen.getByRole('button', {name: /^Minerals/})).not.toHaveTextContent('orphan')
  })

  it('does not badge a nested child, which has a broader term here', () => {
    const nested: DocumentConcepts = {
      topConcepts: [
        {
          id: 'top-1',
          prefLabel: 'Animals',
          childConcepts: [{id: 'child-1', prefLabel: 'Carbon', level: 1}],
        },
      ],
      concepts: [],
    }
    renderHierarchy(createFakeDataPort({tree: nested}), undefined, false, schemeWithTopConcepts)

    const child = screen.getByRole('button', {name: /^Carbon/})
    expect(child).not.toHaveTextContent('orphan')
    expect(child).not.toHaveTextContent('top concept')
  })
})

describe('Hierarchy (insert an existing concept)', () => {
  const TREE: DocumentConcepts = {
    topConcepts: [{id: 'top-1', prefLabel: 'Animals', _originalId: 'top-1'}],
    concepts: [],
  }
  const CANDIDATES = [
    {id: 'outside-1', prefLabel: 'Moths', _originalId: 'outside-1'},
    {id: 'top-1', prefLabel: 'Animals', _originalId: 'top-1'},
  ]

  /**
   * The insert controls, found by their icon rather than by their label.
   * The button has no text, so its accessible name is the tooltip copy — and
   * matching on that makes every one of these tests fail when the wording is
   * edited, which is a product decision rather than a behavior change. The
   * icon is the stable handle, as it is for the caret in TreeStructure.test.
   */
  function insertButtons(): HTMLElement[] {
    return [...document.querySelectorAll(`[data-sanity-icon="${ICON.insert}"]`)]
      .map((icon) => icon.closest('button'))
      .filter((button): button is HTMLButtonElement => button !== null)
  }

  /** The picker's text input, found by role so copy changes cannot break it. */
  function pickerInput() {
    return screen.getByRole('combobox')
  }

  async function openPicker(
    port: ReturnType<typeof createFakeDataPort>,
    releaseContext: string | undefined = undefined,
  ) {
    renderHierarchy(port, releaseContext, false, schemeWithTopConcepts)
    const user = userEvent.setup()
    await user.click(insertButtons()[0])
    return user
  }

  it('offers the control on a row, beside the add control', () => {
    renderHierarchy(createFakeDataPort({tree: TREE}))

    expect(insertButtons()).toHaveLength(1)
  })

  it('offers it in a release, where both documents now resolve to versions', () => {
    renderHierarchy(createFakeDataPort({tree: TREE}), 'autumn')

    expect(insertButtons()).toHaveLength(1)
  })

  it('withholds it in an input tree', () => {
    renderHierarchy(createFakeDataPort({tree: TREE}), undefined, true)

    expect(insertButtons()).toHaveLength(0)
  })

  it('searches with the scheme’s own members excluded', async () => {
    const port = createFakeDataPort({tree: TREE, searchResults: CANDIDATES})
    const user = await openPicker(port)

    await user.type(pickerInput(), 'mo')

    // The browse search fires on open, so wait for the typed one specifically.
    await waitFor(() => expect(port.lastSearchParams?.searchQuery).toBe('mo*'))
    expect(port.lastSearchParams?.excludeIds).toContain('top-1')
  })

  it('searches the perspective the tree is rendering, not always drafts', async () => {
    // Both halves of "concepts not already in this scheme" have to be asked in
    // one perspective. The exclusion list comes from the tree, so searching
    // drafts while the tree renders a release offered concepts that exist only
    // as drafts and are invisible in that release — and filing one pulled it
    // in, seeded from the draft, for the release to publish.
    const port = createFakeDataPort({tree: TREE, searchResults: CANDIDATES})
    await openPicker(port, 'autumn')

    await waitFor(() => expect(port.lastSearchParams?.perspective).toBe('autumn'))
  })

  it('searches drafts when no release is selected', async () => {
    const port = createFakeDataPort({tree: TREE, searchResults: CANDIDATES})
    await openPicker(port)

    await waitFor(() => expect(port.lastSearchParams).not.toBeNull())
    expect(port.lastSearchParams?.perspective).toBeUndefined()
  })

  it('lists what is available before anything is typed, so the menu can be browsed', async () => {
    const port = createFakeDataPort({tree: TREE, searchResults: CANDIDATES})
    const user = await openPicker(port)

    // `*` matches every label, which is what makes the menu a browse list.
    await waitFor(() => expect(port.lastSearchParams?.searchQuery).toBe('*'))
    expect(port.lastSearchParams?.excludeIds).toContain('top-1')

    // The chevron opens the list, and the candidates are already there.
    await user.click(screen.getByRole('button', {name: 'Open'}))
    expect(await screen.findByText('Moths')).toBeInTheDocument()
  })

  it('renders each option as a button, which is what makes it look clickable', async () => {
    // Hover highlight and the pointer cursor come from the option being an
    // interactive element. As a plain Box it looked identical until you tried
    // to click it — no highlight, and the cursor stayed the text I-beam.
    // jsdom has no styling, so this pins the element, not the appearance.
    const port = createFakeDataPort({tree: TREE, searchResults: CANDIDATES})
    const user = await openPicker(port)
    await user.click(await screen.findByRole('button', {name: 'Open'}))

    const option = await screen.findByText('Moths')
    expect(option.closest('button')).not.toBeNull()
  })

  it('routes the chosen concept through the port as an insert plan', async () => {
    const port = createFakeDataPort({tree: TREE, searchResults: CANDIDATES})
    const user = await openPicker(port)

    await user.type(pickerInput(), 'mo')
    // Let the debounced search land first. Clicking before it does picks an
    // option from the browse list that the search is about to replace, and the
    // click lands on a node that is no longer in the document.
    await waitFor(() => expect(port.lastSearchParams?.searchQuery).toBe('mo*'))
    await user.click(await screen.findByText('Moths'))

    await waitFor(() => expect(port.appliedPlans).toHaveLength(1))
    expect(port.appliedPlans[0]).toMatchObject({
      kind: 'insert',
      schemeEdit: {appendField: 'concepts', reference: {_ref: 'outside-1'}},
      conceptEdit: {publishedId: 'outside-1', reference: {_ref: 'top-1'}},
    })
  })

  it('shows the inserted concept before the listener catches up', async () => {
    // The fake's watch data stays static, standing in for the listener's lag.
    const port = createFakeDataPort({tree: TREE, searchResults: CANDIDATES})
    const user = await openPicker(port)

    expect(screen.queryByRole('button', {name: /^Moths/})).not.toBeInTheDocument()

    await user.type(pickerInput(), 'mo')
    // Let the debounced search land first. Clicking before it does picks an
    // option from the browse list that the search is about to replace, and the
    // click lands on a node that is no longer in the document.
    await waitFor(() => expect(port.lastSearchParams?.searchQuery).toBe('mo*'))
    await user.click(await screen.findByText('Moths'))

    expect(await screen.findByRole('button', {name: /^Moths/})).toBeInTheDocument()
  })
})

describe('Hierarchy (insert at the root)', () => {
  const TREE: DocumentConcepts = {
    topConcepts: [{id: 'top-1', prefLabel: 'Animals', _originalId: 'top-1'}],
    concepts: [],
  }
  const OUTSIDER = {id: 'outside-1', prefLabel: 'Moths', _originalId: 'outside-1'}

  /** Both menu items carry the insert icon, so they are told apart by order. */
  const SCHEME_MENU = {topConcept: 0, concept: 1} as const

  async function openSchemeMenu(
    port: ReturnType<typeof createFakeDataPort>,
    item: (typeof SCHEME_MENU)[keyof typeof SCHEME_MENU],
  ) {
    renderHierarchy(port, undefined, false, schemeWithTopConcepts)
    const user = userEvent.setup()
    await user.click(schemeMenuButton())
    await user.click(openMenuItems()[item])
    // The chevron opens the list; focusing no longer does (see the dialog).
    await user.click(await screen.findByRole('button', {name: 'Open'}))
    return user
  }

  it('adds an existing concept as a top concept, through the port', async () => {
    const port = createFakeDataPort({tree: TREE, searchResults: [OUTSIDER]})
    const user = await openSchemeMenu(port, SCHEME_MENU.topConcept)

    await user.click(await screen.findByText('Moths'))

    await waitFor(() => expect(port.appliedPlans).toHaveLength(1))
    expect(port.appliedPlans[0]).toMatchObject({
      kind: 'insertRoot',
      appendField: 'topConcepts',
      reference: {_ref: 'outside-1'},
    })
  })

  it('adds an existing concept to the scheme’s concepts', async () => {
    const port = createFakeDataPort({tree: TREE, searchResults: [OUTSIDER]})
    const user = await openSchemeMenu(port, SCHEME_MENU.concept)

    await user.click(await screen.findByText('Moths'))

    await waitFor(() => expect(port.appliedPlans).toHaveLength(1))
    expect(port.appliedPlans[0]).toMatchObject({kind: 'insertRoot', appendField: 'concepts'})
  })

  it('bars a candidate holding an in-scheme broader term from the top concept picker', async () => {
    // SKOS says a top concept has no broader term inside its own scheme. A
    // broader term in another scheme is no bar, which is why this is a query
    // flag rather than a blanket exclusion.
    const port = createFakeDataPort({tree: TREE, searchResults: [OUTSIDER]})
    await openSchemeMenu(port, SCHEME_MENU.topConcept)

    await waitFor(() => expect(port.lastSearchParams).not.toBeNull())
    expect(port.lastSearchParams?.allowBroaderInScheme).toBe(false)
  })

  it('allows one into the plain concept picker, where it lands under that term', async () => {
    const port = createFakeDataPort({tree: TREE, searchResults: [OUTSIDER]})
    await openSchemeMenu(port, SCHEME_MENU.concept)

    await waitFor(() => expect(port.lastSearchParams).not.toBeNull())
    expect(port.lastSearchParams?.allowBroaderInScheme).toBe(true)
  })

  it('shows a new top concept before the listener catches up', async () => {
    const port = createFakeDataPort({tree: TREE, searchResults: [OUTSIDER]})
    const user = await openSchemeMenu(port, SCHEME_MENU.topConcept)

    await user.click(await screen.findByText('Moths'))

    expect(await screen.findByRole('button', {name: /^Moths/})).toHaveTextContent('top concept')
  })

  it('shows a plain concept under its in-scheme broader term, not at the root', async () => {
    const withBroader = {...OUTSIDER, broaderRefs: ['top-1']}
    const port = createFakeDataPort({tree: TREE, searchResults: [withBroader]})
    const user = await openSchemeMenu(port, SCHEME_MENU.concept)

    await user.click(await screen.findByText('Moths'))

    const row = await screen.findByRole('button', {name: /^Moths/})
    expect(row).not.toHaveTextContent('top concept')
    // Nested: its row sits inside the parent's subtree, not beside it.
    const parentBox = screen.getByRole('button', {name: /^Animals/}).closest('.open')
    expect(parentBox?.contains(row)).toBe(true)
  })
})

/*
 * A concept added from the tree view is referenced weakly until it is
 * published, so deleting it is allowed and leaves the scheme pointing at
 * nothing. `concepts[]->` then returns a null in its place, and every walk
 * over the tree — publication markers first — read straight through it. The
 * whole tool went down, and stayed down: the dangling reference is in the
 * document, so a reload crashed again.
 */
describe('Hierarchy (deleted concepts)', () => {
  const treeWithHole = {
    topConcepts: [null, {id: 'concept-1', prefLabel: 'Animals'}],
    concepts: [null, {id: 'concept-2', prefLabel: 'Rocks', isOrphan: true}],
  } as unknown as DocumentConcepts

  it('renders the tree when a top concept has been deleted', () => {
    renderHierarchy(
      createFakeDataPort({tree: treeWithHole}),
      undefined,
      false,
      schemeWithTopConcepts,
    )

    expect(screen.getByRole('button', {name: /^Animals/})).toBeInTheDocument()
  })

  it('renders the tree when an orphan concept has been deleted', () => {
    renderHierarchy(
      createFakeDataPort({tree: treeWithHole}),
      undefined,
      false,
      schemeWithTopConcepts,
    )

    expect(screen.getByRole('button', {name: /^Rocks/})).toBeInTheDocument()
  })
})

describe('Hierarchy (edits in a release)', () => {
  // The scheme as Studio 6.20 displays it in a release it has no version in
  // yet: by its published id. Every edit below used to read the release from
  // that id, find none, and write drafts instead (#173). The release comes
  // from the perspective now, so these drive the controls in one and check
  // where the plan says to write.
  const TREE: DocumentConcepts = {
    topConcepts: [{id: 'top-1', prefLabel: 'Animals', _originalId: 'top-1'}],
    concepts: [{id: 'orphan-1', prefLabel: 'Minerals', _originalId: 'orphan-1', isOrphan: true}],
  }

  // The concept itself is created by Studio on its first edit, in the
  // perspective selected then (#179); the scheme's reference is the edit.
  it('writes a new child’s reference to the release version of the scheme', async () => {
    const port = createFakeDataPort({tree: TREE})
    renderHierarchy(port, 'rel1', false, schemeWithTopConcepts)

    await userEvent.setup().click(rowButton('Animals', ICON.add)!)

    await waitFor(() => expect(port.appliedPlans).toHaveLength(1))
    const plan = port.appliedPlans[0] as {newConceptId: string}
    expect(plan).toMatchObject({
      kind: 'create',
      scheme: {publishedId: 'scheme-1', targetId: 'versions.rel1.scheme-1'},
      template: {params: {broaderId: 'top-1'}},
    })
    expect(plan.newConceptId).not.toMatch(/\./)
  })

  it('removes a concept from the release version of the scheme', async () => {
    const port = createFakeDataPort({tree: TREE})
    renderHierarchy(port, 'rel1', false, schemeWithTopConcepts)

    await removeViaMenu('Animals')

    expect(port.appliedPlans[0]).toMatchObject({
      kind: 'remove',
      scheme: {targetId: 'versions.rel1.scheme-1'},
    })
  })

  it('promotes an orphan in the release version of the scheme', async () => {
    const port = createFakeDataPort({tree: TREE})
    renderHierarchy(port, 'rel1', false, schemeWithTopConcepts)

    const user = userEvent.setup()
    await user.click(rowButton('Minerals', ICON.menu)!)
    await user.click(menuItem(ICON.promote)!)

    expect(port.appliedPlans[0]).toMatchObject({
      kind: 'setTopConcept',
      scheme: {targetId: 'versions.rel1.scheme-1'},
    })
  })

  it('still writes drafts in the drafts view', async () => {
    const port = createFakeDataPort({tree: TREE})
    renderHierarchy(port, undefined, false, schemeWithTopConcepts)

    await userEvent.setup().click(rowButton('Animals', ICON.add)!)

    await waitFor(() => expect(port.appliedPlans).toHaveLength(1))
    expect(port.appliedPlans[0]).toMatchObject({scheme: {targetId: 'drafts.scheme-1'}})
  })
})

describe('Hierarchy (version and release watches)', () => {
  const TREE: DocumentConcepts = {
    topConcepts: [
      {
        id: 'top-1',
        prefLabel: 'Animals',
        childConcepts: [{id: 'child-1', prefLabel: 'Birds', level: 1}],
      },
    ],
    concepts: [{id: 'orphan-1', prefLabel: 'Minerals', isOrphan: true}],
  }

  // Every row's tooltip lists its versions, so every concept on screen is
  // asked about — sorted, because the list is a query parameter.
  it('watches every version of the concepts on screen, and the releases, in the Tree View', () => {
    const port = createFakeDataPort({tree: TREE})
    renderHierarchy(port, 'rel1')

    expect(port.lastVersionsParams).toEqual({ids: ['child-1', 'orphan-1', 'top-1']})
    expect(port.releasesWatched).toBeGreaterThan(0)
  })

  // An input tree draws no markers, so neither watch is mounted at all: no
  // query, and no listener connection.
  it('opens neither watch in an input tree', () => {
    const port = createFakeDataPort({tree: TREE})
    renderHierarchy(port, undefined, true)

    expect(port.lastVersionsParams).toBeNull()
    expect(port.releasesWatched).toBe(0)
  })
})

describe('Hierarchy (concepts not yet created)', () => {
  // A concept opened from the tree isn't created until its first edit, and the
  // scheme references it from the start (#179). Hidden, an abandoned one would
  // break the scheme's next publish, so the Tree View shows it.
  const template = {id: NEW_CONCEPT_TEMPLATE_ID, params: {broaderId: 'top-1'}}
  const TREE: DocumentConcepts = {
    topConcepts: [
      {
        id: 'top-1',
        prefLabel: 'Animals',
        _originalId: 'top-1',
        childConcepts: [{id: 'child-1', prefLabel: 'Birds', level: 1, _originalId: 'child-1'}],
      },
    ],
    concepts: [],
    pendingConcepts: [{id: 'new-1', template}],
  }

  it('shows it as a [new concept] row under its broader term', () => {
    renderHierarchy(createFakeDataPort({tree: TREE}), undefined, false, schemeWithTopConcepts)

    const rows = screen.getAllByRole('button', {name: /^(Animals|\[new concept\]|Birds)/})
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringMatching(/^Animals/),
      '[new concept]',
      'Birds',
    ])
  })

  it('draws no version markers on it, since there is no version to describe', () => {
    renderHierarchy(
      createFakeDataPort({tree: TREE, conceptVersions: {}}),
      undefined,
      false,
      schemeWithTopConcepts,
    )

    expect(markersFor('\\[new concept\\]')).toBeNull()
    expect(markersFor('Birds')).not.toBeNull()
  })

  it('offers no adds on its row, and only Remove in its menu', async () => {
    renderHierarchy(createFakeDataPort({tree: TREE}), undefined, false, schemeWithTopConcepts)

    // The add and insert slots are held, not offered, so the menu lines up
    // with every other row's: each is a hidden button no one can reach.
    for (const icon of [ICON.add, ICON.insert]) {
      const slot = rowButton('\\[new concept\\]', icon)
      expect(slot).toHaveAttribute('aria-hidden', 'true')
      expect(slot).toHaveAttribute('tabindex', '-1')
    }

    await userEvent.setup().click(rowButton('\\[new concept\\]', ICON.menu)!)
    expect(menuItem(ICON.remove)).not.toBeNull()
    expect(menuItem(ICON.move)).toBeNull()
    expect(menuItem(ICON.promote)).toBeNull()
  })

  it('removes the scheme’s reference to it through the port', async () => {
    const port = createFakeDataPort({tree: TREE})
    renderHierarchy(port, undefined, false, schemeWithTopConcepts)

    await removeViaMenu('\\[new concept\\]')

    expect(port.appliedPlans[0]).toMatchObject({
      kind: 'remove',
      unsetPaths: ['concepts[_ref=="new-1"]'],
    })
  })

  it('leaves it out of an input tree, which offers only terms that exist', () => {
    renderHierarchy(createFakeDataPort({tree: TREE}), undefined, true, schemeWithTopConcepts)

    expect(screen.queryByText('[new concept]')).not.toBeInTheDocument()
  })

  // A scheme without a `topConcepts` field comes back with it as null (#228).
  it('shows it in a scheme with no top concepts yet', () => {
    const tree = {
      topConcepts: null,
      concepts: [{id: 'orphan-1', prefLabel: 'Rocks', isOrphan: true, _originalId: 'orphan-1'}],
      pendingConcepts: [{id: 'new-1', template: {...template, params: {broaderId: 'orphan-1'}}}],
    } as unknown as DocumentConcepts
    renderHierarchy(createFakeDataPort({tree}))

    expect(screen.getByRole('button', {name: /^Rocks/})).toBeInTheDocument()
    expect(screen.getByText('[new concept]')).toBeInTheDocument()
  })
})
