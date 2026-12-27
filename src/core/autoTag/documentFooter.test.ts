import {describe, expect, it} from 'vitest'

import type {DocumentAction} from './documentAction'
import type {FieldMatches} from './matchChips'
import {documentFooter, footerAnnouncement, type FooterState} from './documentFooter'

type Find = Extract<DocumentAction, {action: 'find'}>
type Refine = Extract<DocumentAction, {action: 'refine'}>

const find = (over: Partial<Find> = {}): Find => ({
  action: 'find',
  refines: false,
  searches: 3,
  upTo: false,
  blocked: null,
  ...over,
})
const refine = (over: Partial<Refine> = {}): Refine => ({
  action: 'refine',
  waitMs: 0,
  findsAgain: false,
  searches: 15,
  upTo: true,
  blocked: null,
  ...over,
})
/** Matches scored before, as many as asked. */
const refined = (count: number): FieldMatches => ({
  stage: 'refined',
  matches: Array.from({length: count}, (_, i) => ({concept: `k${i}`, score: 0.6, tier: 'strong'})),
})
/** Why AutoTag can't search, as `documentSetup` says it. */
const OFF = [{title: 'Embeddings are off for this dataset', text: 'Turn them on.'}]
const footer = (over: Partial<FooterState>) =>
  documentFooter({
    action: null,
    busy: null,
    calibrated: true,
    matches: null,
    unavailable: null,
    noConcepts: false,
    contentTitles: ['Title', 'Body'],
    failed: null,
    notSaved: null,
    olderText: false,
    ...over,
  })

