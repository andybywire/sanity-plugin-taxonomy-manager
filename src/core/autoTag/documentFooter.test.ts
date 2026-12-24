import {describe, expect, it} from 'vitest'

import type {DocumentAction} from './documentAction'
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
const footer = (over: Partial<FooterState>) =>
  documentFooter({
    action: null,
    busy: null,
    calibrated: true,
    matched: null,
    unavailable: false,
    ...over,
  })

// D98: what each state's line and button say.
describe('documentFooter', () => {
  it('offers Find matches with its exact cost', () => {
    expect(footer({action: find()})).toEqual({
      kind: 'offer',
      line: {icon: 'info', text: 'Finding matches will use 3 embeddings search queries'},
      button: {icon: 'search', text: 'Find matches', name: 'Find matches', disabled: false},
    })
  })

  it('counts one query as one', () => {
    expect(footer({action: find({searches: 1})})).toMatchObject({
      line: {text: 'Finding matches will use 1 embeddings search query'},
    })
  })

  it('says a cost is a ceiling where it is one', () => {
    expect(footer({action: find({refines: true, searches: 18, upTo: true})})).toMatchObject({
      line: {text: 'Finding matches will use up to 18 embeddings search queries'},
    })
    expect(footer({action: refine({upTo: false, searches: 9})})).toMatchObject({
      line: {
        text: 'Refine matches using your calibrated scheme. Uses 9 embeddings search queries',
      },
    })
  })

  it('counts down to refining in whole seconds, under a name that doesn’t change', () => {
    expect(footer({action: refine({waitMs: 21_400})})).toEqual({
      kind: 'offer',
      line: {
        icon: 'info',
        text: 'Refine matches using your calibrated scheme. Uses up to 15 embeddings search queries',
      },
      button: {icon: 'clock', text: 'Refine matches in 22', name: 'Refine matches', disabled: true},
    })
    // Never "in 0": the last part of a second is still a wait.
    expect(footer({action: refine({waitMs: 1})})).toMatchObject({
      button: {text: 'Refine matches in 1', disabled: true},
    })
  })

  it('offers Refine matches once the wait is over', () => {
    expect(footer({action: refine()})).toMatchObject({
      kind: 'offer',
      button: {icon: 'filter', text: 'Refine matches', disabled: false},
    })
  })

  it('has a line alone when nothing has changed since refining', () => {
    expect(footer({action: {action: 'none'}})).toEqual({
      kind: 'line',
      line: {icon: 'check', text: 'Tag recommendations are up to date'},
    })
  })

  // A paid search with no chip to show for it would look like it did nothing (Andy).
  it('says so when refining left the field no match', () => {
    expect(footer({action: {action: 'none'}, matched: 0})).toEqual({
      kind: 'line',
      line: {icon: 'info', text: 'No strong or good matches for this field'},
    })
    expect(footer({action: {action: 'none'}, matched: 2})).toMatchObject({
      line: {text: 'Tag recommendations are up to date'},
    })
  })

  it('warns on an uncalibrated scheme, and still says the cost', () => {
    expect(footer({action: find(), calibrated: false})).toMatchObject({
      kind: 'offer',
      line: {
        icon: 'warning',
        text: 'Concept scheme is not yet calibrated. AutoTag recommendations may not be accurate. Uses 3 embeddings search queries',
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
        text: 'Concept scheme is not yet calibrated. AutoTag recommendations may not be accurate.',
      },
    })
  })

  it('says when AutoTag’s setup isn’t available', () => {
    expect(footer({unavailable: true})).toEqual({
      kind: 'line',
      line: {icon: 'warning', text: 'AutoTag configuration is not available.'},
    })
  })

  it('holds its place, its button off, while the scheme is read', () => {
    expect(footer({})).toMatchObject({
      kind: 'offer',
      line: null,
      button: {text: 'Find matches', disabled: true},
    })
  })

  it.each(['no-text', 'no-concepts'] as const)('offers no search with %s', (blocked) => {
    expect(footer({action: find({blocked, searches: 0})})).toMatchObject({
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
      title: 'Refining matches',
      count: '6 of up to 12 searches',
      button: {icon: 'filter', text: 'Refine matches', disabled: true},
    })
  })

  it('shows a search in progress whatever the scheme’s read is doing', () => {
    const busy = {step: 'find', progress: {spent: 0, estimate: 1}, upTo: false} as const
    expect(footer({busy}).kind).toBe('searching')
    expect(footer({busy, unavailable: true}).kind).toBe('searching')
  })
})

describe('what the footer announces', () => {
  it('says what was found, the same through the countdown, then that refining is ready', () => {
    expect(footerSays(refine({waitMs: 21_400}))).toBe('3 matches found')
    expect(footerSays(refine({waitMs: 20_400}))).toBe('3 matches found')
    expect(footerSays(refine({waitMs: 20_400}), 1)).toBe('1 match found')
    expect(footerSays(refine())).toBe('Refine matches is ready')
  })

  it('says when recommendations are up to date', () => {
    expect(footerSays({action: 'none'})).toBe('Tag recommendations are up to date')
  })
})

const footerSays = (action: DocumentAction, matched = 3) =>
  footerAnnouncement(footer({action, matched}), matched)
