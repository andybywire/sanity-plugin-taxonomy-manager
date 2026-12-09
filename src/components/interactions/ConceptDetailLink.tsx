import {Button, Text, Box, Badge, Flex} from '@sanity/ui'

import {SLOT_PADDING_X} from '../../hooks'
import {Tooltip} from '@sanity/ui/tooltip'
import {useCallback, useContext} from 'react'
// On `sanity/_singletons`, the one entry Studio 6 and 7 both publish it from (#216).
import {RouterContext} from 'sanity/_singletons'
import {usePaneRouter} from 'sanity/structure'

import {activeConceptId, isActiveConcept} from '../../core/activeConcept'
import {conceptPane} from '../../core/newConcept'
import type {VersionMarker} from '../../core/publicationStatus'
import type {VersionStatusLine} from '../../core/versionStatus'
import type {ChildConceptTerm} from '../../types'

import {ConceptStatusMarkers} from './ConceptStatusMarkers'
import {useSelectedStyle} from './useSelectedStyle'
import {VersionStatusTooltip} from './VersionStatusTooltip'

/**
 * #### Concept Detail Link
 * Renders a link to a concept in the hierarchy tree that opens in a new pane,
 * marked as current when its document is the one already open there.
 */
export function ConceptDetailLink({
  concept,
  topConcept = false,
  orphan = false,
  inputComponent = false,
  statusMarkers,
  versionLines,
  template,
}: {
  concept: ChildConceptTerm
  topConcept?: boolean
  orphan?: boolean
  inputComponent?: boolean
  /**
   * Version markers, drawn at the far end of this button rather than beside
   * it: the button's background is the row's hover and selected shading, and
   * Studio draws the same markers inside that shading, as part of the row
   * rather than as an action next to it. Omitted wherever the markers are
   * gated off.
   */
  statusMarkers?: readonly VersionMarker[]
  /**
   * Every version of the concept, dated — the tooltip Studio's document lists
   * show over their markers. Given whenever the versions are known, in place
   * of `View "X"`, which only restated the label under the pointer; in a
   * release that includes a row with no marker, whose versions are elsewhere.
   */
  versionLines?: readonly VersionStatusLine[]
  /**
   * For a concept the scheme references that doesn't exist yet: the template
   * its pane opens on, so the click reopens it to be finished rather than
   * opening a document that isn't there.
   */
  template?: ChildConceptTerm['template']
}) {
  const routerContext = useContext(RouterContext)
  const {routerPanesState, groupIndex} = usePaneRouter()

  const {id, prefLabel} = concept ?? {}
  const displayLabel = prefLabel || '[new concept]'

  // Input trees render this link only for concepts with no prefLabel, so a
  // highlight there would mark one '[new concept]' row among siblings that
  // can never mark (they render ConceptSelectLink) — a rendering bug, not a cue.
  const isActive =
    !inputComponent && isActiveConcept(id, activeConceptId(routerPanesState, groupIndex))

  // Studio's current-item treatment, shared with the input tree's selected
  // terms — see `useSelectedStyle` for why each piece is set where it is.
  const selectedStyle = useSelectedStyle(isActive)

  const openInNewPane = useCallback(() => {
    if (!routerContext || !id) {
      return
    }

    const panes = [...routerPanesState]
    panes.splice(groupIndex + 1, groupIndex + 1, [conceptPane(id, template)])

    const href = routerContext.resolvePathFromState({panes})
    routerContext.navigateUrl({path: href})
  }, [id, template, routerContext, routerPanesState, groupIndex])

  return (
    <Tooltip
      delay={{open: 750}}
      content={
        versionLines?.length ? (
          <VersionStatusTooltip lines={versionLines} />
        ) : (
          <Box padding={1} sizing="content">
            <Text muted size={1}>
              {template ? 'Not created yet: open it to finish' : `View "${prefLabel}"`}
            </Text>
          </Box>
        )
      }
      fallbackPlacements={['right', 'left']}
      placement="top"
    >
      <Button
        mode="bleed"
        paddingLeft={SLOT_PADDING_X}
        onClick={openInNewPane}
        width="fill"
        aria-current={isActive ? 'true' : undefined}
        // Studio's own current-item treatment: a solid blue fill, which is
        // what the structure panes use for the item whose pane is open, while
        // gray stays the hover and the ancestor state. No outline — that was
        // this plugin's own invention and it read as foreign beside the panes
        // either side of it.
        //
        // The colors come from `color.selectable`, the palette Studio styles
        // those items from. It carries both schemes, so dark mode needs no
        // second set of values. Nothing in `@sanity/ui` consumes `selectable`
        // — no component offers this state — so, as with the publication
        // markers, the behavior is reproduced from the theme rather than
        // imported from Studio.
        //
        // A background only, never a `boxShadow`: `@sanity/ui` draws the focus
        // ring with one, and an inline shadow here would override it and leave
        // a keyboard user unable to see where they are.
        style={selectedStyle.button}
      >
        {/* Button lays its own `justify` out only for the `text`/`icon` props;
            anything passed as children goes into a plain Box, which would stack
            the label and the dots. So the row inside the button is ours. */}
        <Flex align="center" gap={2}>
          {/* The label takes whatever the badge and the markers leave, and
              `minWidth` lets it shrink below its own text so it ellipsizes
              there rather than widening the row.

              The badge is a sibling of the label rather than the last word
              inside it. Nested in the `Text`, it was part of what
              `textOverflow` truncated — so a long enough title ellipsized away
              the one thing on the row that says what kind of concept this is.
              A label is the most expendable thing here and the badge is among
              the least: the title is readable in the pane beside this one, and
              on hover, while "top concept" and "orphan" appear nowhere else.
              The same slot carries `recommended` in the browsers, which is
              worth even less when it is the part that disappears. */}
          <Flex align="center" gap={3} flex={1} style={{minWidth: 0}}>
            <Text
              size={2}
              weight={topConcept ? 'bold' : 'regular'}
              textOverflow="ellipsis"
              style={{minWidth: 0, ...selectedStyle.label}}
            >
              {displayLabel}
            </Text>
            {(topConcept || orphan) && (
              <Badge fontSize={0} style={selectedStyle.chip}>
                {topConcept ? 'top concept' : 'orphan'}
              </Badge>
            )}
          </Flex>
          {statusMarkers && (
            <ConceptStatusMarkers markers={statusMarkers} colors={selectedStyle.markers} />
          )}
        </Flex>
      </Button>
    </Tooltip>
  )
}
