import {openCatalogs} from '../../lib/open.ts'
import {sites} from '../../settings.ts'
import {inParallel, site} from '../browser.ts'

/**
 * Reads the JSON-LD out of every page as another system would, and checks each identifier in it
 * against the vocabulary and the catalog. The site has to be running.
 */
const settings = sites.university
const {
  reviewed: {articles, vocabulary},
} = await openCatalogs(settings)
const byIri = new Map(vocabulary.concepts.map((concept) => [concept.iri, concept]))
const pathOf = (kind: keyof typeof settings.kinds, slug: string) =>
  `${settings.kinds[kind].path}/${slug}`
const byPath = new Map(articles.map((item) => [pathOf(item.kind, item.slug), item]))
const TYPES = {program: 'EducationalOccupationalProgram', course: 'Course', person: 'Person'}
const problems: string[] = []
let identifiers = 0
let outside = 0

type Node = Record<string, unknown>
const nodes = (value: unknown): Node[] => {
  if (Array.isArray(value)) return value.flatMap(nodes)
  if (typeof value !== 'object' || value === null) return []
  return [value as Node, ...Object.values(value).flatMap(nodes)]
}
const list = (value: unknown) => (value === undefined ? [] : [value].flat())

async function check(path: string, about: string[]) {
  const wrong = (problem: string) => problems.push(`${path}: ${problem}`)
  const html = await (await fetch(site + path)).text()
  const found = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  if (found.length !== 1) return wrong(`has ${found.length} blocks of JSON-LD`)
  let data: Node
  try {
    data = JSON.parse(found[0][1])
  } catch (error) {
    return wrong(`doesn't parse: ${error}`)
  }
  for (const node of nodes(data)) {
    const id = node['@id']
    if (typeof id !== 'string' || id === path) continue
    identifiers += 1
    if (id.startsWith('/')) {
      const item = byPath.get(id)
      if (!item) wrong(`${id} isn't in the catalog`)
      else if (node.name && node.name !== item.title) wrong(`${id} is ${item.title}`)
      else if (node['@type'] && node['@type'] !== TYPES[item.kind])
        wrong(`${id} isn't a ${node['@type']}`)
      continue
    }
    const concept = byIri.get(id)
    if (!concept) {
      wrong(`${id} isn't in the vocabulary`)
      continue
    }
    if (node.name && node.name !== concept.label)
      wrong(`${id} is ${concept.label}, not ${node.name}`)
    if (node.termCode && node.termCode !== concept.conceptId) wrong(`${id} has another's code`)
    const same = list(node.sameAs)
    outside += same.length
    if (same.some((uri) => !concept.exactMatches.includes(uri as string)))
      wrong(`${id} links to a term the vocabulary doesn't`)
    if (list(node.alternateName).some((name) => concept.hiddenLabels.includes(name as string)))
      wrong(`${id} gives away a hidden label`)
  }
  const top = (data['@graph'] as Node[] | undefined)?.[0] ?? data
  const said = list(top.about).map((node) => (node as Node)['@id'])
  if (said.join() !== about.join())
    wrong(`is about ${said.join() || 'nothing'}, not ${about.join() || 'nothing'}`)
}

const pages: [string, string[]][] = [
  ['/', vocabulary.tops.map(({iri}) => iri)],
  ['/search?q=GIS', [vocabulary.byLabel.get('Spatial Analysis')?.iri ?? '']],
  ['/experts?q=GIS', [vocabulary.byLabel.get('Spatial Analysis')?.iri ?? '']],
  ['/programs', []],
  ['/courses', []],
  ['/people', []],
  ['/connections', []],
  ...articles.flatMap(({kind, slug, topics}): [string, string[]][] => [
    [pathOf(kind, slug), topics.map(({iri}) => iri)],
    [`/connections/${kind}/${slug}`, [pathOf(kind, slug)]],
  ]),
  ...vocabulary.concepts.flatMap(({slug, iri}): [string, string[]][] => [
    [`${settings.paths.concept}/${slug}`, [iri]],
    [`/connections/subject/${slug}`, [iri]],
  ]),
]
await inParallel(pages, 12, ([path, about]) => check(path, about))
console.log(
  `${pages.length} pages, ${identifiers} identifiers, ${outside} links to the Library of Congress`,
)
console.log(problems.length > 0 ? problems.slice(0, 40).join('\n') : 'Every one parses and matches')
process.exitCode = problems.length > 0 ? 1 : 0
