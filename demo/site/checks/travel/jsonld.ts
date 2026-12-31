import {openTravels} from '../../lib/open.ts'
import {allTags} from '../../lib/travel.ts'
import {sites, WAYS} from '../../settings.ts'
import {inParallel, site} from '../browser.ts'

/**
 * Reads the JSON-LD out of every page as another system would, and checks each identifier in it
 * against the two vocabularies, and each place and license against the guides. The site has to be
 * running.
 */
const {reviewed: travel} = await openTravels(sites.travel)
const {documents, concept: terms} = sites.travel.paths
const byIri = new Map(
  WAYS.flatMap((way) =>
    travel.vocabularies[way].concepts.map((concept) => [
      concept.iri,
      {concept, set: travel.vocabularies[way].scheme.iri},
    ]),
  ),
)
const sets = new Set(WAYS.map((way) => travel.vocabularies[way].scheme.iri))
const titles = new Map<string, string>([
  ...travel.guides.map(({slug, title}) => [`${documents.travelGuide}/${slug}`, title] as const),
  ...travel.stories.map(({slug, title}) => [`${documents.travelStory}/${slug}`, title] as const),
])
const concepts = WAYS.flatMap((way) => travel.vocabularies[way].concepts)
const hidden = concepts.flatMap(({hiddenLabels}) => hiddenLabels)
const problems: string[] = []
let identifiers = 0

type Node = {[key: string]: unknown}
function visit(value: unknown, wrong: (problem: string) => void): void {
  if (Array.isArray(value)) return value.forEach((one) => visit(one, wrong))
  if (value === null || typeof value !== 'object') return
  const node = value as Node
  const id = node['@id']
  if (typeof id === 'string') {
    identifiers += 1
    const known = byIri.get(id)
    if (known) {
      if (node.name !== known.concept.label) wrong(`${id} is called ${node.name}`)
      if (node.termCode !== undefined && node.termCode !== known.concept.conceptId)
        wrong(`${id} has the code ${node.termCode}`)
      if (node.inDefinedTermSet !== undefined && node.inDefinedTermSet !== known.set)
        wrong(`${id} is in ${node.inDefinedTermSet}`)
    } else if (id.startsWith('/')) {
      if ((node.name ?? node.headline) !== titles.get(id)) wrong(`${id} is no page, or is misnamed`)
    } else if (!sets.has(id)) wrong(`${id} is in no vocabulary`)
  }
  for (const [key, one] of Object.entries(node)) if (key !== '@context') visit(one, wrong)
}

const pages = [
  '/',
  '/?when=october&for=hiking',
  '/?in=japan',
  documents.travelStory,
  '/photographs',
  ...titles.keys(),
  ...concepts.map(({slug}) => `${terms}/${slug}`),
]
await inParallel(pages, 12, async (path) => {
  const html = await (await fetch(site + path)).text()
  const wrong = (problem: string) => problems.push(`${path}: ${problem}`)
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  if (blocks.length !== 1) return wrong(`has ${blocks.length} blocks of JSON-LD`)
  let data: Node
  try {
    data = JSON.parse(blocks[0][1])
  } catch (error) {
    return wrong(`doesn't parse: ${error}`)
  }
  visit(data, wrong)
  for (const label of hidden) if (blocks[0][1].includes(`"${label}"`)) wrong('has a hidden label')
  if (/aggregateRating|"review/i.test(blocks[0][1])) wrong('claims a review')

  const slug = path.split('/')[2] ?? ''
  const guide = path.startsWith(documents.travelGuide) ? travel.guide(slug) : undefined
  const page = guide ?? (path.startsWith(documents.travelStory) ? travel.story(slug) : undefined)
  if (!page) return
  if (data['@type'] !== 'Article') wrong(`is a ${data['@type']}`)
  const tags = ((data.keywords as Node[]) ?? []).map((tag) => tag['@id'])
  const right = allTags(page).map(({iri}) => iri)
  if (tags.join() !== right.join()) wrong('has other tags')
  if (!guide) return
  const place = data.about as Node
  const geo = place.geo as Node | undefined
  if (place['@type'] !== 'Place') wrong('is about no place')
  if (geo?.latitude !== guide.location?.lat || geo?.longitude !== guide.location?.lng)
    wrong('has other coordinates')
  const image = data.image as Node | undefined
  if (image?.license !== guide.photo?.credit.licenseUrl) wrong('has another license')
})
console.log(`${pages.length} pages, ${identifiers} identifiers`)
console.log(problems.length > 0 ? problems.slice(0, 40).join('\n') : 'All parse, and all match')
process.exitCode = problems.length > 0 ? 1 : 0
