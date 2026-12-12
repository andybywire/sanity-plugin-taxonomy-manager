import {Box} from '@sanity/ui'

import {DescriptionBlock} from './DescriptionBlock'
import {SchemeHeader} from './SchemeHeader'

/**
 * #### Scheme Pane Top
 * What the Tree View and Stats open with, above their hierarchy: the scheme
 * header, then the scheme's description when it has one (Figma, "Tree View —
 * Subjects" and "Stats View — Subjects").
 *
 * Shared rather than written twice, which is what keeps the two trees starting
 * at the same height, so switching tabs doesn't shift every row. 20px at the
 * sides and 32px on top, as Studio's Editor pads its form. Below the
 * description, 12px here and the hierarchy's own 20px make Figma's 32.
 */
export function SchemePaneTop({title, description}: {title?: string; description?: string}) {
  return (
    <Box paddingX={4} paddingTop={5}>
      <SchemeHeader title={title} />
      {description ? (
        <Box paddingBottom={3}>
          <DescriptionBlock title="Scheme Description" body={description} />
        </Box>
      ) : null}
    </Box>
  )
}
