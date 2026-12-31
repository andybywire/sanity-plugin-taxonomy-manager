import {describe, expect, it} from 'vitest'

import {
  documentAction,
  EMBEDDING_WAIT_MS,
  watchedFingerprint,
  type DocumentState,
} from './documentAction'

const NOW = 1_000_000
const ago = (seconds: number) => NOW - seconds * 1000

/** Saved ten minutes ago, three chunks, against a calibrated scheme of 36 concepts. */
const state = (over: Partial<DocumentState> = {}): DocumentState => ({
  now: NOW,
  edited: ago(600),
  found: null,
  refined: null,
  notEmbedded: null,
  chunks: 3,
  concepts: 36,
  reachable: 36,
  sure: [2],
  shortlistSize: 15,
  calibrated: true,
  ...over,
})

describe('documentAction', () => {
  describe('before any matches', () => {
    it('finds matches alone just after an edit, at a search a chunk', () => {
      expect(documentAction(state({edited: ago(10)}))).toEqual({
        action: 'find',
        refines: false,
        searches: 3,
        upTo: false,
        blocked: null,
      })
    })

    // Andy: if the user doesn't need to wait, don't make them.
    it('finds and refines at once when the last edit was a minute ago or more', () => {
      const both = {action: 'find', refines: true, searches: 11, upTo: true}
      expect(documentAction(state())).toMatchObject(both)
      expect(documentAction(state({edited: NOW - EMBEDDING_WAIT_MS}))).toMatchObject(both)
      expect(documentAction(state({edited: NOW - EMBEDDING_WAIT_MS + 1}))).toMatchObject({
        refines: false,
      })
    })

    it('finds matches alone in a scheme with no calibration, however old the edit', () => {
      expect(documentAction(state({calibrated: false}))).toMatchObject({
        action: 'find',
        refines: false,
        searches: 3,
        blocked: null,
      })
    })

    it('finds matches alone in a document never saved, which Sanity can’t have embedded', () => {
      expect(documentAction(state({edited: null}))).toMatchObject({action: 'find', refines: false})
    })

    it('is blocked with no text to search from, or no concepts to search', () => {
      expect(documentAction(state({chunks: 0}))).toMatchObject({searches: 0, blocked: 'no-text'})
      const none = {searches: 0, blocked: 'no-concepts'}
      expect(documentAction(state({concepts: 0}))).toMatchObject(none)
      // Its fields are filtered to empty branches, or an author has settled every one (#306).
      expect(documentAction(state({reachable: 0}))).toMatchObject(none)
    })
  })

  describe('once matches are found', () => {
    const found = {edited: ago(20), found: ago(5)}

    it('counts down to refining, from the last edit', () => {
      expect(documentAction(state(found))).toEqual({
        action: 'refine',
        waitMs: 40_000,
        searches: 8,
        upTo: true,
        findsAgain: false,
        blocked: null,
      })
      expect(documentAction(state({...found, now: NOW + 40_000}))).toMatchObject({waitMs: 0})
    })

    it('keeps them after another edit: the countdown restarts, and refining reads the new text', () => {
      expect(documentAction(state({found: ago(20), edited: ago(5)}))).toMatchObject({
        action: 'refine',
        waitMs: 55_000,
        findsAgain: true,
        searches: 11,
      })
    })

    // Refining would read the text again first, and there's none to read.
    it('is blocked once the text is all taken out', () => {
      expect(documentAction(state({...found, edited: ago(2), chunks: 0}))).toMatchObject({
        action: 'find',
        searches: 0,
        blocked: 'no-text',
      })
    })

    it('counts down again when refining found the document not embedded yet', () => {
      const waited = {edited: ago(90), found: ago(80), notEmbedded: ago(15)}
      expect(documentAction(state(waited))).toMatchObject({action: 'refine', waitMs: 45_000})
    })

    it('never waits longer than the countdown, though the server’s clock runs ahead', () => {
      expect(documentAction(state({edited: NOW + 30_000, found: NOW}))).toMatchObject({
        waitMs: EMBEDDING_WAIT_MS,
      })
    })

    it('can’t refine without a calibration, and says so', () => {
      expect(documentAction(state({...found, calibrated: false}))).toMatchObject({
        action: 'refine',
        blocked: 'not-calibrated',
      })
    })

    // Refining could never read the new text, so the button would be stuck.
    it('finds matches again after an edit when there’s no calibration to refine with', () => {
      const edited = {found: ago(20), edited: ago(5), calibrated: false}
      expect(documentAction(state(edited))).toMatchObject({action: 'find', refines: false})
    })
  })

  describe('once refined', () => {
    it('has nothing to do until the document changes', () => {
      const refined = {edited: ago(90), found: ago(80), refined: ago(10)}
      expect(documentAction(state(refined))).toEqual({action: 'none'})
    })

    // A scheme's run scored it, and nothing has been searched from the document itself.
    it('has nothing to do for a document whose stored scores are of its text', () => {
      expect(documentAction(state({refined: ago(600)}))).toEqual({action: 'none'})
      expect(documentAction(state({refined: ago(700)}))).toMatchObject({action: 'find'})
    })

    it('starts over after an edit, so new text never waits for its first matches', () => {
      const edited = {found: ago(80), refined: ago(40), edited: ago(10)}
      expect(documentAction(state(edited))).toMatchObject({action: 'find', refines: false})
      expect(documentAction(state({...edited, now: NOW + 60_000}))).toMatchObject({
        action: 'find',
        refines: true,
      })
    })
  })

  describe('what refining costs, at most', () => {
    const cost = (over: Partial<DocumentState>) => {
      const action = documentAction(state({edited: ago(90), found: ago(80), ...over}))
      return 'searches' in action ? [action.searches, action.upTo] : null
    }

    it('counts eight, a branch’s own among them', () => {
      expect(cost({})).toEqual([8, true])
      expect(cost({sure: [2, 3, 3]})).toEqual([8, true])
    })

    // Where the branches' best leave no room, the whole scheme's best two are on top of them.
    it('counts two more beside three branches, where a field takes the whole scheme', () => {
      expect(cost({sure: [2, 3, 3, 3]})).toEqual([11, true])
      expect(cost({sure: [3, 3, 3]})).toEqual([9, true])
      // They may be the branch's own, so even a few can be fewer.
      expect(cost({sure: [2, 1], shortlistSize: 2})).toEqual([3, true])
    })

    it('never counts more than its fields could take, or than the rules shortlist', () => {
      expect(cost({reachable: 5})).toEqual([5, true])
      expect(cost({shortlistSize: 6})).toEqual([6, true])
    })

    // Too few to stop early.
    it('is exact when there are no more than the misses it stops at', () => {
      expect(cost({reachable: 3})).toEqual([3, false])
    })
  })
})

