import {ChevronRightIcon} from '@sanity/icons/ChevronRight'
import {Button} from '@sanity/ui'

import {SLOT_PADDING_X} from '../../hooks'

/**
 * #### Toggle Button
 * The caret that opens and closes a row's children.
 *
 * Rendered only by a row that has children to disclose. A row without them
 * holds the slot with `RowSpacer` instead — this component used to do that job
 * too, drawn hidden and moved to the far left of the row, which worked and read
 * as a caret that happened to be invisible.
 */
export function ToggleButton({handler, visibility}: {handler: () => void; visibility: string}) {
  const expanded = visibility === 'open'

  return (
    <Button
      data-taxonomy-slot="caret"
      // Rotated inline rather than through a CSS module: this one rule was the
      // only thing the plugin's postcss build step existed for.
      icon={<ChevronRightIcon style={{rotate: expanded ? '90deg' : undefined}} />}
      mode={'bleed'}
      paddingX={SLOT_PADDING_X}
      aria-expanded={expanded}
      onClick={handler}
    />
  )
}
