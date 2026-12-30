import type {Browser} from 'playwright-core'

import {wingsOf} from '../../lib/building.ts'
import {openMuseums} from '../../lib/open.ts'
import {sites} from '../../settings.ts'
import {site} from '../browser.ts'

/** The plan and a wall by keyboard alone, with what a screen reader is told, then without scripts. */
export async function keyboard(browser: Browser, problems: string[]): Promise<void> {
  const page = await browser.newPage({viewport: {width: 1280, height: 900}})
  const wrong = (problem: string) => problems.push(`Keyboard: ${problem}`)
  const reach = (what: string, test: (url: URL) => boolean) =>
    page.waitForURL(test, {timeout: 5000}).catch(() => wrong(`${what} failed, at ${page.url()}`))

  await page.goto(site)
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  if ((await page.evaluate(() => document.activeElement?.id)) !== 'content')
    wrong('the skip link does not move past the header')

  // The front door: another work, a wing opened in place, and a room in it.
  await page.goto(`${site}/?work=coronation-of-the-virgin-1944-79`)
  const doors = page.getByRole('navigation', {name: 'Its themes'}).getByRole('link')
  const said = await doors.allTextContents()
  if (!/^Christian Subjects \d+ works$/.test(said[0] ?? '')) wrong(`a door says “${said[0]}”`)
  await page.getByRole('link', {name: 'Another work'}).focus()
  await page.keyboard.press('Enter')
  await reach(
    'another work',
    (url) => url.searchParams.get('work') === 'in-the-surf-recto-2001-41-a',
  )
  await page.waitForFunction(() =>
    document.querySelector('.great-card')!.textContent!.includes('Surf'),
  )
  if ((await page.evaluate(() => document.activeElement?.textContent)) !== 'Another work')
    wrong('another work loses the keyboard’s place')
  const wing = page.getByRole('link', {name: /^Natural World \d+ works$/})
  await wing.focus()
  await page.keyboard.press('Enter')
  await reach('opening a wing', (url) => url.searchParams.get('wing') === 'natural-world')
  await page.locator('.rooms').waitFor()
  if ((await wing.getAttribute('aria-expanded')) !== 'true') wrong('an open wing is not said to be')
  if (
    !(await page.evaluate(() => document.activeElement?.textContent))?.startsWith('Natural World')
  )
    wrong('opening a wing loses the keyboard’s place')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  const nextRoom = await page.evaluate(() => document.activeElement?.textContent)
  if (!nextRoom?.startsWith('Animals')) wrong(`after an open wing comes “${nextRoom}”, not a room`)
  await page.keyboard.press('Enter')
  await reach('a room from a wing', (url) => url.pathname === '/rooms/animals')

  // The plan, as Chrome tells a screen reader: lists within lists, each theme with its count.
  await page.goto(`${site}/plan`)
  const plan = page.getByRole('navigation', {name: 'Plan of the museum'})
  const spoken = await plan.ariaSnapshot()
  console.log(
    `The plan, as a screen reader is told:\n${spoken.split('\n').slice(0, 22).join('\n')}`,
  )
  const wings = await plan.locator('> div > ul > li').count()
  if (wings !== 8) wrong(`the plan has ${wings} wings, not 8`)
  if (!/link "Portraits \d+ works"/.test(spoken)) wrong('a room is not named with its count')
  if (!/link "[^"]+ \d+ works?/.test(spoken)) wrong('a room with nothing in it is not listed')
  const nested = await plan.locator('li li li').count()
  const {reviewed} = await openMuseums(sites.museum)
  const third = wingsOf(reviewed).wings.flatMap(({rooms}) => rooms.flatMap((one) => one.rooms))
  if (nested !== third.length) wrong(`${nested} rooms are inside a room, not ${third.length}`)
  if (/- img/.test(spoken)) wrong('the doors are read out')

  // By Tab, rooms come in the vocabulary's order, and Enter goes in.
  await plan.getByRole('link', {name: /^Animals /}).focus()
  await page.keyboard.press('Tab')
  const next = await page.evaluate(
    () => document.activeElement?.querySelector('.name')?.textContent,
  )
  if (next !== 'Big Cats') wrong(`after Animals comes ${next}, not the first room inside it`)
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Enter')
  await reach('going into a room', (url) => url.pathname === '/rooms/animals')

  // The doors, then the wall.
  const above = page.getByRole('navigation', {name: 'Part of'}).getByRole('link')
  if (!/Natural World/.test((await above.textContent()) ?? '')) wrong('no door leads up')
  const inside = page.getByRole('navigation', {name: 'Contains'}).getByRole('link')
  if ((await inside.count()) !== 3) wrong('Animals has not three rooms inside it')
  const wall = page.getByRole('region', {name: /^\d+ works, oldest first$/})
  const works = await wall.getByRole('list').ariaSnapshot()
  console.log(`A wall, as a screen reader is told:\n${works.split('\n').slice(0, 6).join('\n')}`)
  if (!/link "Statue of Heqat, the Frog Goddess Egypt, c\. 2950 BCE"/.test(works))
    wrong('a work is not named with its place and date')
  await page.getByRole('link', {name: 'Relative size'}).focus()
  await page.keyboard.press('Enter')
  await reach('showing them at relative size', (url) => url.searchParams.get('wall') === 'relative')
  await page.waitForFunction(() => document.querySelector('.wall.is-relative'), undefined, {
    timeout: 5000,
  })
  if ((await page.evaluate(() => document.activeElement?.textContent)) !== 'Relative size')
    wrong('changing the wall loses the keyboard’s place')
  if (!/c\. 2950 BCE About \d+ cm high"/.test(await wall.getByRole('list').ariaSnapshot()))
    wrong('at relative size, a work is not named with its height')

  await wall.getByRole('link', {name: /^Statue of Heqat/}).focus()
  await page.keyboard.press('Enter')
  await reach('opening a work', (url) => url.pathname.startsWith('/works/statue-of-heqat'))
  await page.locator('.themes a').first().focus()
  await page.keyboard.press('Enter')
  await reach('going back by its theme', (url) => url.pathname === '/rooms/animals')

  // Type a word, and see why it offers a theme. Enter goes in, from here or from any other page.
  await page.goto(`${site}/plan`)
  await page.locator('#find').focus()
  await page.keyboard.type('madonna')
  await page
    .getByText('Madonna is another name for Virgin and Child.')
    .waitFor({timeout: 5000})
    .catch(() => wrong('typing does not say why it offers a theme'))
  if ((await page.locator('#find').inputValue()) !== 'madonna') wrong('typing loses letters')
  if ((await page.locator('.box.is-lit .name').allTextContents()).join() !== 'Virgin and Child')
    wrong('typing does not light the room it found')
  await page.keyboard.press('Enter')
  await reach('Enter on one theme', (url) => url.pathname === '/rooms/virgin-and-child')
  await page.goto(`${site}/exhibitions`)
  await page.locator('#find').focus()
  await page.keyboard.type('Egyptian')
  await page.keyboard.press('Enter')
  await reach('Enter elsewhere', (url) => url.pathname === '/places/egypt')
  await page.locator('#find').focus()
  await page.keyboard.type('spaceship')
  await page.keyboard.press('Enter')
  await reach('Enter on nothing', (url) => url.search === '?find=spaceship')

  await page.goto(`${site}/rooms/animals`)
  await page.getByRole('switch', {name: 'Show why'}).focus()
  await page.keyboard.press('Space')
  await reach('turning on "why"', (url) => url.searchParams.get('why') === 'on')
  if ((await page.evaluate(() => document.activeElement?.getAttribute('aria-checked'))) !== 'true')
    wrong('the switch loses focus, or its state, when pressed')

  // A long wall hangs more as its end comes near.
  await page.goto(`${site}/rooms/portraits?why=on&judge=on&tags=autotag`)
  const hung = page.locator('.hung')
  const first = await hung.count()
  await page.locator('.more').scrollIntoViewIfNeeded()
  await page
    .waitForFunction((before) => document.querySelectorAll('.hung').length > before, first, {
      timeout: 8000,
    })
    .catch(() => wrong('a long wall hangs no more as it’s scrolled'))
  await page.close()

  // The same without scripts: links and forms alone.
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: {width: 375, height: 800},
  })
  const plain = await context.newPage()
  await plain.goto(`${site}/?work=irises-1954-603-1`)
  await plain.getByRole('link', {name: 'Another work'}).click()
  await plain.getByRole('link', {name: /^People \d+ works$/}).click()
  const {searchParams} = new URL(plain.url())
  if (
    searchParams.get('work') !== 'portrait-of-a-man-1940-539' ||
    searchParams.get('wing') !== 'people'
  )
    wrong(`without scripts, the front door leads to ${plain.url()}`)
  if ((await plain.locator('.rooms .card').count()) < 5) wrong('without scripts, a wing stays shut')
  await plain.locator('#find').fill('sword')
  await plain.locator('.find button').click()
  if (new URL(plain.url()).pathname !== '/rooms/arms')
    wrong(`without scripts, a word leads to ${plain.url()}`)
  await plain.goto(`${site}/rooms/portraits?why=on&judge=on&tags=autotag`)
  await plain.locator('.more').click()
  if ((await plain.locator('.hung').count()) !== 120) wrong('without scripts, no more are hung')
  await context.close()
  console.log('The plan and a wall, by keyboard and without scripts: tried')
}
