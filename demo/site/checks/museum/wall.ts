import {writeFileSync} from 'node:fs'

import {suited} from '../../lib/meter.ts'
import {roomPath, workPath} from '../../lib/museum-jsonld.ts'
import {openMuseums} from '../../lib/open.ts'
import {hung} from '../../lib/size.ts'
import {sites} from '../../settings.ts'
import {inParallel, openBrowser, site} from '../browser.ts'

/**
 * The walls as they're drawn, against the records: each work's height in pixels is its height in
 * meters times the wall's scale, one work is as large beside another as it should be, and the rule
 * is to the same scale. One that's drawn smaller has to say so. Every work is on a wall that's big
 * enough to press, whatever its size. An old address, with "far," opens on the same wall.
 * With nothing asked, a wall is all one size and says that it isn't to scale.
 *
 *   node checks/museum/wall.ts [--sample]   also writes 40 to `.fixtures/sizes.json`, for someone
 *                                           else to compare with the museum's own pages
 */
const {reviewed, autotag} = await openMuseums(sites.museum)
const problems: string[] = []
const typical: number[] = []
const browser = await openBrowser()
let measured = 0
let smaller = 0

const rooms = [
  ...reviewed.vocabulary.tops.map((theme) => ({theme, museum: reviewed, view: ''})),
  ...['portraits', 'jewelry', 'big-cats', 'furnishing'].map((slug) => ({
    theme: autotag.vocabulary.bySlug.get(slug)!,
    museum: autotag,
    view: '&why=on&judge=on&tags=autotag',
  })),
]
const jobs = rooms.flatMap((room) =>
  (['relative', 'far'] as const).flatMap((asked) =>
    (
      [
        ['phone', 375],
        ['wide', 1440],
      ] as const
    ).map(([screen, width]) => ({...room, asked, screen, width})),
  ),
)
for (const {theme, view} of rooms) {
  const html = await (await fetch(`${site}${roomPath(theme)}?${view.slice(1)}`)).text()
  if (!html.includes('class="wall is-same"') || !html.includes('Not to scale'))
    problems.push(`${theme.label} doesn’t open at one size`)
}
await inParallel(jobs, 5, async ({theme, museum, view, asked, screen, width}) => {
  const page = await browser.newPage({viewport: {width, height: 900}})
  // The pictures aren't needed: the page knows each one's size without it.
  await page.route('**/_next/image**', (route) => route.abort())
  await page.goto(`${site}${roomPath(theme)}?show=60&wall=${asked}${view}`)
  const drawn = await page.evaluate(() => ({
    rule: document.querySelector('.measure-rule')!.getBoundingClientRect().width,
    // The maker, and then the place and date: each on a line of its own.
    joined: [...document.querySelectorAll('.opening-picture figcaption, .hung .label')].filter(
      (label) => {
        const lines = [...label.querySelectorAll(':scope > span')].map((line) =>
          line.getBoundingClientRect(),
        )
        return lines.some(
          (line, at) => at > 0 && line.top < lines[at - 1].bottom - 1 && line.height > 0,
        )
      },
    ).length,
    chosen: document.querySelector('.wall-bar nav [aria-current]')!.textContent,
    works: [...document.querySelectorAll('.hung')].map((one) => {
      const link = one.querySelector('a')!
      const {width: across, height, bottom} = one.querySelector('.frame')!.getBoundingClientRect()
      const target = link.getBoundingClientRect()
      const notes = [...one.querySelectorAll('.label-note')].filter((note) =>
        note.checkVisibility(),
      )
      return {
        path: new URL(link.href).pathname,
        across,
        height,
        bottom,
        ledge: one.querySelector('.label')!.getBoundingClientRect().top,
        target: Math.min(target.width, target.height),
        note: notes.map((note) => note.textContent).join(' '),
      }
    }),
  }))
  await page.close()
  const at = `${theme.label}, ${asked}, ${width}`
  const all = museum.within(theme)
  const {rule, meter: meters} = suited(all)
  const meter = meters[screen]
  if (Math.abs(drawn.rule - rule * meter) > 0.5)
    problems.push(`${at}: the rule is ${drawn.rule} px`)
  if (drawn.joined > 0) problems.push(`${at}: ${drawn.joined} captions run two lines together`)
  if (drawn.chosen !== 'Relative size') problems.push(`${at}: opens on “${drawn.chosen}”`)
  if (asked === 'relative' && screen === 'wide') {
    const sized = drawn.works
      .filter(({note}) => !/not recorded/.test(note))
      .map(({height}) => height)
      .sort((a, b) => a - b)
    const middle = sized[Math.floor(sized.length / 2)]
    typical.push(middle)
    console.log(`${at}: a typical work is ${Math.round(middle)} px high, and the rule is ${rule} m`)
  }
  const byPath = new Map(museum.works.map((work) => [workPath(work), work]))
  for (const one of drawn.works) {
    const work = byPath.get(one.path)!
    const real = hung(work)
    const wrong = (problem: string) => problems.push(`${at}: ${work.title.slice(0, 50)} ${problem}`)
    if (one.target < 44) wrong(`is only ${Math.round(one.target)} px to press`)
    if (Math.abs(one.bottom - one.ledge) > 1) wrong('isn’t on its ledge')
    if (!real) {
      if (!/Size not recorded/.test(one.note)) wrong('has no size, and doesn’t say so')
      continue
    }
    const [should, across] = [real.height * meter, real.width * meter]
    if (Math.abs(one.height - should) <= 1 && Math.abs(one.across - across) <= 1) measured += 1
    else if (one.height < should && /Drawn smaller/.test(one.note)) smaller += 1
    else wrong(`is ${one.height.toFixed(1)} px high, not ${should.toFixed(1)}`)
  }
})
await browser.close()

if (process.argv.includes('--sample')) {
  const sized = reviewed.works.filter(({height}) => height)
  const sample = Array.from(
    {length: 40},
    (_, at) => sized[Math.floor(((at + 0.5) * sized.length) / 40)],
  )
  writeFileSync(
    '.fixtures/sizes.json',
    JSON.stringify(
      sample.map((work) => ({
        title: work.title,
        url: work.record.url,
        picture: work.picture?.url,
        siteSaysHeightInMeters: work.height,
        from: work.heightNote,
        page: `${site}${workPath(work)}`,
      })),
      null,
      2,
    ),
  )
  console.log('40 are in .fixtures/sizes.json, to compare with the museum’s own pages')
}
console.log(
  `${jobs.length} walls: ${measured} works at their real size, and ${smaller} smaller that say so`,
)
console.log(
  problems.length > 0 ? problems.slice(0, 40).join('\n') : 'Every size follows its record',
)
process.exitCode = problems.length > 0 ? 1 : 0
