import {openTravels} from '../../lib/open.ts'
import {WAYS, sites} from '../../settings.ts'
import {inParallel, site} from '../browser.ts'

/**
 * Every photograph shown on any page has a credit, a license with a link, and alternative text.
 * Where one is large, its credit is beside it. Everywhere else, it's on the page that lists them
 * all, which every page links to. On the year a photograph is only drawing, so it's hidden from
 * a screen reader and needs no text there. The site has to be running, and this asks Commons for
 * nothing.
 */
const {reviewed: travel} = await openTravels(sites.travel)
const {documents, concept} = sites.travel.paths
const problems: string[] = []
/** A photograph, whatever size of it was asked for. */
const nameOf = (address: string) =>
  decodeURIComponent(address.replaceAll('&amp;', '&'))
    .replace(/[?].*$/, '')
    .replace(/\/\d+px-[^/]*$/, '')

const open = async (path: string) => (await fetch(site + path)).text()
const OPEN_LICENSES =
  /^https:\/\/creativecommons\.org\/(licenses\/by(-sa)?|publicdomain\/(zero|mark))\//

// Each one's own words, in the list.
const list = await open('/photographs')
const listed = new Map<string, string>()
for (const [item] of list.matchAll(/<li><img[\s\S]*?<\/li>/g)) {
  const src = item.match(/ src="([^"]+)"/)![1]
  listed.set(nameOf(src), item)
  const title = item.match(/<h2><a[^>]*>([^<]+)/)?.[1]
  const wrong = (problem: string) => problems.push(`${title}: ${problem}`)
  if (!item.match(/ alt="([^"]+)"/)) wrong('has no alternative text')
  if (!/href="https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(item)) wrong('has no page')
  const links = [...item.matchAll(/<a href="([^"]+)">([^<]*)<\/a>/g)]
  if (!links.some(([, href]) => OPEN_LICENSES.test(href)))
    wrong('has no link to a public domain, CC0, CC BY or CC BY-SA license')
  if (links.some(([, , text]) => !text.trim())) wrong('has an empty credit')
}
const without = travel.guides.filter(({photo}) => !photo)
for (const {title} of without) problems.push(`${title}: has no photograph`)

const paths = [
  '/',
  '/?when=october&for=hiking',
  documents.travelStory,
  ...travel.guides.map(({slug}) => `${documents.travelGuide}/${slug}`),
  ...travel.stories.map(({slug}) => `${documents.travelStory}/${slug}`),
  ...WAYS.flatMap((way) => travel.vocabularies[way].concepts.map(({slug}) => `${concept}/${slug}`)),
]
let shown = 0
await inParallel(paths, 12, async (path) => {
  const html = await open(path)
  const wrong = (problem: string) => problems.push(`${path}: ${problem}`)
  if (!html.includes('href="/photographs"')) wrong('has no link to the list of photographs')
  // The year's own are inside something hidden from a screen reader.
  const drawn = html.replace(
    /<(span class="strips"|td role="presentation")[\s\S]*?<\/(tr|td)>/g,
    '',
  )
  for (const [image] of drawn.matchAll(/<img[^>]*>/g))
    if (!/ alt="[^"]+"/.test(image)) wrong('shows a photograph with no alternative text')
  for (const [, src] of html.matchAll(/<img[^>]*? src="([^"]+)"/g)) {
    shown += 1
    if (!listed.has(nameOf(src))) wrong(`shows ${nameOf(src)}, which isn't in the list`)
  }
  const hero = html.match(/<figure class="hero"[\s\S]*?<\/figure>/)?.[0]
  if (
    hero &&
    !OPEN_LICENSES.test(hero.match(/<figcaption>[\s\S]*?(https:\/\/creative[^"]+)/)?.[1] ?? '')
  )
    wrong('has a large photograph with no license beside it')
  if (
    path.startsWith(documents.travelStory) &&
    /<img/.test(html.match(/<article[\s\S]*?<\/article>/)?.[0] ?? '')
  )
    wrong('is a story with a photograph')
})
console.log(`${listed.size} photographs in the list, shown ${shown} times on ${paths.length} pages`)
console.log(
  problems.length > 0
    ? `${problems.length} problems\n${problems.slice(0, 60).join('\n')}`
    : 'Each has a credit, a license and alternative text',
)
process.exitCode = problems.length > 0 ? 1 : 0
