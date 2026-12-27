/**
 * Gives every concept without a `conceptId` one, in a package's taxonomy files.
 *
 *   pnpm demo:ids <package>
 *
 * Each is worked out once from the concept's document id, then kept: fields and records name a
 * concept by it, so a label may change and the identifier may not.
 */
import {createHash} from 'node:crypto'
import {readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'

import {parseCsv, toCsv} from './csv.ts'
import type {DemoManifest} from './manifest.ts'

const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
const identifier = (text: string) => {
  let rest = BigInt(`0x${createHash('sha256').update(text).digest('hex')}`)
  let id = ''
  for (let i = 0; i < 6; i++) {
    id += ALPHABET[Number(rest % 62n)]
    rest /= 62n
  }
  return id
}

const folder = join(import.meta.dirname, '..', 'packages', process.argv[2] ?? '')
const {manifest} = (await import(join(folder, 'manifest.ts'))) as {manifest: DemoManifest}
for (const {file, idPrefix} of manifest.taxonomies) {
  const path = join(folder, 'taxonomies', file)
  const [header, ...rows] = parseCsv(readFileSync(path, 'utf8'))
  const [id, conceptId] = [header.indexOf('id'), header.indexOf('conceptId')]
  let filled = 0
  for (const row of rows) {
    if (row[conceptId]?.trim() || !row[id]?.trim()) continue
    row[conceptId] = identifier(idPrefix + row[id])
    filled += 1
  }
  writeFileSync(path, toCsv([header, ...rows]))
  console.log(`${file}: ${filled} identifiers added`)
}
