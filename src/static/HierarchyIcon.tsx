import {forwardRef} from 'react'
import type {SVGProps} from 'react'

/**
 * #### Hierarchy Icon
 * The plugin's own glyph for a concept hierarchy: the Taxonomy tool, the
 * concept scheme type and its previews, the Tree View tab, and the hierarchy
 * input's browse button.
 *
 * Built the way `@sanity/icons` builds theirs, since it sits beside them:
 * `forwardRef`, props spread onto the `<svg>`, `stroke="currentColor"` so it
 * takes its tone from where it sits, and a `1em` square. `@sanity/ui` sizes an
 * icon by setting `font-size` on `[data-sanity-icon]`, so only an `em` size
 * follows the text it sits in.
 *
 * The geometry is the design file's `Icon=Hierarchy` exactly as Figma exports
 * it: a 21-unit viewBox and a 1-unit stroke, where the package draws on 25
 * units with a 1.2 stroke. The design file holds icons in the 21px frame
 * `@sanity/icons` render to at text size 1, and at `1em` a viewBox only sets
 * the units the path is written in, so both grids render the same picture.
 * Rescaling to 25 was tried and drew nothing different. Staying on 21 keeps
 * the path a verbatim export, so an update is a fresh export of the
 * component's frame, with its stroke color swapped for `currentColor`.
 */
export const HierarchyIcon = forwardRef<SVGSVGElement, SVGProps<SVGSVGElement>>(
  function HierarchyIcon(props, ref) {
    return (
      <svg
        data-sanity-icon="hierarchy"
        width="1em"
        height="1em"
        viewBox="0 0 21 21"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        {...props}
        ref={ref}
      >
        <path
          d="M11.5 15.205H6.75V10.7883M11.5 15.205V16.5H17V14H11.5V15.205ZM6.75 7.5H9.5V5H4V7.5H6.75ZM6.75 7.5V10.7883M6.75 10.7883H11.5M11.5 10.7883V12H17V9.5H11.5V10.7883Z"
          stroke="currentColor"
          strokeWidth={1}
          strokeLinejoin="round"
        />
      </svg>
    )
  },
)
