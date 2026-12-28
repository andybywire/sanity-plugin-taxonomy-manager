import {openShops} from '../../lib/open.ts'
import {allTags} from '../../lib/shop.ts'
import {QUESTIONS, sites} from '../../settings.ts'
import {inParallel, site} from '../browser.ts'

/**
 * Reads the JSON-LD out of every page as another system would, and checks each identifier in it
 * against the four vocabularies and the shop, and each price. The site has to be running.
 */
const {reviewed: shop} = await openShops(sites.shop)
const {documents, concept: terms} = sites.shop.paths
const byIri = new Map(
  QUESTIONS.flatMap((question) =>
    shop.answers[question].concepts.map((concept) => [
      concept.iri,
      {concept, set: shop.answers[question].scheme.iri},
    ]),
  ),
)
const sets = new Set(QUESTIONS.map((question) => shop.answers[question].scheme.iri))
const titles = new Map<string, string>([
  ...shop.products.map(({slug, title}) => [`${documents.product}/${slug}`, title] as const),
  ...shop.guides.map(({slug, title}) => [`${documents.shopGuide}/${slug}`, title] as const),
])
const hidden = shop.vocabulary.concepts.flatMap(({hiddenLabels}) => hiddenLabels)
const problems: string[] = []
let identifiers = 0

type Node = {[key: string]: unknown}
function visit(value: unknown, at: string, wrong: (problem: string) => void): void {
  if (Array.isArray(value)) return value.forEach((one) => visit(one, at, wrong))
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
  if (node['@type'] === 'Offer' && !/^\d+\.\d\d$/.test(String(node.price)))
    wrong(`an offer has the price ${node.price}`)
  for (const [key, one] of Object.entries(node)) if (key !== '@context') visit(one, at, wrong)
}

const pages = [
  '/',
  '/?help=dry-skin&step=cleanse',
  '/?scent=none',
  ...shop.products.map(({slug}) => `${documents.product}/${slug}`),
  ...shop.guides.map(({slug}) => `${documents.shopGuide}/${slug}`),
  ...shop.collections.map(({slug}) => `${documents.collection}/${slug}`),
  ...shop.vocabulary.concepts.map(({slug}) => `${terms}/${slug}`),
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
  visit(data, path, wrong)
  for (const label of hidden) if (blocks[0][1].includes(`"${label}"`)) wrong('has a hidden label')
  const product = shop.product(path.split('/')[2] ?? '')
  if (path.startsWith(documents.product) && product) {
    const tags = ((data.keywords as Node[]) ?? []).map((tag) => tag['@id'])
    if (
      tags.join() !==
      allTags(product)
        .map(({iri}) => iri)
        .join()
    )
      wrong('has other tags')
    const offers = [data.offers].flat() as Node[]
    if (Math.min(...offers.map(({price}) => Number(price))) !== product.price)
      wrong('has another price')
    if (/aggregateRating|review/i.test(blocks[0][1])) wrong('claims a review')
  }
})
console.log(`${pages.length} pages, ${identifiers} identifiers`)
console.log(problems.length > 0 ? problems.slice(0, 40).join('\n') : 'All parse, and all match')
process.exitCode = problems.length > 0 ? 1 : 0
