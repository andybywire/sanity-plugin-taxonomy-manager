import {Box} from '@sanity/ui'

import {useControlWidth} from '../hooks'

/**
 * #### Row Spacer
 * Empty boxes a control wide, padding a row out at its far left edge to the
 * width of the level it sits in.
 *
 * They sit at the far edge rather than where the missing control would go, so
 * the grip stays beside the label it picks up. Usually there is one, or none;
 * two only where a row asks for neither control in a level whose widest row
 * asks for both.
 *
 * Replaces an earlier trick of rendering `ToggleButton` with `visibility:
 * hidden` and moving it left. That held the right width by construction, which
 * was its whole argument, but it also put phantom buttons in every childless
 * row's DOM and left the slot's purpose legible only from a prop name. The
 * width comes instead from `useControlWidth`, which is already the source of
 * the tree's indent — so a spacer and the step it lines up with are one number
 * rather than two that have to agree.
 */
export function RowSpacer({count}: {count: number}) {
  const width = useControlWidth()

  return (
    <>
      {Array.from({length: Math.max(0, count)}, (_, i) => (
        <Box key={i} data-taxonomy-slot="spacer" style={{width, flexShrink: 0}} />
      ))}
    </>
  )
}
