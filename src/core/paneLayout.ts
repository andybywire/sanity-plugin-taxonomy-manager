/**
 * #### Pane Layout
 * Whether the pane the tree is drawn in is too narrow for its full layout.
 *
 * One threshold, read once, and both views move together. The governance view
 * runs out of room well before the Tree View's header does — its bars need a
 * couple of hundred pixels that nothing else in the plugin asks for — and the
 * two render the same hierarchy in sibling tabs, so an editor switching between
 * them at a width where one had collapsed and the other had not would see the
 * tree rearrange itself for no reason they could name.
 *
 * Measured on the pane, not the viewport. A pane is narrow on a phone and it is
 * narrow when an editor drags a column in on a wide screen, and the second case
 * is the one a media query cannot see.
 *
 * Pure: reads a number and returns a boolean.
 */

/**
 * The width, in pixels, below which both views take their narrow layout.
 *
 * Starts from Studio's own first breakpoint — its theme's `media` scale steps
 * at 360, 600, 900 — but measures something different: the pane's content box
 * rather than the window. A pane is always narrower than the window holding it,
 * so this collapses earlier than Studio's chrome does, which is the intent. The
 * governance view is the binding constraint and it wants the room.
 *
 * A round number settled by eye, not a derived one. There is no theme token for
 * "the width at which a hierarchy stops fitting".
 */
export const NARROW_PANE_WIDTH = 500

/**
 * Whether a pane of this width takes the narrow layout.
 *
 * `null` means the pane has not been measured yet — the first render, before
 * the resize observer has reported. That answers *wide*, deliberately: the wide
 * layout is what the plugin has always drawn, so an unmeasured pane renders
 * what it would have rendered before this existed, and a narrow one corrects
 * itself on the observer's first callback. The other default would flash the
 * collapsed layout into every pane on the way up.
 */
export function paneIsNarrow(width: number | null | undefined): boolean {
  if (width === null || width === undefined) return false
  return width < NARROW_PANE_WIDTH
}
