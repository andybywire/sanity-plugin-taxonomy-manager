import {cleanup, render, screen} from '@testing-library/react'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'

import {SchemeContext, TreeContext} from '../../context'
import {TaxonomyPortProvider} from '../../seams/TaxonomyPortContext'
import {createFakeDataPort} from '../../test/FakeDataPort'
import {UiProviders} from '../../test/renderWithUi'
import type {ConceptSchemeDocument, DocumentConcepts} from '../../types'
import {TreeStructure} from '../TreeStructure'

import {StatsStructure} from './StatsStructure'

/**
 * The Tree View and the governance view render the same hierarchy in sibling
 * tabs on one document. An editor switching between them expects the tree to
 * sit still — so every leading slot one view holds open, the other must hold
 * open too, or every label jumps sideways by a control's width.
 *
 * This asserts that directly, by rendering both from one tree and comparing
 * the scaffolding row by row. The alternative is to test each view against a
 * description of the rule, which is how the two drifted apart in the first
 * place: the governance row reserved a caret on every childless row and no
 * grip at all, each defensible alone and wrong side by side.
 */

const mocks = vi.hoisted(() => ({usePaneRouter: vi.fn()}))

vi.mock('sanity/structure', async (importOriginal) => ({
  ...(await importOriginal<typeof import('sanity/structure')>()),
  usePaneRouter: mocks.usePaneRouter,
}))

beforeEach(() => {
  vi.clearAllMocks()
  mocks.usePaneRouter.mockReturnValue({routerPanesState: [[{id: 'scheme-1'}]], groupIndex: 0})
})

afterEach(cleanup)

const scheme = {
  displayed: {
    _id: 'scheme-1',
    _type: 'skosConceptScheme',
    title: 'Subjects',
    topConcepts: [{_key: 'k1', _ref: 't1', _type: 'reference'}],
  },
} as unknown as ConceptSchemeDocument

/** Every shape of row the tree has: top with and without children, a childless
 *  child, a nested child, and a root orphan — which is what makes the top
 *  concepts reserve a grip at all. */
const TREE: DocumentConcepts = {
  topConcepts: [
    {
      id: 't1',
      prefLabel: 'Anthropology',
      childConcepts: [
        {id: 'c1', prefLabel: 'Sociology', level: 1},
        {
          id: 'c2',
          prefLabel: 'Archaeology',
          level: 1,
          childConcepts: [{id: 'c3', prefLabel: 'Prehistory', level: 2}],
        },
      ],
    },
    {id: 't2', prefLabel: 'Methods'},
  ],
  concepts: [{id: 'o1', prefLabel: 'Loose Term', isOrphan: true}],
}

const LABELS = ['Anthropology', 'Methods', 'Loose Term', 'Sociology', 'Archaeology', 'Prehistory']

const treeContext = {
  globalVisibility: {treeId: 'test', treeVisibility: 'open' as const},
  concepts: TREE,
  usage: new Map<string, number>(),
  usageMax: 0,
}

function renderTreeView() {
  return render(
    <TaxonomyPortProvider port={createFakeDataPort({tree: TREE})}>
      <SchemeContext.Provider value={scheme}>
        <TreeContext.Provider value={treeContext}>
          <TreeStructure concepts={TREE} inputComponent={false} selectConcept={() => undefined} />
        </TreeContext.Provider>
      </SchemeContext.Provider>
    </TaxonomyPortProvider>,
    {wrapper: UiProviders},
  )
}

function renderStatsView() {
  return render(
    <SchemeContext.Provider value={scheme}>
      <TreeContext.Provider value={treeContext}>
        <StatsStructure concepts={TREE} />
      </TreeContext.Provider>
    </SchemeContext.Provider>,
    {wrapper: UiProviders},
  )
}

/**
 * Which scaffolding slots sit to the left of a row's label, named rather than
 * counted — `spacer`, `grip`, `caret`. Every slot carries a `data-taxonomy-slot`
 * for exactly this, including the ones drawn empty or hidden: holding a slot
 * open is what is being compared, and two views can agree on a count while
 * filling it with different things.
 */
function leadingSlots(label: string): string[] {
  const labelButton = screen.getByRole('button', {name: new RegExp(`^${label}`)})
  const group = labelButton.closest('[data-ui="Flex"]')
  if (!group) throw new Error(`No control group for ${label}`)
  return [...group.querySelectorAll('[data-taxonomy-slot]')].map((slot) =>
    slot.getAttribute('data-taxonomy-slot')!,
  )
}

function slotsByRow(): Record<string, string[]> {
  return Object.fromEntries(LABELS.map((label) => [label, leadingSlots(label)]))
}

describe('the two views line up', () => {
  it('gives every row the same leading slots in both views', () => {
    renderTreeView()
    const treeSlots = slotsByRow()
    cleanup()

    renderStatsView()
    const statsSlots = slotsByRow()

    expect(statsSlots).toEqual(treeSlots)
  })

  // Guards the comparison above from passing because both sides are empty.
  it('finds slots that actually exist', () => {
    renderTreeView()

    // The root is one slot wide: Anthropology wants a caret, Loose Term wants
    // a grip, neither wants both, so the two share its column.
    expect(leadingSlots('Anthropology')).toEqual(['caret'])
    expect(leadingSlots('Loose Term')).toEqual(['grip'])
    // A level deeper, Archaeology wants both — so that level is two wide and
    // childless Sociology is padded out at its far edge to meet it.
    expect(leadingSlots('Archaeology')).toEqual(['grip', 'caret'])
    expect(leadingSlots('Sociology')).toEqual(['spacer', 'grip'])
  })

  // Within a level every row is the same width, which is what puts its labels
  // on one edge. Across levels the widths differ, and the indent makes up the
  // difference — arithmetic that `core/rowScaffolding` tests directly, since
  // jsdom has no layout engine to measure the result with.
  it('gives every row in a level the same number of slots', () => {
    renderTreeView()

    const levels = [
      ['Anthropology', 'Methods', 'Loose Term'],
      ['Sociology', 'Archaeology'],
    ]
    for (const level of levels) {
      const widths = level.map((label) => leadingSlots(label).length)
      expect(new Set(widths).size).toBe(1)
    }
  })

  // The grip is the slot the governance view was missing altogether. It is
  // drawn wherever the Tree View would draw one — on a row that can be dragged,
  // which a top concept never is.
  it('reserves the grip in the governance view wherever the Tree View draws one', () => {
    renderStatsView()

    const group = screen.getByRole('button', {name: /^Loose Term/}).closest('[data-ui="Flex"]')!
    expect(group.querySelector('[data-sanity-icon="drag-handle"]')).toBeTruthy()
  })
})
