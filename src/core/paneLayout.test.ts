import {describe, expect, it} from 'vitest'

import {AUTO_TAG_NARROW_WIDTH, NARROW_PANE_WIDTH, paneIsNarrow} from './paneLayout'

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

  // AutoTag's panel needs more room than a tree does (D104).
  it('takes a view’s own threshold in place of the trees’', () => {
    expect(AUTO_TAG_NARROW_WIDTH).toBeGreaterThan(NARROW_PANE_WIDTH)
    expect(paneIsNarrow(AUTO_TAG_NARROW_WIDTH - 1, AUTO_TAG_NARROW_WIDTH)).toBe(true)
    expect(paneIsNarrow(AUTO_TAG_NARROW_WIDTH, AUTO_TAG_NARROW_WIDTH)).toBe(false)
    expect(paneIsNarrow(AUTO_TAG_NARROW_WIDTH - 1)).toBe(false)
    expect(paneIsNarrow(undefined, AUTO_TAG_NARROW_WIDTH)).toBe(false)
  })
})
