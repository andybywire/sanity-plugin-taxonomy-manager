import {existsSync, readdirSync, readFileSync} from 'node:fs'
import {join} from 'node:path'

import {parseContent} from './content.ts'
import type {DemoManifest} from './manifest.ts'

/** The front matter key that plans for all of a type's fields together, as Human Past's does. */
export const TOGETHER = 'intent'

/** A document's intended tags, by the field they're for, or under {@link TOGETHER}. */
export type Intended = Record<string, string[]>

/**
 * #### Intended Tags
 * The tags each document's writer had in mind, by `<type>/<slug>`, read from the package's own
 * files. They're never imported, so this is the only place to read them. A record with none, as
 * most of the museum's are, isn't listed: nobody judged it. An empty list says nothing fits.
 */
export function intendedTags(folder: string, manifest: DemoManifest): Map<string, Intended> {
  const intended = new Map<string, Intended>()
  for (const {folder: name, type, intent} of manifest.content) {
    const from = join(folder, 'content', name)
    if (Object.keys(intent).length === 0 || !existsSync(from)) continue
    for (const file of readdirSync(from)) {
      if (!file.endsWith('.md')) continue
      const source = readFileSync(join(from, file), 'utf8')
      const read = parseContent(`${name}/${file}`, source, {intent: Object.keys(intent)})
      intended.set(`${type}/${file.slice(0, -'.md'.length)}`, read.intent)
    }
  }
  if (manifest.records) {
    const {file, type} = manifest.records
    for (const line of readFileSync(join(folder, 'data', file), 'utf8').split('\n')) {
      if (!line) continue
      const {slug, intent} = JSON.parse(line) as {slug: string; intent?: string[]}
      if (intent) intended.set(`${type}/${slug}`, {[TOGETHER]: intent})
    }
  }
  return intended
}

/**
 * #### Intended For
 * What a document's writer meant one field to hold: the field's own plan, or as much of a plan for
 * its fields together as the field can take. `null` when nobody judged the document.
 *
 * @param offers - the labels a field takes, when it's filtered to a branch
 */
export function intendedFor(
  intended: Intended | undefined,
  field: string,
  offers?: ReadonlySet<string>,
): string[] | null {
  const own = intended?.[field]
  if (own) return own
  const together = intended?.[TOGETHER]
  return together ? together.filter((label) => !offers || offers.has(label)) : null
}

/**
 * #### Divided
 * A plan as each field's own tags. A plan for a type's fields together is its one field's, where it
 * has one, as the museum's works do. `null` where there are several, since nothing says which is whose.
 */
export function divided(
  intended: Intended | undefined,
  fields: readonly string[],
): Intended | null {
  const together = intended?.[TOGETHER]
  if (!together || fields.includes(TOGETHER)) return intended ?? {}
  return fields.length === 1 ? {[fields[0]]: together} : null
}
