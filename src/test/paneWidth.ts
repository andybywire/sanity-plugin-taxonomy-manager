import {act} from '@testing-library/react'

/**
 * #### Pane Width
 * A `ResizeObserver` that reports the width you tell it to.
 *
 * The responsive layout hangs off one measurement, and jsdom has no layout
 * engine to take it — every element there is zero by zero. So the tests drive
 * the observer instead, which is the one place a width enters the plugin.
 *
 * This replaces the global for the duration of a test. `@sanity/ui` constructs
 * its observer inside `subscribe`, at the moment a hook subscribes rather than
 * at module load, so a replacement installed before rendering is the one that
 * gets used. (The project's test setup installs a no-op observer for the
 * primitives that touch one; `restorePaneObserver` puts it back.)
 */

type ResizeCallback = (entries: unknown[]) => void

let callbacks: ResizeCallback[] = []
let original: typeof globalThis.ResizeObserver

/** Install the controllable observer. Call from `beforeEach`. */
export function installPaneObserver(): void {
  callbacks = []
  original = globalThis.ResizeObserver
  globalThis.ResizeObserver = class {
    constructor(callback: ResizeCallback) {
      callbacks.push(callback)
    }
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  } as unknown as typeof globalThis.ResizeObserver
}

/** Put the project's own observer back. Call from `afterEach`. */
export function restorePaneObserver(): void {
  globalThis.ResizeObserver = original
  callbacks = []
}

/**
 * A height for the fake entry to carry. Nothing reads it — only the width
 * decides the layout, and that is the argument. Named rather than written in
 * as a number so it cannot be mistaken for `NARROW_PANE_WIDTH`, which is the
 * one value here that matters and lives in `core/paneLayout`.
 */
const UNREAD_HEIGHT = 400

/**
 * Report a pane width to everything currently measuring, and let React settle.
 *
 * The entry carries both the boxes `@sanity/ui` reads — it takes the width from
 * `contentRect` and the border box from `borderBoxSize`, and throws on an entry
 * missing either.
 */
export function reportPaneWidth(width: number): void {
  const entry = {
    contentRect: {width, height: UNREAD_HEIGHT},
    borderBoxSize: [{inlineSize: width, blockSize: UNREAD_HEIGHT}],
  }

  act(() => {
    for (const callback of callbacks) callback([entry])
  })
}