// D98: what each state's line and button say.
describe('documentFooter', () => {
  it('offers Find matches with its exact cost', () => {
    expect(footer({action: find()})).toEqual({
      kind: 'offer',
      line: {icon: 'info', text: 'Finding matches will use 3 embeddings search queries.'},
      button: {icon: 'search', text: 'Find matches', name: 'Find matches', disabled: false},
    })
  })

  it('counts one query as one', () => {
    expect(footer({action: find({searches: 1})})).toMatchObject({
      line: {text: 'Finding matches will use 1 embeddings search query.'},
    })
  })

  it('says a cost is a ceiling where it is one', () => {
    expect(footer({action: find({refines: true, searches: 18, upTo: true})})).toMatchObject({
      line: {text: 'Finding matches will use up to 18 embeddings search queries.'},
    })
    expect(footer({action: refine({upTo: false, searches: 9, waitMs: 1000})})).toMatchObject({
      line: {
        text: 'Rank matches once document embeddings are updated. Uses 9 embeddings search queries.',
      },
    })
  })

  it('counts down to refining in whole seconds, under a name that doesn’t change', () => {
    expect(footer({action: refine({waitMs: 21_400})})).toEqual({
      kind: 'offer',
      line: {
        icon: 'info',
        text: 'Rank matches once document embeddings are updated. Uses up to 15 embeddings search queries.',
      },
      button: {icon: 'clock', text: 'Rank matches in 22', name: 'Rank matches', disabled: true},
    })
    // Never "in 0": the last part of a second is still a wait.
    expect(footer({action: refine({waitMs: 1})})).toMatchObject({
      button: {text: 'Rank matches in 1', disabled: true},
    })
  })

  it('offers Rank matches once the wait is over, and says what for', () => {
    expect(footer({action: refine()})).toMatchObject({
      kind: 'offer',
      line: {
        icon: 'info',
        text: 'Rank matches based on dataset embeddings for more detailed recommendations. Uses up to 15 embeddings search queries.',
      },
      button: {icon: 'filter', text: 'Rank matches', disabled: false},
    })
  })

  it('has a line alone when nothing has changed since refining', () => {
    expect(footer({action: {action: 'none'}})).toEqual({
      kind: 'line',
      line: {icon: 'check', text: 'Tag recommendations are up to date.'},
    })
  })

  describe('with matches scored before an edit', () => {
    it('offers to refresh them, with the cost', () => {
      const offered = {
        kind: 'offer',
        line: {
          icon: 'info',
          text: 'Refresh to update matches based on document edits. Uses up to 11 embeddings search queries.',
        },
        button: {
          icon: 'refresh',
          text: 'Refresh matches',
          name: 'Refresh matches',
          disabled: false,
        },
      }
      const action = find({refines: true, searches: 11, upTo: true})
      expect(footer({action, matches: refined(2)})).toEqual(offered)
      // Scored, and none good enough: still an earlier answer to bring up to date.
      expect(footer({action, matches: refined(0)})).toEqual(offered)
    })

    it('says it’s refreshing, then refining', () => {
      const progress = {spent: 1, estimate: 11}
      const matches = refined(2)
      expect(footer({busy: {step: 'find', progress, upTo: true}, matches})).toMatchObject({
        title: 'Refreshing matches',
        button: {text: 'Refresh matches', disabled: true},
      })
      expect(footer({busy: {step: 'refine', progress, upTo: true}, matches})).toMatchObject({
        title: 'Ranking matches',
      })
    })

    // Refining reads the edited text again first: the button pressed was Rank matches.
    it('doesn’t call finding again before a refine a refresh', () => {
      const progress = {spent: 0, estimate: 11}
      const matches = {stage: 'found', concepts: ['k0']} as const
      expect(
        footer({
          busy: {step: 'find', progress, upTo: true},
          matches: {...matches, concepts: [...matches.concepts]},
        }),
      ).toMatchObject({title: 'Finding matches'})
    })
  })

  // A paid search with no chip to show for it would look like it did nothing (Andy).
  it('says so when refining left the field no match', () => {
    expect(footer({action: {action: 'none'}, matches: refined(0)})).toEqual({
      kind: 'line',
      line: {icon: 'info', text: 'No strong or good matches for this field.'},
    })
    expect(footer({action: {action: 'none'}, matches: refined(2)})).toMatchObject({
      line: {text: 'Tag recommendations are up to date.'},
    })
  })

  it('warns on an uncalibrated scheme, and still says the cost', () => {
    expect(footer({action: find(), calibrated: false})).toMatchObject({
      kind: 'offer',
      line: {
        icon: 'warning',
        text: 'Concept scheme is not yet calibrated. AutoTag recommendations may be less accurate. Uses 3 embeddings search queries.',
      },
      button: {text: 'Find matches', disabled: false},
    })
  })

  it('keeps the warning, with no button, once an uncalibrated scheme’s matches are found', () => {
    const action = refine({blocked: 'not-calibrated', waitMs: 40_000})
    expect(footer({action, calibrated: false})).toEqual({
      kind: 'line',
      line: {
        icon: 'warning',
        text: 'Concept scheme is not yet calibrated. AutoTag recommendations may be less accurate.',
      },
    })
  })

  it('holds its place, its button off, while the scheme is read', () => {
    expect(footer({})).toMatchObject({
      kind: 'offer',
      line: null,
      button: {text: 'Find matches', disabled: true},
    })
  })

  it('shows how far a search has got, by its step', () => {
    const progress = {spent: 6, estimate: 12}
    expect(footer({action: find(), busy: {step: 'find', progress, upTo: false}})).toEqual({
      kind: 'searching',
      title: 'Finding matches',
      count: '6 of 12 searches',
      progress,
      button: {icon: 'search', text: 'Find matches', name: 'Find matches', disabled: true},
    })
    expect(footer({action: refine(), busy: {step: 'refine', progress, upTo: true}})).toMatchObject({
      kind: 'searching',
      title: 'Ranking matches',
      count: '6 of up to 12 searches',
      button: {icon: 'filter', text: 'Rank matches', disabled: true},
    })
  })

  it('shows a search in progress whatever the scheme’s read is doing', () => {
    const busy = {step: 'find', progress: {spent: 0, estimate: 1}, upTo: false} as const
    expect(footer({busy}).kind).toBe('searching')
    expect(footer({busy, unavailable: OFF, noConcepts: true}).kind).toBe('searching')
  })
})

