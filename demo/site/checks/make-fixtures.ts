import {mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'

import {manifest as health} from '../../packages/health/manifest.ts'
import {manifest as university} from '../../packages/university/manifest.ts'
import {parseCsv} from '../../tools/csv.ts'
import {intendedTags} from '../../tools/intended.ts'
import type {RawItem} from '../lib/catalog.ts'
import {readCatalog, readLibrary} from '../lib/source.ts'
import type {RawConcept} from '../lib/vocabulary.ts'
import {KINDS, sites} from '../settings.ts'

/**
 * Makes `.fixtures/<package>.json`: the dataset's text, with the tags, hidden labels, related
 * concepts and outside links from the package's own files. For working on a site while those
 * aren't in the dataset. Run the site with `SITE_FIXTURES=1` to use it. The shop's is made by
 * `shop/make-fixture.ts`, which `run.ts` runs.
 *
 *   pnpm fixtures [package] [folder]   health from `../packages/health`, by default
 */
const [name = 'health', folder = `../packages/${name}`] = process.argv.slice(2)
const manifests = {health, university}
type Name = keyof typeof manifests
if (!Object.hasOwn(manifests, name)) throw new Error(`No fixtures to make for "${name}"`)
const settings = sites[name as Name]
const manifest = manifests[name as Name]
delete process.env.SITE_FIXTURES

const [taxonomy] = manifest.taxonomies
const [header, ...rows] = parseCsv(readFileSync(join(folder, 'taxonomies', taxonomy.file), 'utf8'))
const several = (cell = '') =>
  cell
    .split('|')
    .map((item) => item.trim())
    .filter(Boolean)
const id = (short: string) => settings.conceptPrefix + short
const cells = new Map(
  rows.map((row) => {
    const cell = (column: string) => several(row[header.indexOf(column)])
    return [id(row[0]), cell] as const
  }),
)
const intended = intendedTags(folder, manifest)

const fromFiles = (concepts: RawConcept[]) =>
  concepts.map((concept) => {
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
const idsIn = (concepts: RawConcept[]) => {
  const byLabel = new Map(concepts.map((concept) => [concept.prefLabel, concept._id]))
  return (labels: string[] = []) => labels.flatMap((label) => byLabel.get(label) ?? [])
}
const write = (source: {concepts: unknown[]}, documents: number) => {
  mkdirSync('.fixtures', {recursive: true})
  writeFileSync(`.fixtures/${name}.json`, JSON.stringify(source))
  console.log(`${source.concepts.length} concepts, ${documents} documents`)
}

if ('article' in settings) {
  const source = await readLibrary(settings)
  const ids = idsIn(source.concepts)
  const articles = source.articles.map((article) => {
    const tags = intended.get(`${settings.article.type}/${article.slug}`)
    return {
      ...article,
      tags: ids(tags?.[settings.article.tags]),
      primaryTag: ids(tags?.[settings.article.primaryTag])[0] ?? null,
    }
  })
  write(
    {...source, concepts: fromFiles(source.concepts), articles} as typeof source,
    articles.length,
  )
} else {
  const source = await readCatalog(settings)
  const ids = idsIn(source.concepts)
  const items = {} as Record<(typeof KINDS)[number], RawItem[]>
  for (const kind of KINDS)
    items[kind] = source.items[kind].map((item) => {
      const planned = intended.get(`${settings.kinds[kind].type}/${item.slug}`)
      const tags = settings.kinds[kind].tags.map(({field}) => [field, ids(planned?.[field])])
      return {...item, tags: Object.fromEntries(tags)}
    })
  const documents = KINDS.reduce((sum, kind) => sum + items[kind].length, 0)
  write({...source, concepts: fromFiles(source.concepts), items} as typeof source, documents)
}
