import {openTravels} from '../../lib/open.ts'
import {MONTHS} from '../../lib/season.ts'
import {
  choiceParams,
  countriesIn,
  fitting,
  monthOptions,
  termOptions,
  type Choices,
} from '../../lib/year.ts'
import {sites} from '../../settings.ts'
import {inParallel, site} from '../browser.ts'

/**
 * Every month, interest, practice and country, alone and in pairs, on the running site. The count
 * beside each option is the number of guides that choosing it shows, and nothing that can be
 * chosen leads to nothing.
 */
const {reviewed: travel} = await openTravels(sites.travel)
const problems: string[] = []

const singles: Choices[] = [
  ...MONTHS.map((_, when) => ({when})),
  ...travel.vocabularies.for.concepts.map((one) => ({for: one})),
  ...travel.vocabularies.how.concepts.map((one) => ({how: one})),
  ...countriesIn(travel).map((one) => ({in: one})),
]
const pairs = singles.flatMap((one, at) =>
  singles
    .slice(at + 1)
    .filter((other) => Object.keys(one)[0] !== Object.keys(other)[0])
    .map((other) => ({...one, ...other})),
)

const address = (choices: Choices) => `/?${new URLSearchParams(choiceParams(choices))}`
const unescape = (text: string) => text.replaceAll('&amp;', '&')

/** The rows that fit, by their guides' addresses. */
const rowsIn = (html: string) => {
  const table = html.match(/<table role="table" class="rows"[\s\S]*?<\/table>/)?.[0] ?? ''
  return [...table.matchAll(/<th role="rowheader"[^>]*><a href="([^"?]+)/g)].map(([, at]) => at)
}
const outlinesIn = (html: string) => {
  const table = html.match(/<table role="table" class="rows is-outline"[\s\S]*?<\/table>/)?.[0]
  return (table?.match(/role="rowheader"/g) ?? []).length
}

/** The number beside each thing to choose, where it leads, and whether it's chosen. */
const drawnIn = (html: string) => {
  const parts = [
    html.match(/<nav class="months"[\s\S]*?<\/nav>/)?.[0] ?? '',
    ...html.matchAll(/<section class="choose[\s\S]*?<\/section>/g),
  ].join('')
  return [...parts.matchAll(/<li>([\s\S]*?)<\/li>/g)].map(([, item]) => ({
    count: Number(item.match(/<small>(\d+)/)?.[1]),
    href: item.match(/<a [^>]*href="([^"]+)"/)?.[1],
    isChosen: item.includes('aria-current="true"'),
  }))
}

/** What each address shows, and what each option says that its address will. */
const shows = new Map<string, number>()
const promised: {from: string; to: string; count: number}[] = []
let empty = 0
let options = 0
await inParallel([{}, ...singles, ...pairs] as Choices[], 12, async (choices) => {
  const path = address(choices)
  const response = await fetch(site + path)
  const html = await response.text()
  if (response.status !== 200) return problems.push(`${path} answered ${response.status}`)

  const right = fitting(travel, choices).map(({slug}) => `/guides/${slug}`)
  const rows = rowsIn(html)
  if (rows.join() !== right.join())
    problems.push(`${path} shows ${rows.length} guides, and ${right.length} fit`)
  const isAsked = Object.keys(choices).length > 0
  if (outlinesIn(html) !== (isAsked ? travel.guides.length - right.length : 0))
    problems.push(`${path} draws ${outlinesIn(html)} outlines`)

  const wanted = [
    ...monthOptions(travel, choices),
    ...termOptions(travel, choices, 'for'),
    ...termOptions(travel, choices, 'how'),
  ]
  const drawn = drawnIn(html)
  if (drawn.length !== wanted.length) problems.push(`${path} draws ${drawn.length} options`)
  drawn.forEach(({count, href, isChosen}, at) => {
    options += 1
    if (count !== wanted[at]?.count)
      problems.push(`${path}: option ${at} says ${count}, not ${wanted[at]?.count}`)
    if (isChosen !== wanted[at]?.isChosen) problems.push(`${path}: option ${at} is wrongly marked`)
    if (!isChosen && (href !== undefined) !== count > 0)
      problems.push(`${path}: option ${at}, with ${count}, ${href ? 'can' : "can't"} be chosen`)
    if (href && !isChosen) promised.push({from: path, to: unescape(href), count})
  })
  shows.set(path, rows.length)

  if (right.length > 0 || !isAsked) return
  empty += 1
  if (!html.includes('No guides ')) problems.push(`${path} doesn't say that nothing fits`)
  if (!/class="drops"/.test(html)) problems.push(`${path} offers nothing to let go of`)
})

// The same again from the pages alone, so that a mistake in the rules can't hide one in the pages.
const known = promised.filter(({to}) => shows.has(to))
for (const {from, to, count} of known)
  if (shows.get(to) !== count)
    problems.push(`${from} says ${count} for ${to}, which shows ${shows.get(to)}`)
// An option on a pair makes three choices. Some of those, spread through them all.
const further = promised.filter(({to}) => !shows.has(to))
const sample = further.filter((_, at) => at % Math.ceil(further.length / 600) === 0)
await inParallel(sample, 12, async ({from, to, count}) => {
  const found = rowsIn(await (await fetch(site + to)).text()).length
  if (found !== count) problems.push(`${from} says ${count} for ${to}, which shows ${found}`)
})

console.log(
  `${singles.length} choices alone and ${pairs.length} pairs opened. ${empty} pairs have nothing, and each says so`,
)
console.log(
  `${options} options read. ${known.length} of them, and ${sample.length} of the ${further.length} that make three choices, were followed`,
)
console.log(problems.length > 0 ? problems.slice(0, 40).join('\n') : 'Every count is what it shows')
process.exitCode = problems.length > 0 ? 1 : 0
