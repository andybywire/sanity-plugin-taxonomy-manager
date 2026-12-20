/**
 * #### Rounds
 * Staging in rounds (#273, `capacity.md`): at most {@link ROUND_SIZE}
 * documents a round, to a release or to drafts.
 *
 * - **A release holds at most 1,000 document versions** (Sanity's technical
 *   limits). Drafts have no such cap, but a round of the same size keeps a
 *   staging's time, its extra drafts against the plan's documents per
 *   dataset, the drafts record's 4 MB write, and a reviewer's load in bounds
 *   (Andy, 2026-12-17).
 * - **The round takes the first documents in the order given,** the order the
 *   run read them. The panel's next selection picks up the rest: documents
 *   already tagged read back as tagged.
 * - **A drafts round waits until the last one is settled:** until no draft
 *   AutoTag created is still unpublished and untouched. Drafts left to their
 *   editors, one that existed before or was edited since, don't block it, and
 *   drop out of the record, which keeps it small.
 * - **A round stops cleanly when the same error repeats** for
 *   {@link REPEATED_FAILURES} documents in a row: a dataset at its document
 *   limit, a release past its size, a rate limit, a permission problem. The
 *   errors' wording isn't documented, so the rule is the repetition.
 *
 * Pure.
 */

import {
  publishSteps,
  undoSteps,
  type DraftedDocument,
  type DraftedRecord,
  type DraftRevisions,
} from './drafted'
import type {DocumentChange} from './stage'

/** The most documents a round stages: a release's cap on versions, used for drafts too. */
export const ROUND_SIZE = 1000

/** How many documents in a row failing with the same error stop a round. */
export const REPEATED_FAILURES = 5

/** #### Next Round: the first {@link ROUND_SIZE} changes, in the order given, and how many remain. */
export function nextRound(changes: readonly DocumentChange[]): {
  round: DocumentChange[]
  remaining: number
} {
  return {
    round: changes.slice(0, ROUND_SIZE),
    remaining: Math.max(changes.length - ROUND_SIZE, 0),
  }
}

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error)

/**
 * #### Failure Streak
 * The stop rule, kept across a round's documents: `fail` says whether the
 * same error has now repeated {@link REPEATED_FAILURES} times in a row, and
 * `succeed` starts the count again. A different error starts it at one.
 */
export function failureStreak(): {fail: (error: unknown) => boolean; succeed: () => void} {
  let last: string | null = null
  let count = 0
  return {
    fail(error) {
      const message = messageOf(error)
      count = message === last ? count + 1 : 1
      last = message
      return count >= REPEATED_FAILURES
    },
    succeed() {
      last = null
      count = 0
    },
  }
}

/**
 * #### Drafts Waiting
 * The documents a drafts round waits for: drafts AutoTag created that are
 * still unpublished and untouched, the ones its publish would publish.
 */
export function draftsWaiting(
  entries: readonly DraftedDocument[],
  drafts: DraftRevisions,
): string[] {
  return publishSteps(entries, drafts)
    .filter((step) => step.outcome === 'publish')
    .map((step) => step.document)
}

/**
 * #### Still Drafted
 * The record's entries still as AutoTag left them, which undo can still
 * reach: the rest, edited since or gone, are their editors' now, and drop
 * out.
 */
export function stillDrafted(
  entries: readonly DraftedDocument[],
  drafts: DraftRevisions,
): DraftedDocument[] {
  const reachable = new Set(
    undoSteps(entries, drafts)
      .filter((step) => step.outcome === 'discard' || step.outcome === 'restore')
      .map((step) => step.document),
  )
  return entries.filter((entry) => reachable.has(entry.document))
}

/** What 3. Tag's Tagged drafts shows (#299, D88). */
export type TaggedDrafts = {
  /** The drafts still as AutoTag left them, which Discard can reach, in the order staged. */
  documents: string[]
  /** The drafts AutoTag made, unpublished and untouched: what Publish publishes. */
  publishable: number
  /** The documents eligible when the batch was staged, or `null` in a record from before. */
  eligible: number | null
}

/**
 * #### Tagged Drafts
 * The drafts a record holds as AutoTag left them, `null` when there are none:
 * a draft edited since is its editor's, and drops out. A draft that was there
 * before AutoTag is listed, since Discard puts it back, but Publish leaves it
 * to its editor (D55), so `publishable` can count fewer.
 */
export function taggedDrafts(
  record: DraftedRecord | null | undefined,
  revisions: DraftRevisions,
): TaggedDrafts | null {
  const entries = record?.documents ?? []
  const listed = stillDrafted(entries, revisions)
  if (listed.length === 0) return null
  return {
    documents: listed.map((entry) => entry.document),
    publishable: draftsWaiting(entries, revisions).length,
    eligible: record?.eligible ?? null,
  }
}

/**
 * #### Tagged Drafts Line
 * Beneath the Tagged drafts heading (Andy, D85): "2 of 78 eligible documents",
 * or "2 drafts" in a record from before the eligible count.
 */
export function taggedDraftsLine(drafts: TaggedDrafts): string {
  const n = drafts.documents.length
  if (drafts.eligible === null) return `${n} ${n === 1 ? 'draft' : 'drafts'}`
  return `${n} of ${drafts.eligible} eligible ${drafts.eligible === 1 ? 'document' : 'documents'}`
}

/**
 * #### Prior Drafts Note
 * Why Publish counts fewer than the list, when it does (Andy's review, D89):
 * a listed draft that was there before AutoTag, which Discard puts back but
 * Publish leaves to its editor (D55). `null` when they agree.
 */
export function priorDraftsNote(drafts: TaggedDrafts): string | null {
  const prior = drafts.documents.length - drafts.publishable
  if (prior <= 0) return null
  return prior === 1
    ? '1 draft was there before AutoTag. Publish leaves it to its editor.'
    : `${prior} drafts were there before AutoTag. Publish leaves them to their editors.`
}
