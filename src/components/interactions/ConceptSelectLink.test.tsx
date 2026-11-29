import {screen} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {describe, expect, it, vi} from 'vitest'

import {renderWithUi} from '../../test/renderWithUi'
import type {ChildConceptTerm} from '../../types'

import {ConceptSelectLink} from './ConceptSelectLink'

const concept = (over: Partial<ChildConceptTerm> = {}): ChildConceptTerm => ({
  id: 'concept-1',
  prefLabel: 'Mathematics',
  ...over,
})

describe('ConceptSelectLink (recommendation display)', () => {
  it('shows a "recommended" badge, never a percentage', () => {
    renderWithUi(
      <ConceptSelectLink concept={concept({recommended: true})} selectConcept={() => undefined} />,
    )

    expect(screen.getByText('recommended')).toBeInTheDocument()
    expect(screen.queryByText(/%/)).not.toBeInTheDocument()
  })

  it('shows no recommendation badge when the concept is not recommended', () => {
    renderWithUi(<ConceptSelectLink concept={concept()} selectConcept={() => undefined} />)

    expect(screen.queryByText('recommended')).not.toBeInTheDocument()
  })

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
    })
  })
})

/**
 * The browser's rows follow the Tree View's: the badges keep their width and
 * the label gives way. It matters more here than there, because this is where
 * `recommended` appears — the one thing an editor opened the browser to see,
 * and the badge furthest to the right, so the first to be truncated away.
 */
describe('ConceptSelectLink (badges and label)', () => {
  const LONG = 'A Concept With An Absurdly Long Preferred Label That Will Not Fit'

  /** The element `textOverflow` ellipsizes — the one holding the title. */
  const labelText = () => screen.getByText(LONG).closest('[data-ui="Text"]') as HTMLElement

  it('keeps the badges out of the text that ellipsizes', () => {
    renderWithUi(
      <ConceptSelectLink
        concept={concept({prefLabel: LONG, recommended: true})}
        topConcept
        selectConcept={() => undefined}
      />,
    )

    expect(screen.getByText('top concept')).toBeInTheDocument()
    expect(screen.getByText('recommended')).toBeInTheDocument()
    expect(labelText().querySelectorAll('[data-ui="Badge"]')).toHaveLength(0)
  })

  it('holds both badges at their own width while the label shrinks', () => {
    renderWithUi(
      <ConceptSelectLink
        concept={concept({prefLabel: LONG, recommended: true})}
        orphan
        selectConcept={() => undefined}
      />,
    )

    const badgeOf = (text: string) =>
      screen.getByText(text).closest('[data-ui="Badge"]') as HTMLElement

    expect(labelText().style.minWidth).toBe('0px')
    expect(badgeOf('orphan').style.flexShrink).toBe('0')
    expect(badgeOf('recommended').style.flexShrink).toBe('0')
  })
})
