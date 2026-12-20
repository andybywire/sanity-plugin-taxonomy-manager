import {describe, expect, it} from 'vitest'

import {
  isOpenRelease,
  releaseArchiveAction,
  releaseDeleteAction,
  releaseDocumentId,
  RELEASE_STATE_QUERY,
  stagedStatus,
  type ReleaseState,
  releaseHref,
} from './staged'

const release = (state: string): ReleaseState => ({
  name: 'rTag12345',
  state,
  title: 'Auto Tag: Subjects',
  releaseType: 'undecided',
})
const STAGED = {release: 'rTag12345', at: '2026-12-11T19:00:00Z'}

describe("a release's document", () => {
  it('is read by its system id, its state and metadata flattened', () => {
    expect(releaseDocumentId('rTag12345')).toBe('_.releases.rTag12345')
    expect(RELEASE_STATE_QUERY).toBe(
      '*[_id == $id][0]{name, state, "title": metadata.title, "releaseType": metadata.releaseType}',
    )
  })
})

describe('isOpenRelease', () => {
  // Measured on dev (D36): a published release stays as a document; a deleted one is gone.
  it('is false once a release is published, archived or deleted', () => {
    expect(isOpenRelease('published')).toBe(false)
    expect(isOpenRelease('archived')).toBe(false)
    expect(isOpenRelease('deleted')).toBe(false)
  })

  it('is true while it is active, scheduled, or between states, and for a state it does not know', () => {
    for (const state of ['active', 'scheduled', 'scheduling', 'publishing', 'archiving', 'new']) {
      expect(isOpenRelease(state)).toBe(true)
    }
  })
})

describe('stagedStatus', () => {
  it('names the open release the panel staged into, and whether it can be cleared', () => {
    expect(stagedStatus(STAGED, release('active'))).toEqual({
      release: 'rTag12345',
      at: '2026-12-11T19:00:00Z',
      title: 'Auto Tag: Subjects',
      state: 'active',
      clearable: true,
    })
  })

  // A scheduled release has to be unscheduled before it can be archived.
  it("can't clear a release that isn't active", () => {
    expect(stagedStatus(STAGED, release('scheduled'))).toMatchObject({clearable: false})
  })

  it('reads a release that is gone, published or archived as nothing staged', () => {
    expect(stagedStatus(STAGED, null)).toBeNull()
    expect(stagedStatus(STAGED, release('published'))).toBeNull()
    expect(stagedStatus(STAGED, release('archived'))).toBeNull()
  })

  it('is nothing staged without a record', () => {
    expect(stagedStatus(null, release('active'))).toBeNull()
    expect(stagedStatus(undefined, null)).toBeNull()
  })
})

describe('clearing a release', () => {
  it('archives it, then deletes it, each an action of its own', () => {
    expect(releaseArchiveAction('rTag12345')).toEqual({
      actionType: 'sanity.action.release.archive',
      releaseId: 'rTag12345',
    })
    expect(releaseDeleteAction('rTag12345')).toEqual({
      actionType: 'sanity.action.release.delete',
      releaseId: 'rTag12345',
    })
  })
})

// #300, D90: "Open release" links to the release in Studio's releases tool.
describe('releaseHref', () => {
  it('puts the release under the workspace’s releases tool', () => {
    expect(releaseHref('/studio', 'rAbc')).toBe('/studio/releases/rAbc')
    expect(releaseHref('/', 'rAbc')).toBe('/releases/rAbc')
    expect(releaseHref('/autotag/', 'r A')).toBe('/autotag/releases/r%20A')
  })
})
