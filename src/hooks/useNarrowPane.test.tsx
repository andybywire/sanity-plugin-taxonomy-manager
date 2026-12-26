import {act, renderHook} from '@testing-library/react'
import {afterEach, beforeEach, describe, expect, it} from 'vitest'

import {NARROW_PANE_WIDTH} from '../core/paneLayout'
import {UiProviders} from '../test/renderWithUi'

import {useNarrowPane} from './useNarrowPane'

/**
 * The seam over `useElementSize`, which `@sanity/ui` ships as `@beta`.
 *
 * This drives the real hook rather than a stand-in for it, through a
 * ResizeObserver of our own that reports what we tell it to. The point is the
 * borrowed surface: `useElementSize` reads `entry.contentRect` and
 * `entry.borderBoxSize` and hands back `{content: {width}}`, and if any of that
 * moves under us this test fails rather than the layout quietly ceasing to
 * respond — which is the failure a beta dependency actually threatens, and one
 * no amount of testing our own components would catch.
 *
 * `@sanity/ui` constructs the observer inside `subscribe`, at the moment the
 * hook subscribes, so replacing the global before rendering is enough. (The
 * project's test setup installs a no-op one for the primitives that touch it;
 * this replaces that for the duration and puts it back.)
 */

type ResizeCallback = (entries: unknown[]) => void

let callbacks: ResizeCallback[] = []
let originalResizeObserver: typeof globalThis.ResizeObserver

/** Report a width to every observer currently subscribed. */
function reportWidth(width: number) {
  const entry = {
    // The height is carried because `@sanity/ui` reads it, and is never read
    // back. Only the width decides the layout.
    contentRect: {width, height: 400},
    borderBoxSize: [{inlineSize: width, blockSize: 400}],
  }
  act(() => {
    for (const callback of callbacks) callback([entry])
  })
}

beforeEach(() => {
  callbacks = []
  originalResizeObserver = globalThis.ResizeObserver
  globalThis.ResizeObserver = class {
    constructor(callback: ResizeCallback) {
      callbacks.push(callback)
    }
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  } as unknown as typeof globalThis.ResizeObserver
})

afterEach(() => {
  globalThis.ResizeObserver = originalResizeObserver
})

/** Render the hook with its ref attached to a real element, as a view does. */
function renderNarrowPane(below?: number) {
  const element = document.createElement('div')
  document.body.appendChild(element)

  const view = renderHook(() => useNarrowPane(below), {wrapper: UiProviders})
  act(() => view.result.current.paneRef(element))

  return view
}

describe('useNarrowPane', () => {
  it('answers wide until the pane has been measured', () => {
    const {result} = renderNarrowPane()

    expect(result.current.narrow).toBe(false)
  })

  it('answers narrow once the pane reports a width below the threshold', () => {
    const {result} = renderNarrowPane()

    reportWidth(NARROW_PANE_WIDTH - 100)
    expect(result.current.narrow).toBe(true)
  })

  it('answers wide once the pane reports a width at or above it', () => {
    const {result} = renderNarrowPane()

    reportWidth(NARROW_PANE_WIDTH + 100)
    expect(result.current.narrow).toBe(false)
  })

  it('measures against the threshold it’s given', () => {
    const {result} = renderNarrowPane(NARROW_PANE_WIDTH + 200)

    reportWidth(NARROW_PANE_WIDTH + 100)
    expect(result.current.narrow).toBe(true)
  })

  // A pane an editor drags in and back out: the whole case a media query
  // cannot see, since the window never changes size.
  it('follows the pane across the threshold, both ways', () => {
    const {result} = renderNarrowPane()

    reportWidth(NARROW_PANE_WIDTH + 100)
    expect(result.current.narrow).toBe(false)

    reportWidth(NARROW_PANE_WIDTH - 100)
    expect(result.current.narrow).toBe(true)

    reportWidth(NARROW_PANE_WIDTH + 100)
    expect(result.current.narrow).toBe(false)
  })

  // The ref has to be state, not a `useRef`: assigning a ref object does not
  // re-render, so the hook beneath it would keep measuring nothing forever.
  it('subscribes only once it has an element to measure', () => {
    renderHook(() => useNarrowPane(), {wrapper: UiProviders})

    expect(callbacks).toHaveLength(0)
  })
})
