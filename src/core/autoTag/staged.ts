/**
 * #### Staged
 * One release at a time (D30, D36): the release the scheme panel staged into,
 * kept on the scheme record (`staged`) so it survives a free rebuild and a
 * reload, and checked against the release's own document on every read.
 *
 * - **Only an open release blocks staging:** active, scheduled, or between
 *   states. A published, archived or deleted release reads as nothing staged,
 *   so a stale record is harmless and a read never writes. Measured on dev: a
 *   published release stays as a `system.release` document with `state:
 *   "published"`; a deleted one is gone, versions and all (D27).
 * - **A state this doesn't know counts as open,** the safe side.
 * - **Clearing** archives the release, then deletes it, each an action of its
 *   own, as `stage-check.ts` did (D27). Only an active release can be cleared
 *   from the panel: a scheduled one has to be unscheduled in Releases first.
 *
 * Pure.
 */

import type {StagedRelease} from './records'
import type {StagingAction} from './stage'

/** A release's document, as `RELEASE_STATE_QUERY` flattens it. */
export type ReleaseState = {
  /** The release's name: the `<name>` in `versions.<name>.<id>`. */
  name: string
  state: string
  title: string | null
  releaseType: string | null
}

/** What the panel shows of the release it staged into, while it's open. */
export type OpenStaged = StagedRelease & {
  title: string | null
  state: string
  /** Active, so the panel can archive and delete it. */
  clearable: boolean
}

/**
 * #### Release Href
 * Where Studio's releases tool shows a release (#300, D90): `{basePath}/releases/{name}`.
 * Built to Studio's route; unverified in this repo's Studios, which stage to drafts.
 */
export function releaseHref(basePath: string, name: string): string {
  return `${basePath.replace(/\/+$/, '')}/releases/${encodeURIComponent(name)}`
}

/** #### Release Document Id: a release's system document. */
export const releaseDocumentId = (name: string): string => `_.releases.${name}`

/** One release's document, by `$id`, under `raw`. */
export const RELEASE_STATE_QUERY =
  '*[_id == $id][0]{name, state, "title": metadata.title, "releaseType": metadata.releaseType}'

const CLOSED = new Set(['published', 'archived', 'deleted'])

/** #### Is Open Release: still taking versions, or on its way to publishing. */
export function isOpenRelease(state: string): boolean {
  return !CLOSED.has(state)
}

/**
 * #### Staged Status
 * The release the panel staged into, while it's open; `null` when nothing is
 * recorded, or the recorded release is gone, published or archived.
 *
 * @param release - the recorded release's document, or `null` when it's gone
 */
export function stagedStatus(
  staged: StagedRelease | null | undefined,
  release: ReleaseState | null,
): OpenStaged | null {
  if (!staged || !release || !isOpenRelease(release.state)) return null
  return {
    release: staged.release,
    at: staged.at,
    title: release.title,
    state: release.state,
    clearable: release.state === 'active',
  }
}

/** #### Release Archive Action: the first step of clearing, in a request of its own. */
export function releaseArchiveAction(name: string): StagingAction {
  return {actionType: 'sanity.action.release.archive', releaseId: name}
}

/** #### Release Delete Action: the second step, once the release is archived. */
export function releaseDeleteAction(name: string): StagingAction {
  return {actionType: 'sanity.action.release.delete', releaseId: name}
}
