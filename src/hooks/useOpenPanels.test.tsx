import {act, renderHook} from '@testing-library/react'
import {describe, expect, it} from 'vitest'

import {useOpenPanels} from './useOpenPanels'

type Input = Parameters<typeof useOpenPanels>[0]
const render = (initialProps: Input) =>
  renderHook((props: Input) => useOpenPanels(props), {initialProps})

// #308, D97: the panels open by the scheme's state on load, then are the user's.
describe('useOpenPanels', () => {
  it('opens by the scheme’s state, then keeps what the user opens and closes', () => {
    const {result, rerender} = render({settled: true, missing: false, calibrated: true})
    expect(result.current.open).toMatchObject({match: true, tune: true, tag: true})
    act(() => result.current.toggle('tune'))
    expect(result.current.open).toMatchObject({match: true, tune: false, tag: true})
    rerender({settled: true, missing: true, calibrated: true})
    expect(result.current.open).toMatchObject({configuration: false, match: true, tune: false})
  })

  // The same trap as D94's unchecked types: Studio draws the view while the scheme document
  // loads, with no fields yet, which reads as configuration missing.
  it('waits for a settled reading before it decides', () => {
    const {result, rerender} = render({settled: false, missing: true, calibrated: true})
    rerender({settled: true, missing: false, calibrated: true})
    expect(result.current.open).toEqual({
      configuration: false,
      match: true,
      tune: true,
      tag: true,
    })
  })

  it('opens Tune and Tag when the first run finishes, leaving the rest', () => {
    const {result, rerender} = render({settled: true, missing: false, calibrated: false})
    expect(result.current.open).toEqual({
      configuration: true,
      match: true,
      tune: false,
      tag: false,
    })
    act(() => result.current.toggle('configuration'))
    rerender({settled: true, missing: false, calibrated: true})
    expect(result.current.open).toEqual({
      configuration: false,
      match: true,
      tune: true,
      tag: true,
    })
  })

  it('doesn’t take the first reading of a calibrated scheme for a first run finishing', () => {
    const {result, rerender} = render({settled: false, missing: false, calibrated: null})
    rerender({settled: true, missing: true, calibrated: true})
    expect(result.current.open).toEqual({
      configuration: true,
      match: false,
      tune: false,
      tag: false,
    })
  })
})