// #304, piece 3: worded in `notices-and-alerts.md`, "What stops a search", in its order.
describe('what stops a search', () => {
  const failed = {error: new Error('Over quota')}
  const notSaved = {error: new Error('Failed to fetch'), saving: false}
  const refusal = {
    error: Object.assign(new Error('No.'), {details: {type: 'insufficientPermissionsError'}}),
    saving: false,
  }
  const none: DocumentAction = {action: 'none'}

  it('says when AutoTag’s setup isn’t available, with why in its details', () => {
    const line = {
      icon: 'warning',
      text: 'AutoTag configuration is not available.',
      details: OFF,
    }
    expect(footer({action: find(), unavailable: OFF})).toEqual({kind: 'line', line})
    // The scheme couldn't be read, so nothing's offered.
    expect(footer({action: null, unavailable: OFF})).toEqual({kind: 'line', line})
  })

  it('says when the field has no concepts, with no button', () => {
    const line = {icon: 'info', text: 'This field has no concepts to match yet.'}
    // Its branch has none, though the document's other fields could be searched.
    expect(footer({action: find(), noConcepts: true})).toEqual({kind: 'line', line})
    expect(footer({action: refine({waitMs: 9000}), noConcepts: true})).toEqual({
      kind: 'line',
      line,
    })
    expect(footer({action: find({blocked: 'no-concepts', searches: 0})})).toEqual({
      kind: 'line',
      line,
    })
    // Another field's search refined the document.
    expect(footer({action: none, matches: refined(0), noConcepts: true})).toEqual({
      kind: 'line',
      line,
    })
  })

  it('says where to write in a document with no text, its button off', () => {
    const action = find({blocked: 'no-text', searches: 0})
    expect(footer({action})).toEqual({
      kind: 'offer',
      line: {
        icon: 'info',
        text: 'This document has no text to match yet. Add a Title or Body to find matches.',
      },
      button: {icon: 'search', text: 'Find matches', name: 'Find matches', disabled: true},
    })
    const text = (contentTitles: string[]) => {
      const said = footer({action, contentTitles})
      return said.kind === 'offer' ? said.line?.text : null
    }
    expect(text(['Excerpt'])).toBe(
      'This document has no text to match yet. Add an Excerpt to find matches.',
    )
    expect(text(['Title', 'Summary', 'Body'])).toBe(
      'This document has no text to match yet. Add a Title, Summary or Body to find matches.',
    )
    expect(text([])).toBe('This document has no text to match yet.')
  })

  describe('a search that failed', () => {
    const details = [
      {
        title: 'The last search failed.',
        text: 'Over quota. Searches already sent still count toward your plan.',
      },
    ]

    it('says so in the words of the button beside it, to try again', () => {
      expect(footer({action: find(), failed})).toEqual({
        kind: 'offer',
        line: {
          icon: 'error',
          text: 'Matches couldn’t be found. Verify your connection and try again. Uses 3 embeddings search queries.',
          details,
        },
        button: {icon: 'search', text: 'Find matches', name: 'Find matches', disabled: false},
      })
      expect(footer({action: find(), failed, matches: refined(2)})).toMatchObject({
        line: {
          text: 'Matches couldn’t be refreshed. Verify your connection and try again. Uses 3 embeddings search queries.',
        },
        button: {text: 'Refresh matches', disabled: false},
      })
      expect(footer({action: refine(), failed})).toMatchObject({
        line: {
          text: 'Matches couldn’t be ranked. Verify your connection and try again. Uses up to 15 embeddings search queries.',
        },
        button: {text: 'Rank matches', disabled: false},
      })
    })

    it('waits for a countdown: there’s nothing to try yet', () => {
      expect(footer({action: refine({waitMs: 9000}), failed})).toMatchObject({
        line: {text: expect.stringMatching(/^Rank matches once/), icon: 'info'},
        button: {disabled: true},
      })
    })
  })

  describe('matches that weren’t saved', () => {
    it('says a role can’t save them, with who can in its details', () => {
      expect(footer({action: none, matches: refined(2), notSaved: refusal})).toEqual({
        kind: 'line',
        line: {
          icon: 'warning',
          text: 'Your role can’t save these matches, so they’ll be gone when you reload Studio.',
          details: [
            {
              title: 'These matches weren’t saved.',
              text: 'Ask someone who can publish to refresh this document’s matches, or ask an administrator to give your role Publish access to skosConceptAutoTag documents.',
            },
          ],
        },
      })
    })

    it('offers to save them again after anything else', () => {
      const saves = {
        kind: 'offer',
        line: {
          icon: 'warning',
          text: 'These matches weren’t saved. Saving again uses no searches.',
          details: [{title: 'These matches weren’t saved.', text: 'Failed to fetch.'}],
        },
        button: {
          icon: 'save',
          text: 'Save matches',
          name: 'Save matches',
          disabled: false,
          saves: true,
        },
      }
      expect(footer({action: none, matches: refined(2), notSaved})).toEqual(saves)
      // Said in place of "no strong or good matches": what was paid for is still to be saved.
      expect(footer({action: none, matches: refined(0), notSaved})).toEqual(saves)
      expect(
        footer({action: none, matches: refined(2), notSaved: {...notSaved, saving: true}}),
      ).toMatchObject({button: {text: 'Save matches', disabled: true}})
    })

    // Scores of an earlier text aren't worth saving, and there'd be no way to refresh them.
    it('gives way once the text changes, to refreshing them', () => {
      expect(footer({action: find(), matches: refined(2), notSaved: refusal})).toMatchObject({
        button: {text: 'Refresh matches', disabled: false},
      })
    })
  })

  // D120: they were ranked, and shown as up to date, and gone on the next reload.
  it('says when they weren’t saved because Sanity’s text for the document looks older', () => {
    expect(footer({action: none, matches: refined(2), olderText: true})).toEqual({
      kind: 'line',
      line: {
        icon: 'warning',
        text: 'These matches may be of an earlier version, so they weren’t saved.',
        details: [
          {
            title: 'These matches weren’t saved.',
            text: 'The text Sanity has embedded for this document doesn’t match its text here. You can still use these matches, but they’ll be gone when you reload Studio. Refreshing the scheme’s matches ranks this document again.',
          },
        ],
      },
    })
    expect(footer({action: find(), matches: refined(2), olderText: true})).toMatchObject({
      button: {text: 'Refresh matches'},
    })
  })

  it('says one thing at a time, the first that applies', () => {
    const all = {unavailable: OFF, noConcepts: true, failed, notSaved}
    const blocked = find({blocked: 'no-text', searches: 0})
    const said = (over: Partial<FooterState>) => {
      const now = footer({action: blocked, ...all, ...over})
      return now.kind === 'searching' ? now.title : now.line?.text
    }
    expect(said({})).toMatch(/^AutoTag configuration/)
    expect(said({unavailable: null})).toMatch(/^This field has no concepts/)
    expect(said({unavailable: null, noConcepts: false})).toMatch(/^This document has no text/)
    expect(said({unavailable: null, noConcepts: false, action: find()})).toMatch(
      /^Matches couldn’t be found/,
    )
  })

  it('says nothing of the setup while the document’s matches are of its text', () => {
    expect(footer({action: none, matches: refined(2), unavailable: OFF, failed})).toEqual({
      kind: 'line',
      line: {icon: 'check', text: 'Tag recommendations are up to date.'},
    })
  })
})

describe('what the footer announces', () => {
  it('says what was found, the same through the countdown, then that refining is ready', () => {
    expect(footerSays(refine({waitMs: 21_400}))).toBe('3 matches found')
    expect(footerSays(refine({waitMs: 20_400}))).toBe('3 matches found')
    expect(footerSays(refine({waitMs: 20_400}), 1)).toBe('1 match found')
    expect(footerSays(refine())).toBe('Rank matches is ready')
  })

  it('says what went wrong, rather than that ranking is ready', () => {
    const failed = {error: new Error('Over quota')}
    expect(footerAnnouncement(footer({action: refine(), failed}), 3)).toMatch(
      /^Matches couldn’t be ranked/,
    )
    const notSaved = {error: new Error('No.'), saving: false}
    expect(footerAnnouncement(footer({action: {action: 'none'}, notSaved}), 3)).toMatch(
      /^These matches weren’t saved/,
    )
  })

  it('says when recommendations are up to date', () => {
    expect(footerSays({action: 'none'})).toBe('Tag recommendations are up to date.')
  })
})

const footerSays = (action: DocumentAction, matched = 3) =>
  footerAnnouncement(footer({action}), matched)
