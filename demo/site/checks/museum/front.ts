import {GREAT, greatWorks, largeUrl, picturesFor, roomThemes} from '../../lib/front.ts'
import {openMuseums} from '../../lib/open.ts'
import {sites} from '../../settings.ts'
import {inParallel, openBrowser, site} from '../browser.ts'

/**
 * The home page's first screen, for every great work at every shape of window: what matters in the
 * picture is in view, whole, with no door, card or word box over it, and what to type can be read
 * without scrolling. Then the page as a whole: no picture is on it twice, and with each wing open,
 * every room with works has its picture. The site has to be running, on the same data as this reads.
 */
const WINDOWS: readonly [number, number][] = [
  [320, 568],
  [390, 844],
  [430, 932],
  [768, 1024],
  [1024, 768],
  [1280, 720],
  [1440, 900],
  [1920, 1080],
  [2560, 1200],
]
const {reviewed, autotag} = await openMuseums(sites.museum)
const greats = greatWorks(reviewed)
const problems: string[] = []
const browser = await openBrowser()

await inParallel(
  greats.flatMap((one) => WINDOWS.map((size) => ({...one, size}))),
  6,
  async ({great, work, size: [width, height]}) => {
    const page = await browser.newPage({viewport: {width, height}})
    await page.route('**/_next/image**', (route) => route.abort())
    await page.goto(`${site}/?work=${work.slug}`)
    await page.evaluate(() => document.fonts.ready)
    const isNarrow = width < 900 || width < height
    const keep = (isNarrow && great.keepNarrow) || great.keep
    const seen = await page.evaluate((part) => {
      const box = (query: string) => document.querySelector(query)!.getBoundingClientRect()
      const picture = box('.great-picture img')
      const kept = {
        left: picture.left + part.x * picture.width,
        right: picture.left + (part.x + part.width) * picture.width,
        top: picture.top + part.y * picture.height,
        bottom: picture.top + (part.y + part.height) * picture.height,
      }
      const over = [...document.querySelectorAll('.great-doors a, .great-card, .ask')]
        .map((one) => ({
          name: one.textContent!.trim().slice(0, 25),
          ...one.getBoundingClientRect().toJSON(),
        }))
        .filter(
          (one) =>
            Math.min(one.right, kept.right) - Math.max(one.left, kept.left) > 2 &&
            Math.min(one.bottom, kept.bottom) - Math.max(one.top, kept.top) > 2,
        )
      const stage = box('.great-stage')
      return {
        cut: Math.round(
          Math.max(
            stage.left - kept.left,
            kept.right - stage.right,
            stage.top - kept.top,
            kept.bottom - stage.bottom,
          ),
        ),
        over: over.map(({name}) => name),
        asks: box('.ask label').bottom <= innerHeight + 1,
        share: stage.height / innerHeight,
        fills: picture.left <= 0 && picture.right >= stage.right - 1,
        doors: [...document.querySelectorAll('.great-doors a')].every(
          (one) => one.getBoundingClientRect().right <= innerWidth + 1,
        ),
        hidden: [...document.querySelectorAll('.great-doors a')].filter(
          (one) => one.getBoundingClientRect().bottom > box('.ask').top + 1,
        ).length,
      }
    }, keep)
    await page.close()
    const wrong = (problem: string) =>
      problems.push(`${work.title.slice(0, 40)} at ${width}×${height}: ${problem}`)
    if (seen.cut > 2) wrong(`${seen.cut} px of what matters is cut off`)
    if (seen.over.length > 0) wrong(`what matters is under ${seen.over.join(', ')}`)
    if (!seen.asks) wrong('what to type isn’t in sight')
    if (!seen.fills) wrong('the picture doesn’t fill the screen')
    if (!seen.doors) wrong('a door is wider than the screen')
    if (seen.hidden > 0) wrong('a door is under the word box')
    if (seen.share < 0.5)
      wrong(`the picture has only ${Math.round(seen.share * 100)}% of the screen`)
  },
)
await browser.close()
console.log(
  `${greats.length} of ${GREAT.length} great works, at ${WINDOWS.length} shapes of window`,
)

for (const {work} of greats) {
  const url = largeUrl(work.picture!)
  const {ok, status} = await fetch(url, {method: 'HEAD'})
  if (!ok) problems.push(`${work.title}: its large picture answers ${status}`)
}

for (const [tags, museum] of Object.entries({reviewed, autotag})) {
  const themes = roomThemes(museum).filter((theme) => museum.within(theme).length > 0)
  for (const {work} of greatWorks(museum)) {
    const pictures = picturesFor(museum, [...museum.vocabulary.tops, ...themes], new Set([work]))
    const without = themes.filter((theme) => !pictures.has(theme))
    // AutoTag gives a few themes to one work each, and that may be the great one.
    if (without.length > 0 && tags === 'reviewed')
      problems.push(`${tags}: no picture for ${without.map(({label}) => label).join(', ')}`)
  }
  const views = tags === 'autotag' ? '&why=on&judge=on&tags=autotag' : ''
  for (const wing of museum.vocabulary.tops) {
    const html = await (
      await fetch(`${site}/?work=${greats[0].work.slug}&wing=${wing.slug}${views}`)
    ).text()
    const urls = [
      ...html.replace(/<link[^>]*>/g, '').matchAll(/<img[^>]*src="[^"]*url=([^&"]+)/g),
    ].map(([, url]) => decodeURIComponent(url))
    // The great work is drawn twice, small and then large, which are two addresses.
    const twice = urls.filter((url, at) => urls.indexOf(url) !== at)
    if (twice.length > 0) problems.push(`${tags}, ${wing.label}: ${twice[0]} is there twice`)
  }
}
console.log(
  problems.length > 0
    ? problems.slice(0, 40).join('\n')
    : 'Nothing that matters is cut off or covered, and no picture is there twice',
)
process.exitCode = problems.length > 0 ? 1 : 0
