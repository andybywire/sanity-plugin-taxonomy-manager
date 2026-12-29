import {planOf, SHAPES, type Width} from '../../lib/building.ts'
import {PLAN_PATH, roomPath} from '../../lib/museum-jsonld.ts'
import {openMuseums} from '../../lib/open.ts'
import {everyRoom} from '../../lib/plan.ts'
import {sites} from '../../settings.ts'
import {inParallel, openBrowser, site} from '../browser.ts'

/**
 * The plan as it's drawn, at each of its widths and at the ends of each, with both sets of themes:
 *
 * - every theme has a room, and says the number its own page does
 * - no name or number is cut off, or runs out of its room or into another
 * - each room's floor is as large as the rule says: enough for its works, and no more, unless it
 *   has fewer than the page says can be larger
 *
 * The site has to be running, on the same data as this reads.
 */
const SCREENS: readonly [number, Width][] = [
  [320, 'phone'],
  [375, 'phone'],
  [479, 'phone'],
  [480, 'small'],
  [819, 'small'],
  [820, 'middle'],
  [1239, 'middle'],
  [1240, 'wide'],
  [1440, 'wide'],
  [1920, 'wide'],
]
const VIEWS = {reviewed: '?', autotag: '?why=on&judge=on&tags=autotag'} as const
const both = await openMuseums(sites.museum)
const problems: string[] = []

for (const [tags, view] of Object.entries(VIEWS) as [keyof typeof VIEWS, string][]) {
  await inParallel(both[tags].vocabulary.concepts, 12, async (theme) => {
    const html = await (await fetch(`${site}${roomPath(theme)}${view}`)).text()
    const [, said] = html.match(/<h2 id="wall">([\d,]+)/) ?? []
    const works = both[tags].within(theme).length
    const count = said ? Number(said.replace(',', '')) : 0
    if (count !== works) problems.push(`${tags}: ${theme.label}'s page says ${count}, not ${works}`)
  })
}

const browser = await openBrowser()
await inParallel(
  Object.keys(VIEWS).flatMap((tags) => SCREENS.map((screen) => ({tags, screen}))),
  5,
  async ({tags, screen: [across, width]}) => {
    const set = tags as keyof typeof VIEWS
    const museum = both[set]
    const {wings} = planOf(museum)
    const rooms = wings.flatMap(everyRoom)
    const at = `${set} at ${across}`
    const page = await browser.newPage({viewport: {width: across, height: 900}})
    await page.goto(`${site}${PLAN_PATH}${VIEWS[set]}`)
    await page.evaluate(() => document.fonts.ready)
    const drawn = await page.evaluate(() => {
      const floor = document.querySelector('.floor')!.getBoundingClientRect()
      const boxes = [...document.querySelectorAll('.box')].map((box) => {
        const {left, top, right, bottom, width, height} = box.getBoundingClientRect()
        const texts: DOMRect[] = []
        const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT)
        while (walker.nextNode()) {
          if (walker.currentNode.parentElement!.closest('.unseen')) continue
          const range = document.createRange()
          range.selectNodeContents(walker.currentNode)
          texts.push(...range.getClientRects())
        }
        const out = texts
          .filter((one) => one.width > 0)
          .map((one) => ({
            x: Math.max(left - one.left, one.right - right),
            y: Math.max(top - one.top, one.bottom - bottom),
          }))
        return {
          name: box.querySelector('.name')!.textContent!,
          count: parseInt(box.querySelector('small')!.textContent!, 10),
          path: new URL((box as HTMLAnchorElement).href).pathname,
          left,
          top,
          right,
          bottom,
          width,
          height,
          over: Math.max(...out.flatMap(({x, y}) => [x, y])),
          size: parseFloat(getComputedStyle(box).fontSize),
          level: Number(box.closest('li')!.className.match(/level-(\d)/)![1]),
        }
      })
      const said = document.querySelector('.key')!.textContent!.match(/fewer than (\d+)/)!
      return {scale: floor.width, boxes, trueFrom: Number(said[1])}
    })
    await page.close()

    if (drawn.boxes.length !== rooms.length)
      problems.push(`${at}: ${drawn.boxes.length} rooms for ${rooms.length} places`)
    const perPixel = drawn.scale / SHAPES[width].width
    const areas: number[] = []
    let least = Infinity
    drawn.boxes.forEach((box, index) => {
      const room = rooms[index]
      least = Math.min(least, box.size)
      if (box.name !== room.name)
        problems.push(`${at}: ${box.name} is where ${room.name} should be`)
      if (box.count !== room.count)
        problems.push(`${at}: ${box.name} says ${box.count}, not ${room.count}`)
      if (box.over > 0.5)
        problems.push(`${at}: ${box.name} runs ${box.over.toFixed(1)} px out of its room`)
      for (const other of drawn.boxes.slice(index + 1))
        if (
          Math.min(box.right, other.right) - Math.max(box.left, other.left) > 1 &&
          Math.min(box.bottom, other.bottom) - Math.max(box.top, other.top) > 1
        )
          problems.push(`${at}: ${box.name} overlaps ${other.name}`)
      // With the walls around it, which are part of the floor it's given.
      const wall = [0, 5, 1][box.level] * perPixel
      if (box.level > 0 && room.own >= drawn.trueFrom)
        areas.push(((box.width + wall) * (box.height + wall)) / room.own)
    })
    if (least < 12.9) problems.push(`${at}: a name is set in ${least.toFixed(1)} px`)
    areas.sort((a, b) => a - b)
    const spread = areas.length > 0 ? areas.at(-1)! / areas[0] : 1
    if (spread > 1.3)
      problems.push(
        `${at}: a work has ${spread.toFixed(2)} times the floor in one large room than in another`,
      )
    console.log(
      `${at}: ${drawn.boxes.length} rooms, names from ${least.toFixed(1)} px. ${areas.length} hold ${drawn.trueFrom} works or more, within ${Math.round((spread - 1) * 100)}% of one floor for each`,
    )
  },
)
await browser.close()
console.log(
  problems.length > 0
    ? problems.slice(0, 40).join('\n')
    : 'Every room is there, honest, and can be read',
)
process.exitCode = problems.length > 0 ? 1 : 0
