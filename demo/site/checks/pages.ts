import {openLibraries} from '../lib/open.ts'
import {articlePath, sites, topicPath} from '../settings.ts'
import {inParallel, site} from './browser.ts'

/**
 * Opens every article and topic, with "why" off, on, and on with AutoTag's tags, and follows every
 * link on the site to check it leads somewhere. Also that no page prints a hidden label's field,
 * and that every page has the notice, the search box and the switch. The site has to be running.
 */
const settings = sites.health
const {reviewed: library} = await openLibraries(settings)
const VIEWS = ['', '?why=on', '?why=on&judge=on&tags=autotag']
const start = [
  '/',
  '/search',
  '/search?q=heart+disease',
  ...library.articles.map(({slug}) => articlePath(slug)),
  ...library.vocabulary.concepts.map(({slug}) => topicPath(slug)),
].flatMap((path) =>
  VIEWS.map((view) => (path.includes('?') ? path + view.replace('?', '&') : path + view)),
)

const seen = new Set(start)
const problems: string[] = []
const kinds = new Map<string, number>()
const unescape = (text: string) => text.replaceAll('&amp;', '&').replaceAll('&#x27;', "'")

async function open(path: string, follow: string[]) {
  const response = await fetch(site + path)
  const html = await response.text()
  const kind = path.split(/[?/]/)[1] || 'home'
  kinds.set(kind, (kinds.get(kind) ?? 0) + 1)
  const wrong = (problem: string) => problems.push(`${path}: ${problem}`)
  if (response.status !== 200) return wrong(`answered ${response.status}`)
  if (!html.includes(settings.notice)) wrong('has no notice')
  if (!/type="search"/.test(html)) wrong('has no search box')
  if (!/role="switch"/.test(html)) wrong('has no "why" switch')
  if (/hiddenLabel/i.test(html)) wrong('carries the hidden labels')
  if (
    /\bundefined\b|\[object Object\]|\bNaN\b/.test(html.replace(/<script[\s\S]*?<\/script>/g, ''))
  )
    wrong('prints a value it should not')
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id))
  const wanted = new URL(site + path).searchParams.get('why')
  for (const [, raw] of html.matchAll(/<a\b[^>]*?\shref="([^"]*)"/g)) {
    const href = unescape(raw)
    if (href.startsWith('#')) {
      if (!ids.has(href.slice(1))) wrong(`links to ${href}, which isn't on the page`)
      continue
    }
    if (!href.startsWith('/')) continue
    const url = new URL(href, site)
    if (url.searchParams.get('why') !== wanted) wrong(`links to ${href}, which drops the switch`)
    const next = url.pathname + url.search
    if (!seen.has(next)) {
      seen.add(next)
      follow.push(next)
    }
  }
}

let queue = start
while (queue.length > 0) {
  const follow: string[] = []
  await inParallel(queue, 12, (path) => open(path, follow))
  queue = follow
}
console.log(`${seen.size} addresses opened: ${JSON.stringify(Object.fromEntries(kinds))}`)
console.log(`${library.articles.length} articles and ${library.vocabulary.concepts.length} topics`)
console.log(
  problems.length > 0 ? problems.slice(0, 40).join('\n') : 'No errors and no broken links',
)
if (problems.length > 40) console.log(`and ${problems.length - 40} more`)
process.exitCode = problems.length > 0 ? 1 : 0
