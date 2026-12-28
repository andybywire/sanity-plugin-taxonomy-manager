import {handLink} from '../../lib/catalog.ts'
import {
  MAP_LIMIT,
  mapAroundItem,
  mapAroundSubject,
  type ConnectionsMap,
} from '../../lib/connections.ts'
import {openCatalogs} from '../../lib/open.ts'
import {sites} from '../../settings.ts'

/**
 * Builds the map around every item and every subject, with each set of tags, and checks what a map
 * promises: few enough places, each one linked, a reason for every link, and nothing said to be
 * joined by subject alone that's also linked by hand.
 */
const catalogs = await openCatalogs(sites.university)
const problems: string[] = []
const sizes = new Map<number, number>()
let links = 0
let alone = 0
let withoutJoined = 0

function check(map: ConnectionsMap, whose: string) {
  const wrong = (problem: string) => problems.push(`${map.focus.id}, ${whose}: ${problem}`)
  const nodes = [map.focus, ...map.groups.flatMap((group) => group.nodes)]
  const ids = new Set(nodes.map(({id}) => id))
  if (whose === 'reviewed') sizes.set(nodes.length, (sizes.get(nodes.length) ?? 0) + 1)
  if (nodes.length > MAP_LIMIT) wrong(`has ${nodes.length} places`)
  if (ids.size !== nodes.length) wrong('has something twice')
  if (!map.claim) wrong('says nothing')
  for (const {from, to, reason} of map.links) {
    links += 1
    if (!reason.trim()) wrong(`has no reason for ${from} to ${to}`)
    if (/undefined|\{subject\}/.test(reason)) wrong(`says "${reason}"`)
    if (!ids.has(from) || !ids.has(to)) wrong(`links ${from} to ${to}, and one isn't there`)
  }
  for (const {id} of nodes)
    if (id !== map.focus.id && !map.links.some(({to}) => to === id)) wrong(`${id} hangs loose`)
  const {item} = map.focus
  if (!item) return
  const joined = map.groups.find(({key}) => key === 'joined')?.nodes ?? []
  if (joined.length === 0 && whose === 'reviewed') withoutJoined += 1
  for (const node of joined) {
    alone += 1
    if (node.item && handLink(item, node.item)) wrong(`${node.id} is linked by hand too`)
  }
}

for (const [whose, catalog] of Object.entries(catalogs)) {
  for (const item of catalog.articles) check(mapAroundItem(catalog, item), whose)
  for (const concept of catalog.vocabulary.concepts)
    check(mapAroundSubject(catalog, concept), whose)
}
const {articles, vocabulary} = catalogs.reviewed
console.log(
  `${articles.length} items and ${vocabulary.concepts.length} subjects, with each set of tags`,
)
console.log(
  `${links} links, each with a reason. ${alone} of the items shown are joined by subject alone`,
)
console.log(
  `Places on a map: ${[...sizes]
    .sort(([a], [b]) => a - b)
    .map(([size, n]) => `${size} on ${n}`)
    .join(', ')}. The limit is ${MAP_LIMIT}`,
)
console.log(`${withoutJoined} items have nothing joined by subject alone, and say so`)
console.log(problems.length > 0 ? problems.slice(0, 40).join('\n') : 'No problems found')
process.exitCode = problems.length > 0 ? 1 : 0