describe('watchedFingerprint', () => {
  const document = {
    _id: 'drafts.d1',
    _updatedAt: 't1',
    title: 'Title',
    body: 'Body.',
    slug: 'title',
    themes: [{_ref: 'a'}],
  }
  const fields = {projected: ['title', 'body'], content: ['title', 'body'], tags: ['themes']}
  const print = (change: object, over: Partial<typeof fields> | {projected: null} = {}) =>
    watchedFingerprint({...document, ...change}, {...fields, ...over})

  it('changes with a field the embeddings or the search reads, and no other', () => {
    expect(print({body: 'Edited.'})).not.toBe(print({}))
    expect(print({slug: 'other', _updatedAt: 't2'})).toBe(print({}))
    // Searched, though the projection leaves it out.
    expect(print({slug: 'other'}, {content: ['slug']})).not.toBe(print({}, {content: ['slug']}))
  })

  it('watches the whole document when all of it is embedded, but never the tags', () => {
    const whole = {projected: null}
    expect(print({slug: 'other'}, whole)).not.toBe(print({}, whole))
    expect(print({themes: [{_ref: 'b'}], _updatedAt: 't2'}, whole)).toBe(print({}, whole))
  })

  it('never watches a tag field, even one the projection embeds', () => {
    const embedded = {projected: ['title', 'body', 'themes']}
    expect(print({themes: []}, embedded)).toBe(print({}, embedded))
  })
})
