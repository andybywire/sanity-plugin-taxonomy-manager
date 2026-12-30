import {
  COLLECTION_PATH,
  EXHIBITIONS_PATH,
  exhibitionPath,
  PLAN_PATH,
  placePath,
  roomPath,
  workPath,
} from '../../lib/museum-jsonld.ts'
import {placesIn} from '../../lib/museum.ts'
import {openMuseums} from '../../lib/open.ts'
import {sites} from '../../settings.ts'
import {inParallel, site} from '../browser.ts'

/**
 * Reads the JSON-LD out of every page as another system would, and checks each identifier in it
 * against the vocabulary, and each work's facts and real museum against its record. The site has
 * to be running.
 */
const {reviewed: museum} = await openMuseums(sites.museum)
const {vocabulary, works, exhibitions} = museum
const byIri = new Map(vocabulary.concepts.map((theme) => [theme.iri, theme]))
const titles = new Map<string, string>([
  ...works.map((work) => [workPath(work), work.title] as const),
  ...exhibitions.map((one) => [exhibitionPath(one), one.title] as const),
])
const hidden = vocabulary.concepts.flatMap(({hiddenLabels}) => hiddenLabels)
const problems: string[] = []
let identifiers = 0
let made = 0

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
      if (node.name !== known.label) wrong(`${id} is called ${node.name}`)
      if (node.termCode !== undefined && node.termCode !== known.conceptId)
        wrong(`${id} has the code ${node.termCode}`)
      if (node.inDefinedTermSet !== undefined && node.inDefinedTermSet !== vocabulary.scheme.iri)
        wrong(`${id} is in ${node.inDefinedTermSet}`)
    } else if (id.startsWith('/')) {
      if (node.name !== titles.get(id)) wrong(`${id} is no page, or is misnamed`)
    } else if (id !== vocabulary.scheme.iri) wrong(`${id} is in no vocabulary`)
  }
  for (const [key, one] of Object.entries(node)) if (key !== '@context') visit(one, wrong)
}

const byPath = new Map(works.map((work) => [workPath(work), work]))
const pages = [
  '/',
  PLAN_PATH,
  COLLECTION_PATH,
  EXHIBITIONS_PATH,
  ...titles.keys(),
  ...vocabulary.concepts.map(roomPath),
  ...placesIn(museum).map(({place}) => placePath(place)),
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
  for (const label of hidden) if (blocks[0][1].includes(`"${label}"`)) wrong(`has a hidden label`)
  const work = byPath.get(path)
  if (!work) return
  if (data['@type'] !== 'VisualArtwork') wrong(`is a ${data['@type']}`)
  const tags = ((data.keywords as Node[]) ?? []).map((tag) => tag['@id'])
  if (tags.join() !== work.themes.map(({iri}) => iri).join()) wrong('has other themes')
  if ((data.sourceOrganization as Node).name !== sites.museum.source.name) wrong('hides its museum')
  const creators = ((data.creator as Node[]) ?? []).map(({name}) => name)
  const sure = work.makers.filter(({qualifier}) => !qualifier).map(({name}) => name)
  if (creators.some((name) => !sure.includes(name as string)))
    wrong(`claims ${creators.join(' and ')} made it`)
  if (creators.length > 0) made += 1
  if (data.sameAs !== work.record.url) wrong('has another record')
  if ((data.height as Node | undefined)?.value !== work.height) wrong('has another height')
})
console.log(`${pages.length} pages, ${identifiers} identifiers, and ${made} works with a creator`)
console.log(problems.length > 0 ? problems.slice(0, 40).join('\n') : 'All parse, and all match')
process.exitCode = problems.length > 0 ? 1 : 0
