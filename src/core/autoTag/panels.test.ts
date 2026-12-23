import {describe, expect, it} from 'vitest'

import type {SetupItem, SetupState} from './gettingStarted'
import {afterFirstRun, configurationMissing, panelsOnLoad} from './panels'

const items = (...states: SetupState[]): SetupItem[] =>
  states.map((state) => ({key: 'embeddings', label: state, state, note: null}))

// #308, D97: which panels are open when the scheme's pane loads.
describe('panelsOnLoad', () => {
  const closed = {configuration: false, match: false, tune: false, tag: false}

  it('opens Configuration alone while required configuration is missing, calibrated or not', () => {
    const alone = {...closed, configuration: true}
    expect(panelsOnLoad({missing: true, calibrated: false})).toEqual(alone)
    expect(panelsOnLoad({missing: true, calibrated: true})).toEqual(alone)
  })

  it('opens Configuration and Match when configured and never run', () => {
    expect(panelsOnLoad({missing: false, calibrated: false})).toEqual({
      ...closed,
      configuration: true,
      match: true,
    })
  })

  it('opens Match, Tune and Tag when configured and calibrated', () => {
    expect(panelsOnLoad({missing: false, calibrated: true})).toEqual({
      configuration: false,
      match: true,
      tune: true,
      tag: true,
    })
  })
})

describe('afterFirstRun', () => {
  it('opens Tune and Tag, and leaves Configuration and Match as they are', () => {
    for (const configuration of [true, false]) {
      for (const match of [true, false]) {
        expect(afterFirstRun({configuration, match, tune: false, tag: false})).toEqual({
          configuration,
          match,
          tune: true,
          tag: true,
        })
      }
    }
  })
})

describe('configurationMissing', () => {
  it('is missing with any required item still to do', () => {
    expect(configurationMissing(items('done', 'todo', 'done'))).toBe(true)
    expect(configurationMissing(items('done', 'done'))).toBe(false)
  })

  // Andy, 2026-12-23: a role that can't read the settings can still run AutoTag (D2).
  it('doesn’t count an item that couldn’t be read as missing', () => {
    expect(configurationMissing(items('unknown', 'done', 'unknown'))).toBe(false)
  })
})
