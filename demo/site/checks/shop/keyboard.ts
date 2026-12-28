import type {Browser} from 'playwright-core'

import {site} from '../browser.ts'

/** The sentence by keyboard alone, with what a screen reader is told at each step. */
export async function keyboard(browser: Browser, problems: string[]): Promise<void> {
  const page = await browser.newPage({viewport: {width: 1280, height: 900}})
  const wrong = (problem: string) => problems.push(`Keyboard: ${problem}`)
  const reach = (what: string, test: (url: URL) => boolean) =>
    page.waitForURL(test, {timeout: 5000}).catch(() => wrong(`${what} failed, at ${page.url()}`))
  const focused = (what: string, id: string) =>
    page
      .waitForFunction((wanted) => document.activeElement?.id === wanted, id, {timeout: 5000})
      .catch(() => wrong(`${what} should move to #${id}`))

  await page.goto(site)
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  if ((await page.evaluate(() => document.activeElement?.id)) !== 'content')
    wrong('the skip link does not move past the header')

  // Each blank has a name that says what it holds and what it's for.
  const names = await page
    .locator('h1 a')
    .evaluateAll((links) =>
      links.map((link) => [
        link.getAttribute('aria-label') ?? '',
        link.textContent ?? '',
        link.getAttribute('aria-expanded'),
      ]),
    )
  console.log(`Blanks, as a screen reader names them: ${names.map(([name]) => name).join(' | ')}`)
  if (names.length !== 4) wrong(`${names.length} blanks, not 4`)
  for (const [name, text, expanded] of names)
    if (!name!.startsWith(text!) || !name!.includes('(') || expanded !== 'false')
      wrong(`the blank "${text}" is named "${name}", expanded ${expanded}`)

  // Open a blank, choose from it, and be back at the blank.
  await page.locator('#blank-help').focus()
  await page.keyboard.press('Enter')
  await reach('opening a blank', (url) => url.searchParams.get('open') === 'help')
  await focused('opening a blank', 'ask')
  if ((await page.locator('#blank-help').getAttribute('aria-expanded')) !== 'true')
    wrong('the open blank does not say it is expanded')
  await page.getByRole('link', {name: /^Dry Skin/}).focus()
  await page.keyboard.press('Enter')
  await reach(
    'choosing',
    (url) => url.searchParams.get('help') === 'dry-skin' && !url.searchParams.has('open'),
  )
  await focused('choosing', 'blank-help')
  if (!(await page.locator('#blank-help').getAttribute('aria-label'))?.startsWith('dry skin'))
    wrong('the filled blank is not named by its choice')
  const said = await page.locator('[role=status] #results').textContent()
  if (!/^\d+ products? fits?$/.test(said ?? '')) wrong(`the count is announced as "${said}"`)

  // Escape closes, and goes back.
  await page.locator('#blank-made').focus()
  await page.keyboard.press('Enter')
  await focused('opening another', 'ask')
  await page.keyboard.press('Escape')
  await reach('closing', (url) => !url.searchParams.has('open'))
  await focused('Escape', 'blank-made')

  // Type a word, and choose what it offers.
  await page.locator('#find').focus()
  await page.keyboard.type('unscented')
  await page
    .getByText('Unscented is another name for Fragrance-Free.')
    .waitFor({timeout: 5000})
    .catch(() => wrong('typing does not say why it offers a term'))
  if ((await page.evaluate(() => document.activeElement?.id)) !== 'find')
    wrong('typing loses its place')
  if ((await page.locator('#find').inputValue()) !== 'unscented') wrong('typing loses letters')
  await page.locator('.offers a').first().focus()
  await page.keyboard.press('Enter')
  await reach(
    'choosing what was typed',
    (url) => url.searchParams.get('stand') === 'fragrance-free',
  )
  if (!(await page.locator('#blank-stand').getAttribute('class'))?.includes('is-filled'))
    await page.locator('#blank-stand.is-filled').waitFor({timeout: 5000})
  if ((await page.locator('#find').inputValue()) !== '')
    wrong('the typed word stays after choosing')

  // Enter fills the blank when a word can mean one thing, says why, and goes to it.
  await page.goto(site)
  await page.locator('#find').focus()
  await page.keyboard.type('dandruff')
  await page.keyboard.press('Enter')
  await reach('Enter on one match', (url) => url.searchParams.get('help') === 'flaky-scalp')
  await focused('Enter on one match', 'blank-help')
  if (
    (await page.locator('.offers-say').textContent()) !==
    'Dandruff is another name for Flaky Scalp.'
  )
    wrong('a filled blank does not say why')
  if ((await page.locator('#find').inputValue()) !== '') wrong('the word stays after filling')
  await page.goBack()
  await reach('Back from a filled blank', (url) => !url.searchParams.has('help'))
  // With several, it stays and lists them.
  await page.goto(site)
  await page.locator('#find').focus()
  await page.keyboard.type('dry')
  await page.keyboard.press('Enter')
  await reach(
    'Enter on several',
    (url) => url.searchParams.get('find') === 'dry' && !url.searchParams.has('go'),
  )
  // From another page, the box does the same.
  await page.goto(`${site}/products/shea-cream-bar`)
  await page.locator('#find').focus()
  await page.keyboard.type('BO')
  await page.keyboard.press('Enter')
  await page
    .locator('#blank-help.is-filled')
    .waitFor({timeout: 5000})
    .catch(() => wrong('the box on other pages does not fill a blank'))
  await focused('Enter on another page', 'blank-help')
  await page.goto(`${site}/?help=dry-skin`)

  // The switches, then Back, then open what was found.
  for (const [name, test] of [
    ['No added scent', (url: URL) => url.searchParams.get('scent') === 'none'],
    ['Show why', (url: URL) => url.searchParams.get('why') === 'on'],
  ] as const) {
    await page.getByRole('switch', {name}).focus()
    await page.keyboard.press('Space')
    await reach(`turning on "${name}"`, test)
    if (
      (await page.evaluate(() => document.activeElement?.getAttribute('aria-checked'))) !== 'true'
    )
      wrong(`"${name}" loses focus, or its state, when pressed`)
  }
  await page.goBack()
  await reach(
    'Back',
    (url) => !url.searchParams.has('why') && url.searchParams.get('help') === 'dry-skin',
  )
  await page.locator('.product-row a').first().focus()
  await page.keyboard.press('Enter')
  await reach('opening a product', (url) => url.pathname.startsWith('/products/'))
  await page.close()

  // The same without scripts: links and forms alone.
  const context = await browser.newContext({javaScriptEnabled: false})
  const plain = await context.newPage()
  await plain.goto(site)
  await plain.locator('#blank-help').click()
  await plain.getByRole('link', {name: /^Dry Skin/}).click()
  // One match, so this fills the blank by itself.
  await plain.locator('#find').fill('body wash')
  await plain.locator('.find button').click()
  const url = new URL(plain.url())
  if (url.searchParams.get('help') !== 'dry-skin' || url.searchParams.get('step') !== 'cleanse')
    wrong(`without scripts, the sentence ends at ${plain.url()}`)
  if ((await plain.locator('.product-row').count()) === 0) wrong('without scripts, no results')
  await context.close()
  console.log('The sentence, by keyboard and without scripts: tried')
}
