import {screen} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {describe, expect, it} from 'vitest'

import {axeViolations} from '../../test/axe'
import {renderWithUi} from '../../test/renderWithUi'

import {InfoLabel} from './InfoLabel'

const HELP = 'How closely a concept must match to count as strong.'

// #308, D97: a tip with nothing to act on is its label, underlined with dots.
describe('InfoLabel', () => {
  it('is a button named by its own text, described by its help, with a “?” cursor', () => {
    renderWithUi(<InfoLabel help={HELP}>Precision</InfoLabel>)
    const label = screen.getByRole('button', {name: 'Precision'})
    expect(label).toHaveAccessibleDescription(HELP)
    expect(label).toHaveStyle({cursor: 'help'})
    // It never submits a form it's drawn in.
    expect(label).toHaveAttribute('type', 'button')
  })

  it('takes the keyboard’s focus, and shows its help on it', async () => {
    renderWithUi(<InfoLabel help={HELP}>Precision</InfoLabel>)
    await userEvent.tab()
    expect(screen.getByRole('button', {name: 'Precision'})).toHaveFocus()
    expect(await screen.findByText(HELP, {ignore: '[hidden]'})).toBeInTheDocument()
  })

  it('takes several notes, each with its title', () => {
    const notes = [
      {title: 'Edited since the last refresh', text: '1 document was edited.'},
      {title: null, text: 'No Post yet.'},
    ]
    renderWithUi(<InfoLabel help={notes}>73 documents</InfoLabel>)
    expect(screen.getByRole('button', {name: '73 documents'})).toHaveAccessibleDescription(
      'Edited since the last refresh: 1 document was edited. No Post yet.',
    )
  })

  it('labels a control: a click on it still reaches the control', async () => {
    renderWithUi(
      <>
        <input type="checkbox" id="recalibrate" />
        <InfoLabel help={HELP} htmlFor="recalibrate">
          Recalibrate scheme
        </InfoLabel>
      </>,
    )
    const box = screen.getByRole('checkbox', {name: 'Recalibrate scheme'})
    await userEvent.click(screen.getByText('Recalibrate scheme'))
    expect(box).toBeChecked()
    // Tab reaches the box, then its label, whose help opens on focus.
    box.focus()
    await userEvent.tab()
    expect(screen.getByText('Recalibrate scheme')).toHaveFocus()
    expect(screen.getByText('Recalibrate scheme')).toHaveAccessibleDescription(HELP)
  })

  it('has nothing axe finds wrong, alone or labeling a control', async () => {
    const {container} = renderWithUi(
      <>
        <h3>
          <InfoLabel help={HELP}>Precision</InfoLabel>
        </h3>
        <input type="checkbox" id="untagged" />
        <InfoLabel help={HELP} htmlFor="untagged">
          Untagged documents only
        </InfoLabel>
      </>,
    )
    expect(await axeViolations(container)).toEqual([])
  })
})
