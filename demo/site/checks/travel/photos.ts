import {openTravels} from '../../lib/open.ts'
import {sites, WAYS} from '../../settings.ts'
import {inParallel, site} from '../browser.ts'

/**
 * Every photograph shown on any page comes from Sanity, and has a credit, a license with a link,
 * and alternative text. Where one is large, its credit is beside it. Everywhere else, it's on the
 * page that lists them all, which every page links to. On the year a photograph is only drawing,
 * so it's hidden from a screen reader and needs no text there.
 *
 * A guide may have none, on purpose. Then something stands in for it wherever it would be. The
 * site has to be running.
 */
const {reviewed: travel} = await openTravels(sites.travel)
const {documents, concept} = sites.travel.paths
const problems: string[] = []
/** A photograph, whatever size of it was asked for. */
const nameOf = (address: string) => address.replace(/[?].*$/, '')

const open = async (path: string) => (await fetch(site + path)).text()
const OPEN_LICENSES =
  /^https:\/\/creativecommons\.org\/(licenses\/by(-sa)?|publicdomain\/(zero|mark))\//

// Each one's own words, in the list.
const list = await open('/photographs')
const listed = new Set<string>()
for (const [item] of list.matchAll(/<li><span class="frame"[\s\S]*?<\/li>/g)) {
  listed.add(nameOf(item.match(/ src="([^"]+)"/)![1]))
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
if (listed.size + without.length !== travel.guides.length)
  problems.push(`${listed.size} listed and ${without.length} without, of ${travel.guides.length}`)

const paths = [
  '/',
  '/?when=october&for=hiking',
  '/?when=july',
  documents.travelStory,
  ...travel.guides.map(({slug}) => `${documents.travelGuide}/${slug}`),
  ...travel.stories.map(({slug}) => `${documents.travelStory}/${slug}`),
  ...WAYS.flatMap((way) => travel.vocabularies[way].concepts.map(({slug}) => `${concept}/${slug}`)),
]
let shown = 0
let stoodIn = 0
await inParallel(paths, 12, async (path) => {
  const html = await open(path)
  const wrong = (problem: string) => problems.push(`${path}: ${problem}`)
  if (/(upload|thumb)\.wikimedia\.org/.test(html)) wrong('asks Wikimedia for a picture')
  if (!html.includes('href="/photographs"')) wrong('has no link to the list of photographs')
  // The year's own are inside something hidden from a screen reader.
  const read = html.replace(/<(span class="strips"|td role="presentation")[\s\S]*?<\/(tr|td)>/g, '')
  for (const [image] of read.matchAll(/<img[^>]*>/g))
    if (!/ alt="[^"]+"/.test(image)) wrong('shows a photograph with no alternative text')
  for (const [, src] of html.matchAll(/<img[^>]*? src="([^"]+)"/g)) {
    shown += 1
    if (!src.startsWith('https://cdn.sanity.io/')) wrong(`takes a picture from ${src}`)
    if (!listed.has(nameOf(src))) wrong(`shows ${nameOf(src)}, which isn't in the list`)
  }
  const hero = html.match(/<figure class="hero"[\s\S]*?<\/figure>/)?.[0]
  const license = hero?.match(/<figcaption>[\s\S]*?(https:\/\/creative[^"]+)/)?.[1]
  if (hero && !OPEN_LICENSES.test(license ?? ''))
    wrong('has a large photograph with no license beside it')
  const article = html.match(/<article[\s\S]*?<\/article>/)?.[0] ?? ''
  if (path.startsWith(documents.travelStory) && article.includes('<img'))
    wrong('is a story with a photograph')

  // The rows and lists with a guide that has none. What a choice leaves out has no pictures.
  const drawn = html.replace(/<table role="table" class="rows is-outline"[\s\S]*?<\/table>/g, '')
  const items = [
    ...drawn.matchAll(/<tr role="row" class="row"[\s\S]*?<\/tr>|<li><span[\s\S]*?<\/li>/g),
  ].map(([item]) => item)
  for (const {slug, title} of without) {
    const isOwn = path === `${documents.travelGuide}/${slug}`
    if (isOwn && (hero || !html.includes('class="title is-hero"')))
      wrong('has no photograph, and nothing in its place')
    for (const item of items.filter((one) =>
      one.includes(`href="${documents.travelGuide}/${slug}"`),
    )) {
      if (item.includes('class="no-picture') && !item.includes('<img')) stoodIn += 1
      else wrong(`shows ${title} with nothing in its place`)
    }
  }
})
console.log(`${listed.size} photographs in the list, shown ${shown} times on ${paths.length} pages`)
console.log(
  without.length > 0
    ? `With none: ${without.map(({title}) => title).join(', ')}. Something stands in ${stoodIn} times`
    : 'Every guide has one',
)
console.log(
  problems.length > 0
    ? `${problems.length} problems\n${problems.slice(0, 60).join('\n')}`
    : 'Each is from Sanity, with a credit, a license and alternative text',
)
process.exitCode = problems.length > 0 ? 1 : 0
