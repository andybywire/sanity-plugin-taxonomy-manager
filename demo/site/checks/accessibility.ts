import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'

import type {AxeResults} from 'axe-core'

import {checked, inParallel, openBrowser, samplePages, site} from './browser.ts'

/**
 * axe on each kind of page, at phone and desktop widths, then the keyboard: every control reached
 * by Tab, in order, with an outline to see, and the site's main jobs done without a mouse. The
 * site has to be running.
 */
const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
const browser = await openBrowser()
const problems: string[] = []
const unsure = new Map<string, number>()

const jobs = Object.entries(samplePages).flatMap(([name, path]) =>
  [375, 1440].map((width) => ({name, path, width})),
)
await inParallel(jobs, 6, async ({name, path, width}) => {
  const page = await browser.newPage({viewport: {width, height: 900}})
  await page.goto(site + path)
  await page.addScriptTag({content: axe})
  const results = await page.evaluate(() =>
    (window as unknown as {axe: {run: () => Promise<AxeResults>}}).axe.run(),
  )
  for (const {id, help, nodes} of results.violations)
    problems.push(`${name} at ${width}: ${id}, ${help}: ${nodes[0].html.slice(0, 120)}`)
  for (const {id, nodes} of results.incomplete) unsure.set(id, (unsure.get(id) ?? 0) + nodes.length)
  await page.close()
})
console.log(`axe: ${jobs.length} runs on ${Object.keys(samplePages).length} pages`)
console.log(`axe couldn't decide: ${JSON.stringify(Object.fromEntries(unsure))}`)

let stops = 0
await inParallel(Object.entries(samplePages), 6, async ([name, path]) => {
  const page = await browser.newPage({viewport: {width: 1280, height: 900}})
  await page.goto(site + path)
  const controls = () =>
    page.evaluate(
      () =>
        [
          ...document.querySelectorAll('a[href], button, input:not([type=hidden]), [tabindex="0"]'),
        ].filter(
          // One that's only for a mouse, such as a picture beside its own title's link, isn't a stop.
          (element) => element.checkVisibility() && element.getAttribute('tabindex') !== '-1',
        ).length,
    )
  let expected = await controls()
  const reached = new Set<number>()
  let last = -1
  for (let press = 0; press < expected + 5; press++) {
    // More of a long wall in the museum comes near its end, in less time than a person takes there.
    if (checked === 'museum' && expected - press < 25 && (await page.locator('.more').count()) > 0)
      await page.waitForTimeout(250)
    await page.keyboard.press('Tab')
    const at = await page.evaluate(() => {
      const element = document.activeElement
      if (!element || element === document.body) return null
      // Only the page's body: Next takes tags out of its head as it goes.
      const all = [...document.body.querySelectorAll('*')]
      const style = getComputedStyle(element)
      return {
        index: all.indexOf(element),
        text: (element.textContent || element.getAttribute('aria-label') || '').slice(0, 40),
        outlined: style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2,
      }
    })
    if (!at || reached.has(at.index)) break
    if (at.index < last) problems.push(`${name}: Tab goes backward to "${at.text}"`)
    if (!at.outlined) problems.push(`${name}: no outline on "${at.text}"`)
    last = at.index
    reached.add(at.index)
    // A long wall in the museum hangs more as its end comes near.
    if (checked === 'museum') expected = Math.max(expected, await controls())
  }
  stops += reached.size
  if (reached.size !== expected)
    problems.push(`${name}: Tab reached ${reached.size} of ${expected} controls`)
  await page.close()
})
console.log(`Keyboard: ${stops} stops`)

if (checked === 'shop') await (await import('./shop/keyboard.ts')).keyboard(browser, problems)
else if (checked === 'travel')
  await (await import('./travel/keyboard.ts')).keyboard(browser, problems)
else if (checked === 'museum')
  await (await import('./museum/keyboard.ts')).keyboard(browser, problems)
else await searchByKeyboard(checked)
await browser.close()

console.log(problems.length > 0 ? problems.slice(0, 40).join('\n') : 'No problems found')
process.exitCode = problems.length > 0 ? 1 : 0

/** The main jobs of a site with a search page, by keyboard alone. */
async function searchByKeyboard(checked: 'health' | 'university') {
  /** What to search for on each site, and the page to open from what it finds. */
  const job = {
    health: {query: 'MI', link: /^Heart Attack/, opens: '/topics/heart-attack'},
    university: {query: 'water science', link: /^Hydrology/, opens: '/subjects/hydrology'},
  }[checked]

  const page = await browser.newPage({viewport: {width: 1280, height: 900}})
  const expectAt = async (what: string, test: (url: URL) => boolean) => {
    await page
      .waitForURL(test, {timeout: 5000})
      .catch(() => problems.push(`Keyboard: ${what} failed`))
  }
  await page.goto(site)
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  if ((await page.evaluate(() => document.activeElement?.id)) !== 'content')
    problems.push('Keyboard: the skip link does not move past the header')
  await page.getByRole('searchbox').first().focus()
  await page.keyboard.type(job.query)
  await page.keyboard.press('Enter')
  await expectAt(
    'searching',
    (url) => url.pathname === '/search' && url.searchParams.get('q') === job.query,
  )
  await page.getByRole('switch', {name: 'Show why'}).focus()
  await page.keyboard.press('Space')
  await expectAt('turning on "why"', (url) => url.searchParams.get('why') === 'on')
  if ((await page.evaluate(() => document.activeElement?.getAttribute('aria-checked'))) !== 'true')
    problems.push('Keyboard: the switch loses focus, or its state, when pressed')
  await page.getByRole('link', {name: job.link}).first().focus()
  await page.keyboard.press('Enter')
  await expectAt('opening what it found', (url) => url.pathname === job.opens && url.search !== '')

  if (checked === 'university') {
    await page.goto(`${site}/connections/course/buried-valleys`)
    await page.locator('a[data-node="program/inland-waters"]').focus()
    await page.keyboard.press('Enter')
    await expectAt('moving the map', (url) => url.pathname === '/connections/program/inland-waters')
    await page
      .waitForFunction(() => document.activeElement?.id === 'map-focus', undefined, {timeout: 5000})
      .catch(() => problems.push('Keyboard: moving the map loses the keyboard’s place'))
    await page.keyboard.press('Tab')
    if ((await page.evaluate(() => document.activeElement?.textContent)) !== 'Open page')
      problems.push('Keyboard: after moving the map, Tab goes somewhere unexpected')
    await page.keyboard.press('Enter')
    await expectAt(
      'opening a page from the map',
      (url) => url.pathname === '/programs/inland-waters',
    )
  }
}
