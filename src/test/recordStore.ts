import type {RecordMutation} from '../core/autoTag/recordWrites'
import {
  CONCEPT_RECORD_TYPE,
  recordId,
  type ConceptRecord,
  type SchemeRecord,
} from '../core/autoTag/records'

type Stored = Record<string, unknown>

const FIELD = /^\w+$/
const KEYED = /^(\w+)\[_key=="([^"]+)"\]$/
const LAST = /^(\w+)\[-1\]$/

/**
 * An in-memory Content Lake for AutoTag's records (#283): it applies the
 * mutations `core/autoTag/recordWrites` plans, as the Studio adapter sends
 * them, so a test can read back what a run left behind and plan the next run
 * from it.
 *
 * Only the shapes those writes use are understood: `createIfNotExists`, and
 * patches that `set` and `setIfMissing` top-level fields, `unset` a field or
 * an array item by `_key`, and `insert` after an array's last item. Anything
 * else throws, and so does an array left holding a `_key` twice, so a write
 * that forgot to unset can't pass unnoticed.
 *
 * Sanity's docs give no order for the operations within one patch (read
 * 2026-12-18: the HTTP patches reference and the client's mutations guide say
 * only that they apply atomically). The store applies them as set,
 * setIfMissing, unset, insert; a write whose result would differ in another
 * order is one to split into patches, which apply in sequence.
 */
export function recordStore() {
  const documents = new Map<string, Stored>()

  function patch(mutation: Extract<RecordMutation, {patch: unknown}>['patch']) {
    const {id, set, setIfMissing, unset, insert, ifRevisionID: _revision, ...rest} = mutation
    if (Object.keys(rest).length > 0)
      throw new Error(`unknown patch operations: ${Object.keys(rest)}`)
    const document = documents.get(id)
    if (!document) throw new Error(`no document ${id} to patch`)
    for (const [path, value] of Object.entries(set ?? {})) {
      if (!FIELD.test(path)) throw new Error(`unsupported set path: ${path}`)
      document[path] = structuredClone(value)
    }
    for (const [path, value] of Object.entries(setIfMissing ?? {})) {
      if (!FIELD.test(path)) throw new Error(`unsupported setIfMissing path: ${path}`)
      if (document[path] === undefined) document[path] = structuredClone(value)
    }
    for (const path of unset ?? []) {
      const keyed = KEYED.exec(path)
      if (keyed) {
        const [, field, key] = keyed
        const items = (document[field] ?? []) as {_key?: string}[]
        document[field] = items.filter((item) => item._key !== key)
      } else if (FIELD.test(path)) {
        delete document[path]
      } else throw new Error(`unsupported unset path: ${path}`)
    }
    if (insert) {
      const last = LAST.exec(insert.after)
      if (!last) throw new Error(`unsupported insert: after ${insert.after}`)
      const items = document[last[1]]
      if (!Array.isArray(items)) throw new Error(`${id}: ${last[1]} is not an array`)
      items.push(...structuredClone(insert.items))
      const keys = items.map((item: {_key?: string}) => item._key).filter(Boolean)
      if (new Set(keys).size !== keys.length)
        throw new Error(`${id}: ${last[1]} holds a _key twice`)
    }
  }

  function apply(mutations: readonly RecordMutation[]): void {
    for (const mutation of mutations) {
      if ('createIfNotExists' in mutation) {
        const {_id} = mutation.createIfNotExists
        if (!documents.has(_id)) documents.set(_id, structuredClone(mutation.createIfNotExists))
      } else patch(mutation.patch)
    }
  }

  return {
    apply,
    /** As the data port's `useWriteRecords` takes them. */
    write: (mutations: readonly RecordMutation[]): Promise<void> => {
      apply(mutations)
      return Promise.resolve()
    },
    /** Every concept record, as a later read returns them. */
    concepts: (): ConceptRecord[] =>
      structuredClone(
        [...documents.values()].filter((d) => d._type === CONCEPT_RECORD_TYPE),
      ) as ConceptRecord[],
    /** A scheme's record, as a later read returns it, or `null`. */
    scheme: (scheme: string): SchemeRecord | null =>
      (structuredClone(documents.get(recordId(scheme))) as SchemeRecord | undefined) ?? null,
  }
}
