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
 *   the next round's record replaces theirs (#299, D91), which keeps it small.
 * - **A round stops cleanly when the same error repeats** for
 *   {@link REPEATED_FAILURES} documents in a row: a dataset at its document
 *   limit, a release past its size, a rate limit, a permission problem. The
 *   errors' wording isn't documented, so the rule is the repetition.
 *
 * Pure.
 */

import {countOf, formatCount} from './count'
import {
  publishSteps,
  type DraftedDocument,
  type DraftedRecord,
  type DraftRevisions,
} from './drafted'
import {messageOf} from './errorText'
import type {DocumentChange} from './stage'

/** The most documents a round stages: a release's cap on versions, used for drafts too. */
export const ROUND_SIZE = 1000

/**
 * How many documents are read, then written, at a time (D114). Sanity can't guard
 * a draft's edit or discard by revision, so what an editor does between AutoTag's
 * read and its write is lost: a small group keeps that to a second or two, for one
 * read in every ten writes.
 */
export const WRITE_GROUP = 10

/** #### Groups Of: items in order, `size` at a time. */
export function groupsOf<T>(items: readonly T[], size: number = WRITE_GROUP): T[][] {
  const groups: T[][] = []
  for (let i = 0; i < items.length; i += size) groups.push(items.slice(i, i + size))
  return groups
}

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

/** What Tag's Tagged drafts shows (#299, D88). */
export type TaggedDrafts = {
  /** The batch's documents, in the order staged. */
  documents: string[]
  /** Those holding unpublished edits, from before AutoTag or since, which Publish leaves (D91). */
  edited: string[]
  /** Those with no draft now: the panel puts back one discarded, and drops the rest (D92). */
  gone: string[]
  /** The drafts AutoTag made, unpublished and untouched: what Publish publishes. */
  publishable: number
  /** The documents eligible when the batch was staged, or `null` in a record from before. */
  eligible: number | null
}

/**
 * #### Tagged Drafts
 * The batch a record holds, `null` with none. A draft with unpublished edits
 * outside AutoTag, there before it or made since, stays listed and is marked,
 * since Publish leaves it (#299, D91). One that's gone stays listed for the
 * moment it takes to see whether it was discarded or published (D92).
 */
export function taggedDrafts(
  record: DraftedRecord | null | undefined,
  revisions: DraftRevisions,
): TaggedDrafts | null {
  const steps = publishSteps(record?.documents ?? [], revisions)
  if (steps.length === 0) return null
  const having = (...outcomes: string[]) =>
    steps.filter((s) => outcomes.includes(s.outcome)).map((s) => s.document)
  return {
    documents: steps.map((s) => s.document),
    edited: having('had-draft', 'edited'),
    gone: having('gone'),
    publishable: having('publish').length,
    eligible: record?.eligible ?? null,
  }
}

/** #### Only Edits Left: every draft left has unpublished edits, so Clear takes Publish's place (D92). */
export function onlyEditsLeft(drafts: TaggedDrafts): boolean {
  return drafts.edited.length > 0 && drafts.edited.length === drafts.documents.length
}

/**
 * #### Tagged Drafts Line
 * Beneath the Tagged drafts heading (Andy, D85): "2 of 78 eligible documents",
 * or "2 drafts" in a record from before the eligible count.
 */
export function taggedDraftsLine(drafts: TaggedDrafts): string {
  const n = drafts.documents.length
  if (drafts.eligible === null) return countOf(n, 'draft', 'drafts')
  return `${formatCount(n)} of ${countOf(drafts.eligible, 'eligible document', 'eligible documents')}`
}

/**
 * #### Unpublished Edits Note
 * Above the buttons, when drafts have unpublished edits outside AutoTag
 * (Andy, D91, D92): that Publish leaves them, or, once only they are left, how
 * to go on. `null` with none.
 */
export function unpublishedEditsNote(drafts: TaggedDrafts): string | null {
  if (drafts.edited.length === 0) return null
  return onlyEditsLeft(drafts)
    ? 'Publish drafts with unpublished edits individually or clear them from this list to continue applying tags.'
    : 'Documents with unpublished edits made outside of AutoTag will not be published as part of this batch. You can publish them individually here, or clear them in the next step and publish them later from the standard Studio document list.'
}

/**
 * #### Published Line
 * The toast after Publish (Andy, D91): what was published, and what stays in
 * draft, left to its editors; and which drafts are out of date (D113).
 */
export function publishedLine(counts: {
  published: number
  failed: number
  left: number
  /** Drafts whose published document has changed since AutoTag staged them. */
  outdated?: number
}): string {
  const documents = (n: number) => countOf(n, 'document', 'documents')
  const {published, failed, left, outdated = 0} = counts
  const parts = [
    `${documents(published)} published${failed > 0 ? `, ${formatCount(failed)} failed` : ''}.`,
  ]
  if (left > 0) {
    parts.push(
      `${documents(left)} with unpublished changes outside of AutoTag ${left === 1 ? 'remains' : 'remain'} in the draft state.`,
    )
  }
  if (outdated > 0) {
    parts.push(
      outdated === 1
        ? '1 draft is out of date: its published document has changed since AutoTag tagged it. Discard the draft, then tag the document again.'
        : `${formatCount(outdated)} drafts are out of date: their published documents have changed since AutoTag tagged them. Discard the drafts, then tag the documents again.`,
    )
  }
  return parts.join(' ')
}

/**
 * #### Unsaved Drafts Note
 * After Discard or Publish, when the drafts changed but AutoTag's record of them
 * couldn't be saved (D114), so Tagged drafts goes on listing them. What was
 * published leaves the list by itself; what was discarded waits for another
 * Discard, since the record says one is under way (D92).
 */
export function unsavedDraftsNote(mode: 'undo' | 'publish'): string {
  return mode === 'undo'
    ? 'AutoTag couldn’t update its list, so they may still show here. Discard again to clear them.'
    : 'AutoTag couldn’t update its list, so they may still show here for now.'
}

/**
 * #### Settling Note
 * How far publishing or discarding drafts has got (D129): "Publishing 20 of
 * 1,000…". A batch goes one document at a time, and can take minutes.
 */
export function settlingNote({
  mode,
  done,
  total,
}: {
  mode: 'undo' | 'publish'
  done: number
  total: number
}): string {
  return `${mode === 'publish' ? 'Publishing' : 'Discarding'} ${formatCount(done)} of ${formatCount(total)}…`
}
