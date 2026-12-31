import {createHash} from 'node:crypto'

import {inParallel} from './browser.ts'

/**
 * Whether a site's pages are the same as another copy's: one built from before a change, and one
 * from after. Run both on spare ports, on the same dataset. It follows every link from the home
 * page, opens each address on both, and compares all but the names that a build gives its files.
 *
 *   node checks/unchanged.ts <before> <after> [most]   http://localhost:3140 http://localhost:3150
 */
const [before, after, most = '4000'] = process.argv.slice(2)
if (!before || !after) throw new Error('Usage: node checks/unchanged.ts <before> <after> [most]')

/** What a reader gets: the page's own elements and words, without the build's scripts. */
const seen = (html: string, origin: string) =>
  html
    .replaceAll(origin, '')
    .replace(/<script(?![^>]*ld\+json)[\s\S]*?<\/script>/g, '')
    .replace(/<link[^>]*>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')

const get = async (origin: string, path: string) => {
  const response = await fetch(origin + path)
  return {status: response.status, html: seen(await response.text(), origin)}
}
/** The styles a page asks for, all together. */
const styles = async (origin: string) => {
  const html = await (await fetch(origin)).text()
  const sheets = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(([, at]) => at)
  const text = await Promise.all(sheets.map(async (at) => (await fetch(origin + at)).text()))
  // A font's file name has its content's hash in it, and the folder it's in doesn't matter.
  return createHash('sha256').update(text.join('\n')).digest('hex')
}

const known = new Set(['/', '/nothing-here'])
let queue = [...known]
const different: string[] = []
let opened = 0
while (queue.length > 0 && opened < Number(most)) {
  const next: string[] = []
  await inParallel(queue.slice(0, Number(most) - opened), 8, async (path) => {
    const [was, is] = await Promise.all([get(before, path), get(after, path)])
    opened += 1
    if (was.status !== is.status || was.html !== is.html) different.push(path)
    for (const [, raw] of was.html.matchAll(/<a\b[^>]*?\shref="(\/[^"#]*)/g)) {
      const link = raw.replaceAll('&amp;', '&')
      if (known.has(link) || link.startsWith('/api/')) continue
      known.add(link)
      next.push(link)
    }
  })
  queue = next
}
const sameStyles = (await styles(before)) === (await styles(after))
console.log(`${opened} addresses opened on both, of ${known.size} found`)
console.log(sameStyles ? 'Their styles are the same' : 'Their styles are different')
console.log(
  different.length > 0
    ? `${different.length} are different:\n${different.slice(0, 20).join('\n')}`
    : 'Every page is the same',
)
process.exitCode = different.length > 0 || !sameStyles ? 1 : 0
