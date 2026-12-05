import {screen} from '@testing-library/react'
import {describe, expect, it} from 'vitest'

import {ReleaseContext, SchemeContext} from '../../context'
import {TaxonomyPortProvider} from '../../seams/TaxonomyPortContext'
import {createFakeDataPort} from '../../test/FakeDataPort'
import {renderWithUi} from '../../test/renderWithUi'
import type {ConceptSchemeDocument, DocumentConcepts} from '../../types'

import {InputHierarchy} from './InputHierarchy'

const scheme = {
  displayed: {_id: 'scheme-9', _type: 'skosConceptScheme'},
} as unknown as ConceptSchemeDocument

describe('InputHierarchy (input watch seam)', () => {
  function renderWatching(perspective: string | undefined) {
    const port = createFakeDataPort({loading: true})
    renderWithUi(
      <TaxonomyPortProvider port={port}>
        <SchemeContext.Provider value={scheme}>
          <ReleaseContext.Provider value={perspective}>
            <InputHierarchy branchId={'branch-1'} inputComponent selectConcept={() => undefined} />
          </ReleaseContext.Provider>
        </SchemeContext.Provider>
      </TaxonomyPortProvider>,
    )
    return port
  }

  it('watches the branch-scoped input tree with the resolved params', () => {
    const port = renderWatching(undefined)

    expect(document.querySelector('[data-ui="Spinner"]')).not.toBeNull()
    expect(port.lastWatchParams).toEqual(
      expect.objectContaining({mode: 'input', documentId: 'scheme-9', branchId: 'branch-1'}),
    )
  })

  // The tree is shared: the field input sets the perspective it offers terms
  // from, and the Tree View's move picker inherits the pane's. So the tree
  // itself takes whatever its context names and decides nothing — a move
  // picker in the drafts view has to show the drafts tree it sits beside.
  it('watches in the perspective its context names, deciding nothing itself', () => {
    expect(renderWatching(undefined).lastWatchParams?.perspective).toBeUndefined()
    expect(renderWatching('published').lastWatchParams?.perspective).toBe('published')
    expect(renderWatching('rSpring').lastWatchParams?.perspective).toBe('rSpring')
  })
})

/*
 * The hierarchy browser reads the same tree, which is how a deleted concept
 * reached editors who never open the Taxonomy tool: any document with a
 * hierarchy field on that scheme crashed on opening the browser.
 */
describe('InputHierarchy (deleted concepts)', () => {
  it('renders the tree when a referenced concept has been deleted', () => {
    const tree = {
      topConcepts: [null, {id: 'top-1', prefLabel: 'Animals'}],
      concepts: [null],
    } as unknown as DocumentConcepts

    renderWithUi(
      <TaxonomyPortProvider port={createFakeDataPort({tree})}>
        <SchemeContext.Provider value={scheme}>
          <ReleaseContext.Provider value={undefined}>
            <InputHierarchy inputComponent selectConcept={() => undefined} />
          </ReleaseContext.Provider>
        </SchemeContext.Provider>
      </TaxonomyPortProvider>,
    )

    expect(screen.getByRole('button', {name: /^Animals/})).toBeInTheDocument()
  })
})

/*
 * The browser's rows hold the same caret slot the Tree View's do, and never the
 * grip — nothing here is dragged. Worth asserting through `InputHierarchy`
 * rather than through the row: this component provides a `TreeContext` carrying
 * the global visibility and no concepts at all, so a rule that read the scheme
 * from context would find nothing and quietly hold no slot open anywhere in the
 * reference inputs or the move dialog.
 */
describe('InputHierarchy (the leading slots)', () => {
  function renderBrowser(tree: DocumentConcepts) {
    return renderWithUi(
      <TaxonomyPortProvider port={createFakeDataPort({tree})}>
        <SchemeContext.Provider value={scheme}>
          <ReleaseContext.Provider value={undefined}>
            <InputHierarchy inputComponent expanded selectConcept={() => undefined} />
          </ReleaseContext.Provider>
        </SchemeContext.Provider>
      </TaxonomyPortProvider>,
    )
  }

  function slots(label: string): string[] {
    const group = screen
      .getByRole('button', {name: new RegExp(`^${label}`)})
      .closest('[data-ui="Flex"]')!
    return [...group.querySelectorAll('[data-taxonomy-slot]')].map((slot) =>
      slot.getAttribute('data-taxonomy-slot')!,
    )
  }

  it('holds the caret’s column open, and reserves no grip', () => {
    renderBrowser({
      topConcepts: [
        {
          id: 'animals',
          prefLabel: 'Animals',
          childConcepts: [{id: 'birds', prefLabel: 'Birds', level: 1}],
        },
        {id: 'plants', prefLabel: 'Plants'},
      ],
      concepts: [{id: 'birds', prefLabel: 'Birds', isOrphan: false}],
    })

    // The root is one slot wide — Animals wants a caret, and nothing here
    // wants a grip — so Plants is padded out to meet it.
    expect(slots('Animals')).toEqual(['caret'])
    expect(slots('Plants')).toEqual(['spacer'])
    // Birds opens nothing and cannot be dragged, so its level wants no column
    // at all and its indent steps two to put its label beside its parent's.
    expect(slots('Birds')).toEqual([])
  })
})
