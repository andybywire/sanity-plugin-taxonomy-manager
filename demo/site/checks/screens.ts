import {mkdirSync} from 'node:fs'

import type {Page} from 'playwright-core'

import {checked, inParallel, openBrowser, samplePages, site} from './browser.ts'

/**
 * Screenshots of each kind of page at three or four widths, in `.screens/`, and a check that
 * nothing is wider than the screen. The site has to be running.
 *
 *   pnpm check:screens [name …]   only these pages
 */
const WIDTHS = {
  phone: 375,
  tablet: 820,
  desktop: 1440,
  // The narrowest that WCAG asks a page to fit without scrolling sideways.
  ...(checked === 'health' || checked === 'university' ? {} : {narrow: 320}),
}
const only = process.argv.slice(2)

const folder = checked === 'health' ? '.screens' : `.screens/${checked}`
mkdirSync(folder, {recursive: true})
const browser = await openBrowser()
const jobs = Object.entries(samplePages)
  .filter(([name]) => only.length === 0 || only.includes(name))
  .flatMap(([name, path]) =>
    Object.entries(WIDTHS).map(([size, width]) => ({name, path, size, width})),
  )
const wide: string[] = []
// One set of pages, so that a photograph many of them show is asked for once.
const shared = checked === 'travel' || checked === 'museum' ? await browser.newContext() : undefined
await inParallel(jobs, 6, async ({name, path, size, width}) => {
  const page = shared
    ? await shared.newPage()
    : await browser.newPage({viewport: {width, height: 900}})
  if (shared) await page.setViewportSize({width, height: 900})
  await page.goto(site + path)
  await page.evaluate(() => document.fonts.ready)
  if (shared) await seePictures(page)
  const over = await page.evaluate(() => {
    const limit = document.documentElement.clientWidth
    const past = [...document.querySelectorAll('body *')].filter(
      (element) =>
        !element.closest('pre, .skip') && element.getBoundingClientRect().right > limit + 1,
    )
    return document.documentElement.scrollWidth > limit
      ? past.slice(0, 3).map(({tagName, className}) => `${tagName}.${className}`)
      : null
  })
  if (over) wide.push(`${name} at ${size}: ${over.join(', ')}`)
  const height = await page.evaluate(() => document.documentElement.scrollHeight)
  await page.screenshot({
    path: `${folder}/${name}-${size}.png`,
    fullPage: true,
    // Chrome can't draw much more than this at once. A list of photographs on a phone is longer.
    ...(height > 16_000 ? {clip: {x: 0, y: 0, width, height: 16_000}} : {}),
  })
  await page.close()
})
await browser.close()

/** Asks for every photograph on a page, and waits: they'd otherwise come as it's scrolled. */
async function seePictures(page: Page) {
  await page.evaluate(() =>
    document.querySelectorAll('img').forEach((image) => (image.loading = 'eager')),
  )
  // Drawn as well as fetched, or a large one can still be missing from the picture.
  const drawn = page.evaluate(() =>
    Promise.all(
      [...document.images].filter((one) => one.checkVisibility()).map((one) => one.decode()),
    )
      .then(() => true)
      .catch(() => false),
  )
  const late = new Promise<false>((resolve) => setTimeout(() => resolve(false), 30_000).unref())
  if (!(await Promise.race([drawn, late])))
    console.log(`Some photographs on ${page.url()} didn't come`)
}
console.log(`${jobs.length} screenshots in demo/site/${folder}/`)
console.log(
  wide.length > 0 ? `Too wide:\n  ${wide.join('\n  ')}` : 'Nothing is wider than its screen',
)
process.exitCode = wide.length > 0 ? 1 : 0
