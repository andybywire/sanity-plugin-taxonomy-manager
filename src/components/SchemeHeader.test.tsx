import {screen} from '@testing-library/react'
import {describe, expect, it} from 'vitest'

import {renderWithUi} from '../test/renderWithUi'

import {DescriptionBlock} from './DescriptionBlock'
import {SchemeHeader} from './SchemeHeader'

// Studio's Editor header, matched part for part (Studio 7's FormHeader).
describe('SchemeHeader', () => {
  it("names the document type above the scheme's title, as an h2", () => {
    renderWithUi(<SchemeHeader title="Subjects" />)
    expect(screen.getByText('Concept Scheme')).toBeInTheDocument()
    expect(screen.getByRole('heading', {level: 2, name: 'Subjects'})).toBeInTheDocument()
  })

  it('reads "Untitled" for a scheme with no title yet', () => {
    renderWithUi(<SchemeHeader />)
    expect(screen.getByRole('heading', {level: 2, name: 'Untitled'})).toBeInTheDocument()
  })
})

describe('DescriptionBlock', () => {
  it('shows its title and body, and nothing without a body', () => {
    const empty = renderWithUi(<DescriptionBlock title="Scheme Description" />)
    expect(screen.queryByText('Scheme Description')).toBeNull()
    empty.unmount()
    renderWithUi(<DescriptionBlock title="Scheme Description" body="For the education pages." />)
    expect(screen.getByText('Scheme Description')).toBeInTheDocument()
    expect(screen.getByText('For the education pages.')).toBeInTheDocument()
  })
})
