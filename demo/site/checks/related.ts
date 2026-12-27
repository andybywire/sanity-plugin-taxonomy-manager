import {manifest} from '../../packages/health/manifest.ts'
import {intendedTags} from '../../tools/intended.ts'
import {openLibraries} from '../lib/open.ts'
import {relatedArticles, relatedReason} from '../lib/related.ts'
import {sites} from '../settings.ts'

/**
 * How many of the related articles each writer picked by hand the site's function finds from the
 * tags alone. The picks aren't its answer key: a writer picks what to read next, and nobody told
 * them to follow the tags. `--misses` lists the articles where it finds none of them. Slugs list
 * what those articles show.
 */
const settings = sites.health
const {reviewed: library} = await openLibraries(settings)
const folder = '../packages/health'
const picks = intendedTags(folder, {
  ...manifest,
  content: manifest.content.map((content) => ({
    ...content,
    intent: {relatedArticles: settings.schemeId},
  })),
})

let picked = 0
let found = 0
let possible = 0
const none: string[] = []
const shown = new Map<number, number>()
const kinds = new Map<string, number>()
for (const article of library.articles) {
  const wanted = picks.get(`${settings.article.type}/${article.slug}`)?.relatedArticles ?? []
  const related = relatedArticles(library, article)
  const all = new Set(relatedArticles(library, article, Infinity).map((r) => r.article.slug))
  shown.set(related.length, (shown.get(related.length) ?? 0) + 1)
  for (const {link} of related) kinds.set(link.kind, (kinds.get(link.kind) ?? 0) + 1)
  const hits = wanted.filter((slug) => related.some((r) => r.article.slug === slug))
  picked += wanted.length
  found += hits.length
  possible += wanted.filter((slug) => all.has(slug)).length
  if (wanted.length > 0 && hits.length === 0) none.push(article.slug)
}

const percent = (n: number) => `${Math.round((100 * n) / picked)}%`
console.log(`${library.articles.length} articles, ${picked} related articles picked by hand`)
console.log(`In the four shown: ${found} (${percent(found)})`)
console.log(`Linked by tags at all: ${possible} (${percent(possible)})`)
console.log(`Articles where none of the picks is shown: ${none.length}`)
console.log(`Articles by number shown: ${JSON.stringify(Object.fromEntries([...shown].sort()))}`)
console.log(`Reasons shown: ${JSON.stringify(Object.fromEntries(kinds))}`)

const asked = process.argv.slice(2).filter((slug) => library.bySlug.has(slug))
for (const slug of process.argv.includes('--misses') ? none : asked) {
  const article = library.bySlug.get(slug)!
  console.log(`\n${article.title}  [${article.topics.map(({label}) => label).join(', ')}]`)
  const wanted = picks.get(`${settings.article.type}/${slug}`)?.relatedArticles ?? []
  console.log(`  picked: ${wanted.map((w) => library.bySlug.get(w)?.title ?? w).join(' | ')}`)
  for (const {article: other, link} of relatedArticles(library, article))
    console.log(
      `  ${wanted.includes(other.slug) ? 'PICKED' : 'shown '} ${other.title}: ${relatedReason(link)}`,
    )
}
