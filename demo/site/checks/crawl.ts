import {inParallel, site} from './browser.ts'

const SUFFIXES = ['', '?why=on', '?why=on&judge=on&tags=autotag']

/** An address with "why" off, on, and on with AutoTag's tags. */
export const VIEWS = (path: string) =>
  SUFFIXES.map((view) => (path.includes('?') ? path + view.replace('?', '&') : path + view))

const unescape = (text: string) => text.replaceAll('&amp;', '&').replaceAll('&#x27;', "'")

/**
 * #### Crawl
 * Opens pages and follows every link on them, to check that each leads somewhere. Also that no
 * page prints a hidden label's field, that every page has the notice, the search box and the
 * switch, and that every link keeps the switch as it is, unless it's there to turn "why" on.
 *
 * @param opens - whether to open a link found on a page, for a site with too many addresses to
 * open them all. By default, every one.
 * @param keepsSwitch - whether a link has to keep the switch as it is
 */
export async function crawl(
  start: readonly string[],
  notice: string,
  {
    opens = () => true,
    keepsSwitch = () => true,
  }: {
    opens?: (link: string, from: string) => boolean
    keepsSwitch?: (link: string) => boolean
  } = {},
): Promise<void> {
  const seen = new Set(start)
  const problems: string[] = []
  const kinds = new Map<string, number>()

  async function open(path: string, follow: string[]) {
    const response = await fetch(site + path)
    const html = await response.text()
    const kind = path.split(/[?/]/)[1] || 'home'
    kinds.set(kind, (kinds.get(kind) ?? 0) + 1)
    const wrong = (problem: string) => problems.push(`${path}: ${problem}`)
    if (response.status !== 200) return wrong(`answered ${response.status}`)
    if (!html.includes(notice)) wrong('has no notice')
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
      const turnsOn = wanted === null && url.hash === '#data'
      if (url.searchParams.get('why') !== wanted && !turnsOn && keepsSwitch(href))
        wrong(`links to ${href}, which drops the switch`)
      const next = url.pathname + url.search
      if (!seen.has(next) && opens(next, path)) {
        seen.add(next)
        follow.push(next)
      }
    }
  }

  let queue = [...start]
  while (queue.length > 0) {
    const follow: string[] = []
    await inParallel(queue, 12, (path) => open(path, follow))
    queue = follow
  }
  console.log(`${seen.size} addresses opened: ${JSON.stringify(Object.fromEntries(kinds))}`)
  console.log(
    problems.length > 0 ? problems.slice(0, 40).join('\n') : 'No errors and no broken links',
  )
  if (problems.length > 40) console.log(`and ${problems.length - 40} more`)
  process.exitCode = problems.length > 0 ? 1 : 0
}
