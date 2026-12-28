import {mkdirSync} from 'node:fs'

import {checked, inParallel, openBrowser, samplePages, site} from './browser.ts'

/**
 * Screenshots of each kind of page at three widths, in `.screens/`, and a check that nothing is
 * wider than the screen. The site has to be running.
 *
 *   pnpm check:screens [name …]   only these pages
 */
const WIDTHS = {
  phone: 375,
  tablet: 820,
  desktop: 1440,
  // The narrowest that WCAG asks a page to fit without scrolling sideways.
  ...(checked === 'shop' ? {narrow: 320} : {}),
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
await inParallel(jobs, 6, async ({name, path, size, width}) => {
  const page = await browser.newPage({viewport: {width, height: 900}})
  await page.goto(site + path)
  await page.evaluate(() => document.fonts.ready)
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
  await page.screenshot({path: `${folder}/${name}-${size}.png`, fullPage: true})
  await page.close()
})
await browser.close()
console.log(`${jobs.length} screenshots in demo/site/${folder}/`)
console.log(
  wide.length > 0 ? `Too wide:\n  ${wide.join('\n  ')}` : 'Nothing is wider than its screen',
)
process.exitCode = wide.length > 0 ? 1 : 0
