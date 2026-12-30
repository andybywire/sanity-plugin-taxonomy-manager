/**
 * Puts who made each work in its `catalog`, in `data/objects.jsonl`, as the museum's captions do.
 *
 *   node demo/packages/museum/add-makers.ts
 *
 * **`data/makers.json`** has them by accession number, from its open access API on 2026-12-29. A
 * maker the museum leaves out of its own caption is left out here too, which is three of them.
 *
 * It can be run again, and always writes the same. Then run `pnpm demo:build museum`.
 */
import {readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'

import {withMakers, type Maker} from './makers.ts'

const data = join(import.meta.dirname, 'data')
const makers = JSON.parse(readFileSync(join(data, 'makers.json'), 'utf8')) as Record<
  string,
  Maker[]
>
const unused = new Set(Object.keys(makers))
const lines = readFileSync(join(data, 'objects.jsonl'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((line) => {
    const record = JSON.parse(line)
    const {catalog} = record.fields
    unused.delete(catalog.accessionNumber)
    const made = withMakers(catalog, makers[catalog.accessionNumber])
    return JSON.stringify({...record, fields: {...record.fields, catalog: made}})
  })
if (unused.size > 0) throw new Error(`makers.json names ${[...unused].join(', ')}`)
writeFileSync(join(data, 'objects.jsonl'), lines.map((line) => line + '\n').join(''))
console.log(`${lines.length} works, ${Object.keys(makers).length} with a maker`)
