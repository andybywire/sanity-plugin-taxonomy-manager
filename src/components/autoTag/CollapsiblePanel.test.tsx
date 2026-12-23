import {screen} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {useState} from 'react'
import {describe, expect, it} from 'vitest'

import {axeViolations} from '../../test/axe'
import {renderWithUi} from '../../test/renderWithUi'

import {CollapsiblePanel} from './CollapsiblePanel'

function Panel({initial = true}: {initial?: boolean}) {
  const [open, setOpen] = useState(initial)
  return (
    <CollapsiblePanel
      title="Match"
      open={open}
      onToggle={() => setOpen(!open)}
      closedAside={<span>3 of 6 done</span>}
      data-testid="match"
    >
      <p>Tiles</p>
    </CollapsiblePanel>
  )
}

// #308, D97: each of the scheme panel's four panels opens and closes from its header.
describe('CollapsiblePanel', () => {
  it('is a heading whose button says whether the panel is open, and which part it opens', async () => {
    renderWithUi(<Panel />)
    const heading = screen.getByRole('heading', {level: 2, name: 'Match'})
    const toggle = screen.getByRole('button', {name: 'Match'})
    expect(heading).toContainElement(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const body = document.getElementById(toggle.getAttribute('aria-controls') ?? '')
    expect(body).toContainElement(screen.getByText('Tiles'))

    await userEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText('Tiles')).not.toBeInTheDocument()
    // Still there, hidden, so the button never names a missing element.
    expect(body).toBeInTheDocument()
    expect(body).not.toBeVisible()
  })

  it('opens and closes from the keyboard, keeping the focus', async () => {
    renderWithUi(<Panel initial={false} />)
    await userEvent.tab()
    const toggle = screen.getByRole('button', {name: 'Match'})
    expect(toggle).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    expect(screen.getByText('Tiles')).toBeVisible()
    await userEvent.keyboard(' ')
    expect(screen.queryByText('Tiles')).not.toBeInTheDocument()
    expect(toggle).toHaveFocus()
  })

  it('shows its header’s aside only while closed', async () => {
    renderWithUi(<Panel />)
    expect(screen.queryByText('3 of 6 done')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', {name: 'Match'}))
    expect(screen.getByText('3 of 6 done')).toBeInTheDocument()
  })

  it('has nothing axe finds wrong, open or closed', async () => {
    renderWithUi(<Panel />)
    expect(await axeViolations(screen.getByTestId('match'))).toEqual([])
    await userEvent.click(screen.getByRole('button', {name: 'Match'}))
    expect(await axeViolations(screen.getByTestId('match'))).toEqual([])
  })
})
