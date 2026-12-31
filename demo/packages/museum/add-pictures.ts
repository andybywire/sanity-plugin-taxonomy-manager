/**
 * Puts each work's picture and real height in its `catalog`, in `data/objects.jsonl`.
 *
 *   node demo/packages/museum/add-pictures.ts
 *
 * - **`data/pictures.json`** has each picture's address, its size in pixels, where the work is in it,
 *   and the museum's measurements. They came from its open access API on 2026-12-29. The pixels were
 *   counted in the files themselves, since the API's own figures were wrong for 35.
 * - **`real-size.ts`** works out which measurement the picture shows.
 * - **`data/sizes-by-hand.json`** has the ones it reads wrongly, each with why.
 *
 * It can be run again, and always writes the same. Then run `pnpm demo:build museum`.
 */
import {readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'

import {pictureFieldsOf, type ByHand, type Picture} from './real-size.ts'

const data = join(import.meta.dirname, 'data')
const read = <T>(file: string) => JSON.parse(readFileSync(join(data, file), 'utf8')) as T
const pictures = read<Record<string, Picture>>('pictures.json')
const byHand = read<Record<string, ByHand>>('sizes-by-hand.json')

const OURS = /^(image|realHeight)/
const unused = new Set(Object.keys(byHand))
let sized = 0
const lines = readFileSync(join(data, 'objects.jsonl'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((line) => {
    const {imageUrl: _, ...record} = JSON.parse(line)
    const {accessionNumber, objectType} = record.fields.catalog
    if (!pictures[accessionNumber]) throw new Error(`no picture entry for ${accessionNumber}`)
    unused.delete(accessionNumber)
    const catalog = Object.fromEntries(
      Object.entries(record.fields.catalog).filter(([field]) => !OURS.test(field)),
    )
    const added = pictureFieldsOf(pictures[accessionNumber], objectType, byHand[accessionNumber])
    if (added.realHeight) sized += 1
    return JSON.stringify({
      ...record,
      fields: {...record.fields, catalog: {...catalog, ...added}},
    })
  })
if (unused.size > 0) throw new Error(`sizes-by-hand.json names ${[...unused].join(', ')}`)
writeFileSync(join(data, 'objects.jsonl'), lines.map((line) => line + '\n').join(''))
console.log(`${lines.length} works, ${sized} with a real height`)
