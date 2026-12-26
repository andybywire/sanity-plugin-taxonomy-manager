import {useElementSize} from '@sanity/ui'
import {useState} from 'react'

import {NARROW_PANE_WIDTH, paneIsNarrow} from '../core/paneLayout'

/**
 * #### Narrow Pane
 * Measures the element it is given and says whether the pane is too narrow for
 * the full layout.
 *
 * Returns a ref callback to put on the wrapper, and the answer. The ref is
 * state rather than a `useRef`, because a ref object's assignment does not
 * re-render and the hook below it would keep measuring `null` forever.
 *
 * **This is the seam over `useElementSize`, which is `@beta`.** That is the one
 * piece of borrowed surface the responsive layout rests on, so it is touched in
 * exactly one place. Everything else in the plugin reads a boolean, the
 * threshold lives in the pure core, and the component tests drive the boolean
 * rather than the library — so an upstream change to the observer fails here,
 * loudly, instead of leaving a layout that quietly stops responding.
 *
 * The alternatives are worse rather than better. `ElementQuery` carries "DO NOT
 * USE IN PRODUCTION" in its own type declaration; `useElementRect` is
 * deprecated to `(_element?: never): never`, a signature that cannot be called;
 * `useMediaIndex` reads the window, which is the case this exists to get past.
 * Native CSS container queries do work and Studio uses them — but they can only
 * hide a menu item, never move one, and `@sanity/ui` registers menu items
 * through React context rather than a DOM query, so a hidden one very likely
 * keeps its place in the focus order. A menu's items are semantic. They should
 * differ, not be painted out.
 *
 * @param below - the width the view's layout turns narrow under: the trees' by
 *   default, from `core/paneLayout`
 */
export function useNarrowPane(below: number = NARROW_PANE_WIDTH): {
  /** Put this on the element whose width decides the layout. */
  paneRef: (element: HTMLDivElement | null) => void
  narrow: boolean
} {
  const [element, setElement] = useState<HTMLDivElement | null>(null)
  const size = useElementSize(element)

  return {paneRef: setElement, narrow: paneIsNarrow(size?.content.width, below)}
}
