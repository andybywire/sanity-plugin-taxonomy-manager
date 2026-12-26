import {screen} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {describe, expect, it, vi} from 'vitest'

import {InputSelectionContext, NarrowPaneContext} from '../../context'
import {renderWithUi} from '../../test/renderWithUi'
import type {ChildConceptTerm} from '../../types'

import {ConceptSelectLink} from './ConceptSelectLink'

const concept = (over: Partial<ChildConceptTerm> = {}): ChildConceptTerm => ({
  id: 'concept-1',
  prefLabel: 'Mathematics',
  ...over,
})

describe('ConceptSelectLink (click)', () => {
  it('writes the concept reference when clicked', async () => {
    const selectConcept = vi.fn()
    renderWithUi(
      <ConceptSelectLink
        concept={concept({id: 'concept-9', _originalId: 'drafts.concept-9'})}
        selectConcept={selectConcept}
      />,
    )

    await userEvent.setup().click(screen.getByRole('button', {name: /Mathematics/}))

    expect(selectConcept).toHaveBeenCalledWith({
      _ref: 'concept-9',
      _type: 'reference',
      _originalId: 'drafts.concept-9',
      prefLabel: 'Mathematics',
    })
  })
})

describe('ConceptSelectLink (selection)', () => {
  const inField = (selectedIds: string[]) => ({
    kind: 'array' as const,
    selectedIds: new Set(selectedIds),
    labels: new Map<string, string>(),
  })

  // The move picker: nothing held, nothing toggled.
  it('is a plain button outside a field input', () => {
    renderWithUi(<ConceptSelectLink concept={concept()} selectConcept={vi.fn()} />)

    expect(screen.getByRole('button', {name: /Mathematics/})).not.toHaveAttribute('aria-pressed')
  })

  it('draws a held term with the selected fill, its chip on the selected ground', () => {
    renderWithUi(
      <InputSelectionContext.Provider value={inField(['concept-9'])}>
        <ConceptSelectLink
          concept={concept({id: 'concept-9'})}
          topConcept
          selectConcept={vi.fn()}
        />
      </InputSelectionContext.Provider>,
    )

    const button = screen.getByRole('button', {name: /Mathematics/, pressed: true})
    expect(button.style.backgroundColor).not.toBe('')
    const chip = screen.getByText('top concept').closest('[data-ui="Badge"]') as HTMLElement
    expect(chip.style.backgroundColor).not.toBe('')
  })

  it('leaves an unheld term unfilled', () => {
    renderWithUi(
      <InputSelectionContext.Provider value={inField(['concept-other'])}>
        <ConceptSelectLink concept={concept({id: 'concept-9'})} selectConcept={vi.fn()} />
      </InputSelectionContext.Provider>,
    )

    const button = screen.getByRole('button', {name: /Mathematics/, pressed: false})
    expect(button.style.backgroundColor).toBe('')
  })
})

/**
 * The browser's rows follow the Tree View's: the badge keeps its width and the
 * label gives way, so a long title never truncates away what kind of concept
 * this is.
 */
describe('ConceptSelectLink (badge and label)', () => {
  const LONG = 'A Concept With An Absurdly Long Preferred Label That Will Not Fit'

  /** The element `textOverflow` ellipsizes — the one holding the title. */
  const labelText = () => screen.getByText(LONG).closest('[data-ui="Text"]') as HTMLElement

  it('keeps the badge out of the text that ellipsizes', () => {
    renderWithUi(
      <ConceptSelectLink
        concept={concept({prefLabel: LONG})}
        topConcept
        selectConcept={() => undefined}
      />,
    )

    expect(screen.getByText('top concept')).toBeInTheDocument()
    expect(labelText().querySelectorAll('[data-ui="Badge"]')).toHaveLength(0)
  })

  it('holds the badge at its own width while the label shrinks', () => {
    renderWithUi(
      <ConceptSelectLink
        concept={concept({prefLabel: LONG})}
        orphan
        selectConcept={() => undefined}
      />,
    )

    const badge = screen.getByText('orphan').closest('[data-ui="Badge"]') as HTMLElement

    expect(labelText().style.minWidth).toBe('0px')
    expect(badge.style.flexShrink).toBe('0')
  })
})

// D107: Tree View provides its own narrow pane to the Move dialog inside it, whose rows don't change.
describe('ConceptSelectLink (narrow)', () => {
  it('keeps the top concept badge in the move picker', () => {
    renderWithUi(
      <NarrowPaneContext.Provider value>
        <ConceptSelectLink concept={concept()} topConcept selectConcept={vi.fn()} />
      </NarrowPaneContext.Provider>,
    )
    expect(
      screen.getByRole('button', {name: /Mathematics/}).querySelector('[data-ui="Badge"]'),
    ).toHaveTextContent('top concept')
  })
})
