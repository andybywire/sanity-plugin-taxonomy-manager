import type {Browser} from 'playwright-core'

import {site} from '../browser.ts'

/** The year by keyboard alone, with what a screen reader is told of its rows, then without scripts. */
export async function keyboard(browser: Browser, problems: string[]): Promise<void> {
  const page = await browser.newPage({viewport: {width: 1280, height: 900}})
  const wrong = (problem: string) => problems.push(`Keyboard: ${problem}`)
  const reach = (what: string, test: (url: URL) => boolean) =>
    page.waitForURL(test, {timeout: 5000}).catch(() => wrong(`${what} failed, at ${page.url()}`))
  const focused = (what: string, id: string) =>
    page
      .waitForFunction((wanted) => document.activeElement?.id === wanted, id, {timeout: 5000})
      .catch(() => wrong(`${what} should move to #${id}`))
  const said = (text: string) =>
    page
      .locator('#found', {hasText: text})
      .waitFor({timeout: 5000})
      .catch(() => wrong(`it should say "${text}"`))

  await page.goto(site)
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  if ((await page.evaluate(() => document.activeElement?.id)) !== 'content')
    wrong('the skip link does not move past the header')

  // The rows, as Chrome tells a screen reader.
  const table = page.getByRole('table', {name: 'Every guide, by when its season starts'})
  if ((await table.getByRole('row').count()) !== 46) wrong('the table has not 45 rows and a header')
  const heads = await table.getByRole('columnheader').allTextContents()
  if (heads.join() !== 'Guide,Country,Best season') wrong(`its columns are ${heads.join()}`)
  const rows = await table.ariaSnapshot()
  const spoken = rows.split('\n').filter((line) => /^\s*- row /.test(line))
  console.log(`Rows, as a screen reader names them:\n${spoken.slice(0, 5).join('\n')}`)
  if (!rows.includes('- row "Jokkmokk\'s Winter Market Sweden First week of February"'))
    wrong('a row is not named by its guide, country and season')
  if (/- img/.test(rows)) wrong('the strips are read out')

  // A month has its whole name, and its count.
  const months = page.getByRole('navigation', {name: 'When can you go?'}).getByRole('link')
  const names = await months.evaluateAll((links) => links.map((link) => link.textContent))
  if (names.length !== 12) wrong(`${names.length} months can be chosen, not 12`)
  const october = page.getByRole('link', {name: /^October, \d+ guides$/})
  if ((await october.count()) !== 1) wrong('October is not named "October, 17 guides"')

  // Choose a month, an interest and a practice, and stay where each was chosen.
  await october.focus()
  await page.keyboard.press('Enter')
  await reach('choosing a month', (url) => url.searchParams.get('when') === 'october')
  await said('17 guides in October')
  if ((await page.evaluate(() => document.activeElement?.getAttribute('aria-current'))) !== 'true')
    wrong('choosing a month loses the keyboard’s place')
  await page.getByRole('link', {name: /^Hiking \d+$/}).focus()
  await page.keyboard.press('Enter')
  await said('for Hiking in October')
  await page.getByRole('link', {name: /^Trail Care \d+$/}).focus()
  await page.keyboard.press('Enter')
  await said('for Hiking with Trail Care in October')
  // One that would leave nothing is no link.
  if ((await page.getByRole('link', {name: /^Cycling 0$/}).count()) > 0)
    wrong('something that leaves nothing can be chosen')
  // Choosing it again takes it away, and Back brings it back.
  await page.getByRole('link', {name: /^Trail Care \d+$/}).focus()
  await page.keyboard.press('Enter')
  await reach('choosing it again', (url) => !url.searchParams.has('how'))
  await page.goBack()
  await reach('Back', (url) => url.searchParams.get('how') === 'trail-care')

  // From far down the page, choosing a month brings the first rows back.
  await page.goto(site)
  await page.evaluate(() => scrollTo(0, 2500))
  await page.getByRole('link', {name: /^July, /}).focus()
  await page.keyboard.press('Enter')
  await said('16 guides in July')
  await page
    .waitForFunction(
      () => Math.abs(document.getElementById('year')!.getBoundingClientRect().top) < 2,
      undefined,
      {timeout: 5000},
    )
    .catch(() => wrong('choosing from far down leaves the rows that fit out of view'))

  // Type a word, and choose what it offers.
  await page.goto(site)
  await page.locator('#find').focus()
  await page.keyboard.type('trekking')
  await page
    .getByText('Trekking is another name for Hiking.')
    .waitFor({timeout: 5000})
    .catch(() => wrong('typing does not say why it offers a term'))
  if ((await page.evaluate(() => document.activeElement?.id)) !== 'find')
    wrong('typing loses its place')
  if ((await page.locator('#find').inputValue()) !== 'trekking') wrong('typing loses letters')
  await page.locator('a.offer').first().focus()
  await page.keyboard.press('Enter')
  await reach('choosing an offer', (url) => url.searchParams.get('for') === 'hiking')
  await focused('choosing an offer', 'found')
  if ((await page.locator('#find').inputValue()) !== '') wrong('the word stays after choosing')

  // Enter chooses when a word can mean one thing, and says why.
  await page.goto(site)
  await page.locator('#find').focus()
  await page.keyboard.type('usa')
  await page.keyboard.press('Enter')
  await reach('Enter on one match', (url) => url.searchParams.get('in') === 'united-states')
  await focused('Enter on one match', 'found')
  await said('2 guides in the United States')
  if ((await page.getByText('The guides call it the United States.').count()) !== 1)
    wrong('Enter does not say why')
  // From another page too. With a guide, it opens it, and with several things it lists them.
  await page.goto(`${site}/stories/low-tide`)
  await page.locator('#find').focus()
  await page.keyboard.type('safari')
  await page.keyboard.press('Enter')
  await reach('Enter elsewhere', (url) => url.searchParams.get('for') === 'wildlife-watching')
  await focused('Enter elsewhere', 'found')
  await page.locator('#find').focus()
  await page.keyboard.type('gorillas')
  await page.keyboard.press('Enter')
  await reach('Enter on a guide', (url) => url.pathname.startsWith('/guides/bwindi'))
  await page.goto(site)
  await page.locator('#find').focus()
  await page.keyboard.type('scotland')
  await page.keyboard.press('Enter')
  await reach('Enter on several', (url) => url.search === '?find=scotland')

  // The switch, then a row.
  await page.goto(`${site}/?when=october`)
  await page.getByRole('switch', {name: 'Show why'}).focus()
  await page.keyboard.press('Space')
  await reach('turning on "why"', (url) => url.searchParams.get('why') === 'on')
  if ((await page.evaluate(() => document.activeElement?.getAttribute('aria-checked'))) !== 'true')
    wrong('the switch loses focus, or its state, when pressed')
  await page.locator('.row a').first().focus()
  await page.keyboard.press('Enter')
  await reach('opening a guide', (url) => url.pathname.startsWith('/guides/') && url.search !== '')
  await page.close()

  // The same without scripts: links and forms alone. On a phone, the questions open too.
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: {width: 375, height: 800},
  })
  const plain = await context.newPage()
  await plain.goto(site)
  await plain.getByRole('link', {name: /^October, /}).click()
  await plain.getByRole('link', {name: 'What would you go for?'}).click()
  await plain.getByRole('link', {name: /^Hiking \d+$/}).click()
  await plain.locator('#find').fill('trail care')
  await plain.locator('.find button').click()
  const url = new URL(plain.url())
  if (
    ['when', 'for', 'how'].map((one) => url.searchParams.get(one)).join() !==
    'october,hiking,trail-care'
  )
    wrong(`without scripts, the choices end at ${plain.url()}`)
  if ((await plain.locator('.row').count()) === 0) wrong('without scripts, no rows')
  await context.close()
  console.log('The year, by keyboard and without scripts: tried')
}
