import {InfoOutlineIcon} from '@sanity/icons/InfoOutline'
import {screen} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {describe, expect, it} from 'vitest'

import {axeViolations} from '../../test/axe'
import {renderWithUi} from '../../test/renderWithUi'

import {HelpTip} from './HelpTip'

// #295: a tooltip's icon that keyboard and screen-reader users can reach.
describe('HelpTip', () => {
  const notes = [
    {title: 'Not embedded', text: 'Add it to the projection.'},
    {title: null, text: '73 documents'},
  ]

  it('is a button named for what it stands for, described by its tooltip’s text', () => {
    renderWithUi(<HelpTip icon={<InfoOutlineIcon />} label="Article: status" notes={notes} />)
    const trigger = screen.getByRole('button', {name: 'Article: status'})
    expect(trigger).toHaveAccessibleDescription(
      'Not embedded: Add it to the projection. 73 documents',
    )
  })

  it('takes focus from the keyboard', async () => {
    renderWithUi(<HelpTip icon={<InfoOutlineIcon />} label="About Precision" notes={notes} />)
    await userEvent.tab()
    expect(screen.getByRole('button', {name: 'About Precision'})).toHaveFocus()
  })

  it('has nothing axe finds wrong', async () => {
    const {container} = renderWithUi(
      <HelpTip icon={<InfoOutlineIcon />} label="About Precision" notes={notes} />,
    )
    expect(await axeViolations(container)).toEqual([])
  })
})
