import {render, screen} from '@testing-library/react'
import {describe, expect, it} from 'vitest'

import {NarrowPaneContext} from '../../context'
import {UiProviders} from '../../test/renderWithUi'

import {SearchBar} from './RunControls'

// D106: side by side in a narrow pane, the title and the count each broke onto two lines.
describe('SearchBar', () => {
  const direction = (narrow: boolean) => {
    const {unmount} = render(
      <UiProviders>
        <NarrowPaneContext.Provider value={narrow}>
          <SearchBar
            title="Finding matches"
            count="3 of 108 searches"
            progress={{spent: 3, estimate: 108}}
            action={<button type="button">Cancel</button>}
          />
        </NarrowPaneContext.Provider>
      </UiProviders>,
    )
    expect(screen.getByRole('progressbar', {name: 'Finding matches'})).toBeInTheDocument()
    expect(screen.getByRole('button', {name: 'Cancel'})).toBeInTheDocument()
    const {flexDirection} = getComputedStyle(screen.getByTestId('search-title'))
    unmount()
    return flexDirection
  }

  it('sets its count beside its title, or under it in a narrow pane', () => {
    expect(direction(false)).toBe('row')
    expect(direction(true)).toBe('column')
  })
})
