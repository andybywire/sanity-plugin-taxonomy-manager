import {cleanup, render} from '@testing-library/react'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'

import {SchemeContext, TreeContext} from '../context'
import {TaxonomyPortProvider} from '../seams/TaxonomyPortContext'
import {createFakeDataPort} from '../test/FakeDataPort'
import {UiProviders} from '../test/renderWithUi'
import type {ConceptSchemeDocument, DocumentConcepts} from '../types'
import {StatsStructure} from './stats/StatsStructure'

import {TreeStructure} from './TreeStructure'

/**
 * Every pair of rows in the hierarchy sits the same distance apart, at every
 * level and in every view that renders one.
 *
 * Two different mechanisms carry that distance — the gap on a level's list, and
 * the margin between a row and the children hanging beneath it — and when they
 * were written out separately they disagreed, 12px against 8px. Opening a
 * branch then pushed everything below it four pixels per level out of line,
 * which read as the row actions stepping sideways. So what is asserted here is
 * not the number in one place but that **every** declaration in a rendered tree
 * agrees, three levels deep, in both views.
 *
 * jsdom has no layout engine, so this reads the declared space and never the
 * rendered geometry: that the gaps are equal and are the scale's `2`, not that
 * two rows end up 8px apart on screen. The check that nothing moves when a
 * branch opens stays an eyeball on the Studio.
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

/**
 * Three levels, and a sibling beside the branch at every one of them — the gap
 * between two rows and the gap between a row and its children both have to
 * appear, or the comparison has nothing to compare.
 */
const TREE: DocumentConcepts = {
  topConcepts: [
    {
      id: 't1',
      prefLabel: 'Subjects',
      childConcepts: [
        {
          id: 'c1',
          prefLabel: 'History',
          level: 1,
          childConcepts: [{id: 'c2', prefLabel: 'Classical History', level: 2}],
        },
        {id: 'c3', prefLabel: 'Chemistry', level: 1},
      ],
    },
    {id: 't2', prefLabel: 'Methods'},
  ],
  concepts: [
    {id: 'c1', prefLabel: 'History', isOrphan: false},
    {id: 'c2', prefLabel: 'Classical History', isOrphan: false},
    {id: 'c3', prefLabel: 'Chemistry', isOrphan: false},
  ],
}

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

function renderInputTree() {
  return render(
    <TaxonomyPortProvider port={createFakeDataPort({tree: TREE})}>
      <SchemeContext.Provider value={scheme}>
        <TreeContext.Provider value={treeContext}>
          <TreeStructure concepts={TREE} inputComponent selectConcept={() => undefined} />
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
 * The declared space, in pixels.
 *
 * `@sanity/ui` compiles a `Stack`'s gap to the legacy `grid-gap` shorthand,
 * which jsdom hands back unparsed in the unit it was written in, while it does
 * resolve `margin-top` to pixels. So the two arrive in different units and have
 * to be brought together before they can be compared at all.
 */
function pixels(value: string): number {
  if (value.endsWith('rem')) return parseFloat(value) * 16
  if (value.endsWith('px')) return parseFloat(value)
  throw new Error(`Not a length: ${JSON.stringify(value)}`)
}

/**
 * Every vertical space between two rows in a rendered tree: the gap on each
 * level's list, and the margin above each nested level. Both elements carry a
 * `data-taxonomy-*` attribute naming what they are, which is the only thing
 * telling them apart from any other box in the tree.
 */
function rowSpacing(container: HTMLElement): number[] {
  const gaps = [...container.querySelectorAll('[data-taxonomy-rows]')].map((list) =>
    pixels(getComputedStyle(list).getPropertyValue('grid-gap')),
  )
  const margins = [...container.querySelectorAll('[data-taxonomy-children]')].map((level) =>
    pixels(getComputedStyle(level).marginTop),
  )

  // Vacuity guard: a three-level fixture has a list at each level and a nested
  // level under each of the two branches, so a run that finds fewer than that
  // is comparing the wrong elements rather than passing.
  expect(gaps.length).toBeGreaterThanOrEqual(3)
  expect(margins.length).toBeGreaterThanOrEqual(2)

  return [...gaps, ...margins]
}

/** The `@sanity/ui` space scale's `2`, which `ROW_GAP` names. */
const EIGHT_PIXELS = 8

describe('the rows keep one rhythm', () => {
  it.each([
    ['the Tree View', renderTreeView],
    ['the governance view', renderStatsView],
    ['the hierarchy browser', renderInputTree],
  ])('spaces every row in %s the same', (_name, renderView) => {
    const {container} = renderView()

    expect([...new Set(rowSpacing(container))]).toEqual([EIGHT_PIXELS])
  })

  // The three views render the same hierarchy and an editor moves between them,
  // so a rhythm one of them keeps and another does not is as visible as a
  // rhythm neither keeps.
  it('spaces them the same as each other', () => {
    const {container: tree} = renderTreeView()
    const treeSpacing = new Set(rowSpacing(tree))
    cleanup()

    const {container: stats} = renderStatsView()
    const statsSpacing = new Set(rowSpacing(stats))
    cleanup()

    const {container: input} = renderInputTree()
    const inputSpacing = new Set(rowSpacing(input))

    expect(statsSpacing).toEqual(treeSpacing)
    expect(inputSpacing).toEqual(treeSpacing)
  })
})
