import {InfoOutlineIcon} from '@sanity/icons/InfoOutline'
import {WarningOutlineIcon} from '@sanity/icons/WarningOutline'
import {fireEvent, screen, within} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {describe, expect, it} from 'vitest'

import {axeViolations} from '../../test/axe'
import {renderWithUi} from '../../test/renderWithUi'

import {DetailsIcon, DetailsPopover} from './DetailsPopover'

const MESSAGES = [
  {icon: <WarningOutlineIcon />, title: 'Not embedded', text: 'Add it to the projection.'},
  {
    icon: <InfoOutlineIcon />,
    title: 'Concept issues',
    items: ['4 of 36 concepts have no example.', '2 concepts weren’t matched.'],
  },
]

const details = (link = false) => (
  <>
    <DetailsIcon
      icon={<WarningOutlineIcon />}
      name="Concepts: Needs attention"
      label="Concepts"
      messages={MESSAGES}
      link={link ? {href: 'https://example.com/docs', text: 'AutoTag docs'} : undefined}
    />
    <button type="button">Elsewhere</button>
  </>
)
const trigger = () => screen.getByRole('button', {name: 'Concepts: Needs attention'})
// jsdom has no layout, so the popover hides itself as if its trigger were off screen (D83):
// read by presence, never by visibility.
const box = () => screen.queryByRole('dialog', {name: 'Concepts', hidden: true})

// #308, D97: a tile's details open beside its icon, as Vision's help for Perspectives does.
describe('DetailsPopover', () => {
  it('opens on a click, never on hover or focus, with every message', async () => {
    renderWithUi(details())
    await userEvent.hover(trigger())
    await userEvent.tab()
    expect(trigger()).toHaveFocus()
    expect(box()).toBeNull()
    expect(trigger()).toHaveAttribute('aria-haspopup', 'dialog')
    expect(trigger()).toHaveAttribute('aria-expanded', 'false')

    await userEvent.click(trigger())
    expect(trigger()).toHaveAttribute('aria-expanded', 'true')
    const open = within(box() as HTMLElement)
    expect(open.getByText('Not embedded')).toBeInTheDocument()
    expect(open.getByText('Add it to the projection.')).toBeInTheDocument()
    // Several items are a real list, bulleted.
    expect(open.getByText('Concept issues')).toBeInTheDocument()
    const items = open.getAllByRole('listitem', {hidden: true})
    expect(items.map((item) => item.textContent)).toEqual([
      '•4 of 36 concepts have no example.',
      '•2 concepts weren’t matched.',
    ])
    expect(trigger()).toHaveAttribute('aria-controls', box()?.id)
  })

  it('closes on a second click, and on a click outside, but not on one inside', async () => {
    renderWithUi(details())
    await userEvent.click(trigger())
    await userEvent.click(screen.getByText('Add it to the projection.'))
    expect(box()).toBeInTheDocument()
    await userEvent.click(trigger())
    expect(box()).toBeNull()
    await userEvent.click(trigger())
    await userEvent.click(screen.getByRole('button', {name: 'Elsewhere'}))
    expect(box()).toBeNull()
  })

  it('takes the focus when it opens, and gives it back on Escape', async () => {
    renderWithUi(details())
    trigger().focus()
    await userEvent.keyboard('{Enter}')
    expect(box()).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    expect(box()).toBeNull()
    expect(trigger()).toHaveFocus()
  })

  // `@sanity/ui`'s Dialog listens on the window and doesn't ask whether an Escape was handled.
  it('keeps the Escape it answers to itself, so nothing behind it closes too', async () => {
    const heard: string[] = []
    const listen = (event: KeyboardEvent) => heard.push(event.key)
    window.addEventListener('keydown', listen)
    renderWithUi(details())
    await userEvent.click(trigger())
    await userEvent.keyboard('{Escape}')
    expect(box()).toBeNull()
    expect(heard).toEqual([])
    // With nothing open, it's the next one's to answer.
    await userEvent.keyboard('{Escape}')
    window.removeEventListener('keydown', listen)
    expect(heard).toEqual(['Escape'])
  })

  // Portaled to the page's end, Tab past it would leave the page. jsdom gives a hidden link no
  // focus, so these send the key alone: an unhandled one is the browser's, on to the next stop.
  it('closes on a Tab past either end, back at its icon, and lets Tab reach its link', async () => {
    renderWithUi(details(true))
    const tab = (from: Element | null, shiftKey = false) =>
      fireEvent.keyDown(from as Element, {key: 'Tab', shiftKey})
    await userEvent.click(trigger())
    expect(box()).toHaveFocus()
    expect(tab(box())).toBe(true)
    expect(box()).toBeInTheDocument()
    expect(tab(screen.getByRole('link', {name: 'AutoTag docs', hidden: true}))).toBe(false)
    expect(box()).toBeNull()
    expect(trigger()).toHaveFocus()

    await userEvent.click(trigger())
    expect(tab(box(), true)).toBe(false)
    expect(box()).toBeNull()
    expect(trigger()).toHaveFocus()
  })

  it('opens from whatever it’s given, such as a whole tile', async () => {
    renderWithUi(
      <DetailsPopover label="Documents" messages={MESSAGES}>
        {(trigger) => (
          <button type="button" {...trigger}>
            85 in scope
          </button>
        )}
      </DetailsPopover>,
    )
    const tile = screen.getByRole('button', {name: '85 in scope'})
    await userEvent.click(tile)
    expect(screen.getByRole('dialog', {name: 'Documents', hidden: true})).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    expect(tile).toHaveFocus()
  })

  it('has nothing axe finds wrong, closed or open', async () => {
    renderWithUi(details(true))
    expect(await axeViolations(document.body)).toEqual([])
    await userEvent.click(trigger())
    expect(await axeViolations(document.body)).toEqual([])
  })
})
