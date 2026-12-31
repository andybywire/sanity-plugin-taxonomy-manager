/**
 * A scheme record created twice in one transaction (#237, D32): a first full
 * pass's scheme writes, built by `core/autoTag/recordWrites` and sent as one
 * transaction the way the Studio adapter sends record writes, to `autotag`
 * only, on a throwaway scheme record. **It spends no search.**
 *
 *   pnpm --filter studio exec sanity exec fixtures/auto-tag-corpus/lastrun-check.ts --with-user-token
 *
 * The calibration's write and the last run's write each start with
 * `createIfNotExists`. On a record that doesn't exist yet, the second should
 * find the record the first created and do nothing. It reads the record back,
 * checks both patches landed, then deletes it.
 */

import {getCliClient} from 'sanity/cli'

import type {Calibration} from '../../../src/core/autoTag/calibration'
import {calibrationWrite, lastRunWrite} from '../../../src/core/autoTag/recordWrites'
import {recordId, type SchemeRecord} from '../../../src/core/autoTag/records'

const DATASET = 'autotag'
const SCHEME = 'lastrun-check'
const ID = recordId(SCHEME)
const client = getCliClient({apiVersion: '2025-02-19'}).withConfig({dataset: DATASET})

if (await client.getDocument(ID)) {
  console.error(`${ID} already exists in ${DATASET}. Stopping: this check needs it missing.`)
  process.exit(1)
}

const calibration: Calibration = {
  floor: 4.8,
  mins: [0.36, 0.43],
  shares: [0.161, 0.051],
  pairs: 2628,
  documents: 73,
  concepts: 36,
  thin: false,
}
const at = new Date().toISOString()
const fields = [{documentType: 'article', field: 'themes'}]
const mutations = [
  ...calibrationWrite(SCHEME, calibration, at),
  ...lastRunWrite(SCHEME, {at, spent: 36, fields}),
]
console.log(`One transaction: ${mutations.map((m) => Object.keys(m)[0]).join(', ')}.`)

let failed = false
try {
  const result = await client.mutate(mutations as Parameters<typeof client.mutate>[0], {
    returnDocuments: false,
  })
  console.log(
    `Committed ${result.transactionId}: ${result.results.map((r) => r.operation).join(', ')}.`,
  )
  const record = await client.getDocument<SchemeRecord>(ID)
  const checks: [string, boolean][] = [
    ['the record exists', record !== undefined],
    ['its calibration landed, with the run time', record?.calibration?.at === at],
    ['its last run landed, with the same time', record?.lastRun?.at === at],
    ['the last run spent 36', record?.lastRun?.spent === 36],
    ['the last run holds one field', record?.lastRun?.fields.length === 1],
    ['rules stayed null', record?.rules === null],
  ]
  for (const [name, ok] of checks) console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`)
  failed = checks.some(([, ok]) => !ok)
} catch (error) {
  failed = true
  console.error('The transaction was refused:', error instanceof Error ? error.message : error)
} finally {
  await client.delete(ID)
  const left = await client.getDocument(ID)
  console.log(left ? `NOT deleted: ${ID} is still in ${DATASET}.` : `Deleted ${ID}; nothing left.`)
}
process.exit(failed ? 1 : 0)
