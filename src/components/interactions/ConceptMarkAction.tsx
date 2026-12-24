import {getPublishedId, type DocumentId} from '@sanity/id-utils'
import {AccessDeniedIcon} from '@sanity/icons/AccessDenied'
import {PinIcon} from '@sanity/icons/Pin'
import {PinFilledIcon} from '@sanity/icons/PinFilled'
import {Box, Button, Text} from '@sanity/ui'
import {Tooltip} from '@sanity/ui/tooltip'
import {useContext, useId, useState} from 'react'

import {FieldMarksContext, FieldMatchesContext, InputSelectionContext} from '../../context'
import {MARK_TIPS, MARK_VERBS, rowMark} from '../../core/autoTag/marks'
import type {ChildConceptTerm} from '../../types'

import {ConceptEditAction} from './ConceptEditAction'

/** A touch screen, where nothing is hovered to reveal the button. */
const cannotHover = () =>
  typeof window !== 'undefined' && Boolean(window.matchMedia?.('(hover: none)').matches)

/**
 * #### Concept Mark Action
 * Pins a tag, or blocks a match, in the field an input tree is choosing for
 * (#306, Andy): one button, since a concept is applied or it isn't
 * (`rowMark`). Nothing where the field has no AutoTag.
 *
 * - **It shows on hover and on keyboard focus,** and stays while the concept is
 *   pinned or blocked, to say so and to undo it. Hidden, it can still be tabbed
 *   to. A click leaves it the focus too, which doesn't keep it there.
 * - **Its tooltip says all there is to say of the mark** (Andy), above or below
 *   its row and never over it. `@sanity/ui`'s isn't tied to its button, so the
 *   button has it as a description too.
 * - **Every row holds its slot,** so nothing moves as it comes and goes.
 * - **In a release's view** it only shows what's marked: marks are set where
 *   scores are saved from, the drafts view.
 */
export function ConceptMarkAction({
  concept,
  rowHovered,
}: {
  concept: ChildConceptTerm
  rowHovered: boolean
}) {
  const field = useContext(FieldMarksContext)
  const chips = useContext(FieldMatchesContext)?.chips
  const selection = useContext(InputSelectionContext)
  const [focused, setFocused] = useState(false)
  const [touch] = useState(cannotHover)
  const tipId = useId()
  if (!field) return null

  const id = concept.id ? getPublishedId(concept.id as DocumentId) : ''
  const action =
    field.marks && id
      ? rowMark({
          concept: id,
          applied: selection?.selectedIds.has(id) ?? false,
          matched: chips?.has(id) ?? false,
          marks: field.marks,
        })
      : null
  if (!action || (!field.canMark && !action.marked)) {
    return <ConceptEditAction reserved icon={PinIcon} message="" />
  }

  const {kind, marked} = action
  const verb = MARK_VERBS[kind][marked ? 'clear' : 'set']
  const tip = MARK_TIPS[kind][marked ? (field.canMark ? 'marked' : 'fixed') : 'available']
  const icon = kind === 'excluded' ? AccessDeniedIcon : marked ? PinFilledIcon : PinIcon
  const shown = marked || rowHovered || focused || touch
  return (
    <Tooltip
      delay={{open: 750}}
      content={
        <Box padding={1} sizing="content" style={{maxWidth: 320}}>
          <Text muted size={1}>
            {tip}
          </Text>
        </Box>
      }
      placement="top-end"
      fallbackPlacements={['bottom-end', 'top', 'bottom']}
      portal
    >
      {/* A disabled button takes no pointer events: the tooltip needs a wrapper. */}
      <span style={{display: 'inline-block'}}>
        <Button
          icon={icon}
          mode="bleed"
          aria-label={`${verb} “${concept.prefLabel}”`}
          aria-describedby={tipId}
          data-mark={marked ? kind : undefined}
          disabled={!field.canMark}
          onClick={() => field.mark(id, concept.prefLabel, kind, !marked)}
          onFocus={(event) => setFocused(event.currentTarget.matches(':focus-visible'))}
          onBlur={() => setFocused(false)}
          style={{opacity: shown ? 1 : 0}}
        />
        <span id={tipId} hidden>
          {tip}
        </span>
      </span>
    </Tooltip>
  )
}
