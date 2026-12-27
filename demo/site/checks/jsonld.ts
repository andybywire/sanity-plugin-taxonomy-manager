import {openLibraries} from '../lib/open.ts'
import {articlePath, sites, topicPath} from '../settings.ts'
import {inParallel, site} from './browser.ts'

/**
 * Reads the JSON-LD out of every page as another system would, and checks each identifier in it
 * against the vocabulary. The site has to be running.
 */
const settings = sites.health
const {
  reviewed: {articles, vocabulary},
} = await openLibraries(settings)
const byIri = new Map(vocabulary.concepts.map((concept) => [concept.iri, concept]))
const problems: string[] = []
let identifiers = 0
let mesh = 0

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
  if (/medical|review/i.test(JSON.stringify(Object.keys(Object.assign({}, ...nodes(data))))))
    wrong('has a property about medical review')
  for (const node of nodes(data)) {
    const id = node['@id']
    if (typeof id !== 'string' || id === vocabulary.scheme.iri) continue
    identifiers += 1
    const concept = byIri.get(id)
    if (!concept) wrong(`${id} isn't in the vocabulary`)
    else {
      if (node.name !== concept.label) wrong(`${id} is ${concept.label}, not ${node.name}`)
      if (node.termCode && node.termCode !== concept.conceptId) wrong(`${id} has another's code`)
      const same = list(node.sameAs)
      mesh += same.length
      if (same.some((uri) => !concept.exactMatches.includes(uri as string)))
        wrong(`${id} links to a term the vocabulary doesn't`)
      if (list(node.alternateName).some((name) => concept.hiddenLabels.includes(name as string)))
        wrong(`${id} gives away a hidden label`)
    }
  }
  const said = list(data.about).map((node) => (node as Node)['@id'])
  if (said.join() !== about.join())
    wrong(`is about ${said.join() || 'nothing'}, not ${about.join()}`)
}

const pages: [string, string[]][] = [
  ['/', [vocabulary.scheme.iri]],
  ['/search?q=MI', [vocabulary.byLabel.get('Heart Attack')?.iri ?? '']],
  ...articles.map(({slug, topics}): [string, string[]] => [
    articlePath(slug),
    topics.map(({iri}) => iri),
  ]),
  ...vocabulary.concepts.map(({slug, iri}): [string, string[]] => [topicPath(slug), [iri]]),
]
await inParallel(pages, 12, ([path, about]) => check(path, about))
console.log(`${pages.length} pages, ${identifiers} identifiers, ${mesh} links to MeSH`)
console.log(problems.length > 0 ? problems.slice(0, 40).join('\n') : 'Every one parses and matches')
process.exitCode = problems.length > 0 ? 1 : 0
