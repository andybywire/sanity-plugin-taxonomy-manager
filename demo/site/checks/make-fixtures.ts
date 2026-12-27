import {mkdirSync, readFileSync} from 'node:fs'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'

import {manifest} from '../../packages/health/manifest.ts'
import {parseCsv} from '../../tools/csv.ts'
import {intendedTags} from '../../tools/intended.ts'
import {readLibrary} from '../lib/source.ts'
import {sites} from '../settings.ts'

/**
 * Makes `.fixtures/health.json`: the dataset's text, with the tags, hidden labels, related
 * concepts and MeSH links from the package's own files. For working on the site while those
 * aren't in the dataset. Run the site with `SITE_FIXTURES=1` to use it.
 *
 *   pnpm fixtures [folder]   the folder holding the package, `../packages/health` by default
 */
const folder = process.argv[2] ?? '../packages/health'
const settings = sites.health
delete process.env.SITE_FIXTURES
const source = await readLibrary(settings)

const csv = readFileSync(join(folder, 'taxonomies/health-topics.csv'), 'utf8')
const [header, ...rows] = parseCsv(csv)
const several = (cell = '') =>
  cell
    .split('|')
    .map((item) => item.trim())
    .filter(Boolean)
const id = (short: string) => settings.conceptPrefix + short
const cells = new Map(
  rows.map((row) => {
    const cell = (name: string) => several(row[header.indexOf(name)])
    return [id(row[0]), cell] as const
  }),
)
const byLabel = new Map(source.concepts.map((concept) => [concept.prefLabel, concept._id]))
const intended = intendedTags(folder, manifest)

const concepts = source.concepts.map((concept) => {
  const cell = cells.get(concept._id)
  if (!cell) return concept
  return {
    ...concept,
    altLabel: cell('altLabel'),
    hiddenLabel: cell('hiddenLabel'),
    related: cell('related').map(id),
    exactMatch: cell('exactMatch'),
  }
})
const articles = source.articles.map((article) => {
  const tags = intended.get(`${settings.article.type}/${article.slug}`)
  const ids = (labels: string[] = []) => labels.flatMap((label) => byLabel.get(label) ?? [])
  return {
    ...article,
    tags: ids(tags?.[settings.article.tags]),
    primaryTag: ids(tags?.[settings.article.primaryTag])[0] ?? null,
  }
})

mkdirSync('.fixtures', {recursive: true})
writeFileSync('.fixtures/health.json', JSON.stringify({...source, concepts, articles}))
console.log(`${concepts.length} concepts, ${articles.length} articles`)
