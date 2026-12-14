/**
 * A one-off backfill for #251 (D39): concept records written before scores
 * named the schemes that kept them. `autotag` holds the only such records, all
 * written by the first pass over Human Past (#208), so every entry is kept by
 * that scheme and every record was scored for it. **It spends no search.**
 *
 *   pnpm --filter studio exec sanity exec fixtures/auto-tag-corpus/keptby-backfill.ts --with-user-token
 *   pnpm --filter studio exec sanity exec fixtures/auto-tag-corpus/keptby-backfill.ts --with-user-token -- --write
 *
 * Without `--write` it says what it would change and changes nothing. With it,
 * each record is patched on the revision it was read at, all in one
 * transaction. A record that already has `scoredFor` is left alone, so running
 * it again does nothing. (GROQ reads a missing field as `null`, not absent.)
 */

import {getCliClient} from 'sanity/cli'

import {CONCEPT_RECORD_TYPE, SCHEME_RECORD_TYPE} from '../../../src/core/autoTag/records'

const DATASET = 'autotag'
const WRITE = process.argv.includes('--write')
const client = getCliClient({apiVersion: '2025-02-19'}).withConfig({dataset: DATASET})

type OldEntry = {_key: string; doc: string; raw: number; docFingerprint: string; keptBy?: string[]}
type OldRecord = {_id: string; _rev: string; scoredFor: string[] | null; scores: OldEntry[] | null}

const schemes = await client.fetch<string[]>(`*[_type == $type].scheme`, {type: SCHEME_RECORD_TYPE})
if (schemes.length !== 1) {
  console.error(`Expected one scheme record in ${DATASET}, found ${schemes.length}. Stopping.`)
  process.exit(1)
}
const [scheme] = schemes

const records = await client.fetch<OldRecord[]>(
  `*[_type == $type]{_id, _rev, scoredFor, scores}`,
  {type: CONCEPT_RECORD_TYPE},
  {perspective: 'raw'},
)
const todo = records.filter((r) => r.scoredFor === null)
const entries = todo.reduce((n, r) => n + (r.scores?.length ?? 0), 0)
console.log(
  `${records.length} concept records in ${DATASET}; ${todo.length} need backfilling, with ${entries} entries, ` +
    `all for ${scheme}.`,
)
if (todo.length === 0 || !WRITE) {
  if (todo.length > 0) console.log('Dry run: nothing written. Add --write to apply.')
  process.exit(0)
}

const transaction = client.transaction()
for (const record of todo) {
  transaction.patch(record._id, (patch) =>
    patch.ifRevisionId(record._rev).set({
      scoredFor: [scheme],
      scores: (record.scores ?? []).map((entry) => ({...entry, keptBy: [scheme]})),
    }),
  )
}
await transaction.commit()

const after = await client.fetch<{
  records: number
  unscored: number
  entries: number
  unkept: number
}>(
  `{
    "records": count(*[_type == $type]),
    "unscored": count(*[_type == $type && !($scheme in scoredFor)]),
    "entries": count(*[_type == $type].scores[]),
    "unkept": count(*[_type == $type].scores[!($scheme in keptBy)])
  }`,
  {type: CONCEPT_RECORD_TYPE, scheme},
  {perspective: 'raw'},
)
console.log(
  `Written. ${after.records} records, ${after.unscored} not scored for ${scheme}; ` +
    `${after.entries} entries, ${after.unkept} not kept by it.`,
)
