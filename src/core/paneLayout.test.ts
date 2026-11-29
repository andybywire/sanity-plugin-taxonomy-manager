import {describe, expect, it} from 'vitest'

import {NARROW_PANE_WIDTH, paneIsNarrow} from './paneLayout'

describe('paneIsNarrow', () => {
  it('is narrow below the threshold and wide at it', () => {
    expect(paneIsNarrow(NARROW_PANE_WIDTH - 1)).toBe(true)
    expect(paneIsNarrow(NARROW_PANE_WIDTH)).toBe(false)
    expect(paneIsNarrow(NARROW_PANE_WIDTH + 1)).toBe(false)
  })

  // The first render, before the observer has reported. Answering *wide* there
  // draws what the plugin drew before any of this existed, and a narrow pane
  // corrects itself on the observer's first callback. Answering narrow would
  // flash the collapsed layout into every pane on the way up.
  it('answers wide for a pane it has not measured', () => {
    expect(paneIsNarrow(null)).toBe(false)
    expect(paneIsNarrow(undefined)).toBe(false)
  })

  // A pane mid-collapse, or one in a hidden tab, reports zero. That is narrow
  // by any reading — and it is not the unmeasured case, which is `null`.
  it('answers narrow for a pane of no width', () => {
    expect(paneIsNarrow(0)).toBe(true)
  })
})
