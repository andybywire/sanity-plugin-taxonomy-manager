import {CloseIcon} from '@sanity/icons/Close'
import {Box, Button, Card, Flex, Stack, Text} from '@sanity/ui'
import {Popover} from '@sanity/ui/popover'
import {Tooltip} from '@sanity/ui/tooltip'
import {
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import {stringToPath, useSchema} from 'sanity'
import {usePaneRouter} from 'sanity/structure'

import {NarrowPaneContext} from '../../context'
import {activeConceptId, isActiveConcept} from '../../core/activeConcept'
import type {DocumentRow, FieldSummary} from '../../core/autoTag/overview'
import {
  previewRows,
  previewScale,
  rowCounts,
  rowParts,
  type RowPart,
} from '../../core/autoTag/preview'
import type {BarScale} from '../../core/autoTag/tagRows'
import type {SchemaType} from '../../types'
import {useRowsInView} from '../../hooks/useRowsInView'
import {ConceptUseRow, TITLE_INSET} from '../../views/ConceptUseRow'
import {useSelectedStyle} from '../interactions/useSelectedStyle'

import {BAR_PARTS, BarPieces, BarTicks} from './FieldBar'

/**
 * Width a tag takes on a Preview row's bar: Figma's Staging Preview draws a
 * field with a max of 6 at 160px from -1 to 6, a 19px piece and a 3px gap a
 * tag. Every Preview draws its rows at this density, whatever the field's cap.
 */
export const PREVIEW_TAG_WIDTH = 22

/**
 * A row's height: `ConceptUseRow`'s 33px icon box, inside its button's 8px
 * padding above and below. Derived, not measured: the field's height is to be
 * tuned (Andy, 2026-12-19).
 */
const ROW_HEIGHT = 49
const ROW_GAP = 4
const VISIBLE_ROWS = 5
/** Five rows, the gaps between them, and the field's own 4px padding. */
const PREVIEW_HEIGHT = VISIBLE_ROWS * ROW_HEIGHT + (VISIBLE_ROWS - 1) * ROW_GAP + 2 * 4

const LIST_RESET: CSSProperties = {listStyle: 'none', margin: 0, padding: 0}

/**
 * The Preview button's tooltip (Andy's review, D83), as `notices-and-alerts.md`
 * words it.
 */
export const PREVIEW_HELP =
  'Preview the tags recommended by this configuration for each document. No changes are made to document drafts until you create drafts in the next step below.'

/**
 * #### Preview Toggle
 * The Staging Preview's button beside a field's bar (#297, D82): "Preview",
 * smaller than the panel's other buttons, as Figma draws it (13px text, a
 * bordered ghost button), with a tooltip saying what it does; open, a close
 * icon in its place.
 *
 * - **One button for both,** so focus stays on it.
 * - **The close icon hugs its icon, against the right edge** (Andy's review,
 *   D83), in a slot that keeps the Preview button's width, so the bar beside
 *   it doesn't move as it toggles. A hidden copy of the label holds the slot
 *   open.
 * - **The tooltip only on "Preview",** and a hidden description of its own, as
 *   `InfoLabel` gives its button: `@sanity/ui`'s Tooltip doesn't tie its content
 *   to its trigger.
 * - **Off when there's nothing to list,** never while open, so it can always
 *   close.
 * - **Escape closes the open Preview too** ({@link useEscapeToClose}).
 */
export function PreviewToggle({
  id,
  open,
  disabled,
  label,
  controls,
  onToggle,
}: {
  /** The button's id: where Escape returns the focus to. */
  id: string
  open: boolean
  disabled: boolean
  /** The field, as "Article, Themes": the button's name says what it previews. */
  label: string
  /** The open Preview's id. */
  controls: string
  onToggle: () => void
}) {
  const helpId = useId()
  const cell: CSSProperties = {gridArea: '1 / 1'}
  return (
    <Box style={{display: 'grid'}}>
      <Box padding={2} aria-hidden style={{...cell, visibility: 'hidden'}}>
        <Text size={1} weight="medium">
          Preview
        </Text>
      </Box>
      <Tooltip
        content={
          <Box padding={2} style={{maxWidth: 320}}>
            <Text size={1}>{PREVIEW_HELP}</Text>
          </Box>
        }
        disabled={open}
        placement="top"
        portal
      >
        <Button
          id={id}
          mode={open ? 'bleed' : 'ghost'}
          fontSize={1}
          padding={2}
          text={open ? undefined : 'Preview'}
          icon={open ? CloseIcon : undefined}
          disabled={disabled}
          onClick={onToggle}
          aria-label={open ? `Close preview of ${label}` : `Preview ${label}`}
          aria-describedby={open ? undefined : helpId}
          aria-expanded={open}
          aria-controls={open ? controls : undefined}
          style={{...cell, justifySelf: 'end', alignSelf: 'start'}}
        />
      </Tooltip>
      <span id={helpId} hidden>
        {PREVIEW_HELP}
      </span>
    </Box>
  )
}

/**
 * #### Use Open Document
 * The document open in the pane to the right, by published id, and how to open
 * one there, as the concept usage view does (#297, #299).
 */
export function useOpenDocument(): {
  active: string | undefined
  open: (document: string, type: string) => void
} {
  const {routerPanesState, groupIndex, handleEditReference} = usePaneRouter()
  const open = useCallback(
    (document: string, type: string) => {
      const {parentRefPath} = routerPanesState[groupIndex + 1]?.[0]?.params ?? {}
      handleEditReference({
        id: document,
        type,
        parentRefPath: parentRefPath ? stringToPath(parentRefPath) : [``],
        template: {id: document},
      })
    },
    [routerPanesState, groupIndex, handleEditReference],
  )
  return {active: activeConceptId(routerPanesState, groupIndex), open}
}

/**
 * #### Use Row Fill
 * Studio's selected fill for the row of the document open to the right, and
 * its paired foreground for the row's own text and icon, which `Text` draws
 * from these variables (#297).
 */
export function useRowFill(active: boolean): CSSProperties {
  const selected = useSelectedStyle(active)
  const fg = selected.label.color
  return {
    ...selected.button,
    ...(fg ? {'--card-fg-color': fg, '--card-muted-fg-color': fg, '--card-icon-color': fg} : {}),
  } as CSSProperties
}

/** How Studio marks each of its panes. */
const PANE = '[data-ui="Pane"]'

/**
 * #### Use Escape To Close
 * Escape closes the open Preview (Andy's review, D84) while the keyboard's
 * focus is in the panel's own pane, or nowhere. Never while it's in another
 * pane, or in a dialog or menu, which Studio draws outside every pane and which
 * close on Escape themselves. An Escape something has already handled, such as
 * a row's concepts, is left alone. Closing removes whatever had focus inside
 * the Preview, so the focus goes back to its button. Outside Studio's panes,
 * as in tests, anywhere counts as the panel's own.
 *
 * @param toggleId - the Preview button's id
 * @param previewId - the open Preview's id
 */
export function useEscapeToClose(
  open: boolean,
  toggleId: string,
  previewId: string,
  onClose: () => void,
) {
  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      const toggle = document.getElementById(toggleId)
      if (!toggle) return
      const pane = toggle.closest(PANE) ?? document.body
      const focused = document.activeElement
      if (focused && focused !== document.body && !pane.contains(focused)) return
      const inside = Boolean(focused && document.getElementById(previewId)?.contains(focused))
      event.preventDefault()
      onClose()
      if (inside) toggle.focus()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, toggleId, previewId, onClose])
}

/**
 * #### Staging Preview
 * A field's documents as staging would change them (#297, D82, Andy,
 * 2026-12-19): opened inline under the field's bar, one at a time.
 *
 * - **The documents that change, then those left with no tags** that staging
 *   won't change, under a label of their own (Andy's review, D83), each newest
 *   created first (`core/autoTag/preview`), in one scrolling field five rows
 *   tall.
 * - **Each row is its document:** its title with its type's icon, from
 *   Studio's preview store (`ConceptUseRow`, as the concept usage view draws
 *   it), opening the document in the pane to the right; the open one is
 *   highlighted, and marked current. The selected fill stays on the title, so
 *   Tag's blues keep the panel's surface behind them. Rows are drawn as they come
 *   near (`useRowsInView`, D128): a collection can have thousands.
 * - **Beside it, the document's bar,** on one scale for the Preview's rows,
 *   with every tick; each segment's tooltip names its concepts.
 * - **For screen readers,** each row's button is described by what changes,
 *   every part with its count and its concepts by name. **For keyboard users,**
 *   the same concepts show by name while a row has the keyboard's focus.
 */
export function StagingPreview({
  id,
  summary,
  label,
  names,
}: {
  id: string
  summary: FieldSummary
  /** The field, as "Article, Themes". */
  label: string
  /** The scheme's concepts by published id (`AutoTagStatus.conceptNames`). */
  names: ReadonlyMap<string, string>
}) {
  const {changed, untagged} = useMemo(() => previewRows(summary.rows), [summary.rows])
  const scale = useMemo(
    () => previewScale([...changed, ...untagged], summary.cap),
    [changed, untagged, summary.cap],
  )
  // In one count, as they're one scrolling list: those that change, then those left with none.
  const region = useRef<HTMLDivElement>(null)
  const total = changed.length + untagged.length
  const {shown, endRef} = useRowsInView(total, region)
  const untaggedShown = Math.max(0, shown - changed.length)
  const untaggedLabel = useId()
  const schemaType = useSchema().get(summary.documentType) as SchemaType | undefined
  const {active, open} = useOpenDocument()
  const openDocument = useCallback(
    (document: string) => open(document, summary.documentType),
    [open, summary.documentType],
  )

  const rowsOf = (rows: readonly DocumentRow[], count: number) =>
    rows
      .slice(0, count)
      .map((row, i) => (
        <PreviewRow
          key={row.document}
          row={row}
          place={count < rows.length ? {position: i + 1, of: rows.length} : null}
          type={summary.documentType}
          schemaType={schemaType}
          scale={scale}
          cap={summary.cap}
          names={names}
          active={isActiveConcept(row.document, active)}
          onOpen={openDocument}
        />
      ))

  return (
    <Card
      ref={region}
      id={id}
      role="region"
      aria-label={`${label}: staging preview`}
      border
      radius={2}
      padding={1}
      style={{maxHeight: PREVIEW_HEIGHT, overflowY: 'auto'}}
      data-testid={`preview-${summary.documentType}-${summary.field}`}
    >
      {changed.length === 0 ? (
        // Nothing changes: the settings changed while it was open, or only untagged ones are left.
        <Box padding={3}>
          <Text size={1} muted>
            No documents change with these settings.
          </Text>
        </Box>
      ) : null}
      <Stack as="ul" gap={1} style={LIST_RESET} aria-label="Documents that change">
        {rowsOf(changed, shown)}
      </Stack>
      {untaggedShown > 0 ? (
        <>
          <Box paddingX={2} paddingTop={4} paddingBottom={2}>
            <Text id={untaggedLabel} size={1} weight="medium" muted>
              Documents left with no tags
            </Text>
          </Box>
          <Stack as="ul" gap={1} style={LIST_RESET} aria-labelledby={untaggedLabel}>
            {rowsOf(untagged, untaggedShown)}
          </Stack>
        </>
      ) : null}
      {endRef ? <div ref={endRef} style={{height: 1}} /> : null}
    </Card>
  )
}

/**
 * One document of the Preview: its title, opening it, and its bar beside it; in a
 * narrow pane under it (D106), starting where the title does, since beside it the title
 * had no room at all at 320px.
 */
function PreviewRow({
  row,
  place,
  type,
  schemaType,
  scale,
  cap,
  names,
  active,
  onOpen,
}: {
  row: DocumentRow
  /** Where it is in its whole list, for a screen reader, while not all of it is drawn. */
  place: {position: number; of: number} | null
  type: string
  schemaType: SchemaType | undefined
  scale: BarScale
  cap: number
  names: ReadonlyMap<string, string>
  active: boolean
  onOpen: (document: string) => void
}) {
  const descriptionId = useId()
  const narrow = useContext(NarrowPaneContext)
  const fill = useRowFill(active)
  const parts = rowParts(row, names)
  const conceptsOf = new Map(parts.map(({part, concepts}) => [part, concepts]))
  const description =
    parts.length === 0
      ? 'No tags.'
      : parts
          .map(
            ({part, concepts}) =>
              `${BAR_PARTS[part].label} ${concepts.length}: ${concepts.join(', ')}.`,
          )
          .join(' ')
  const focus = useKeyboardFocus()
  const document = {_id: row.document, _type: type}

  return (
    <Flex
      as="li"
      aria-posinset={place?.position}
      aria-setsize={place?.of}
      direction={narrow ? 'column' : 'row'}
      align={narrow ? 'stretch' : 'center'}
      gap={narrow ? 1 : 3}
      paddingBottom={narrow ? 2 : 0}
    >
      <Box flex={narrow ? undefined : 1} style={{minWidth: 0}}>
        {schemaType ? (
          <Popover
            content={focus.shown ? <RowConcepts parts={parts} /> : null}
            open={focus.shown}
            placement="top-start"
            fallbackPlacements={['bottom-start']}
            portal
            radius={2}
            shadow={2}
          >
            <Button
              mode="bleed"
              padding={2}
              width="fill"
              justify="flex-start"
              onClick={() => onOpen(row.document)}
              aria-current={active ? 'true' : undefined}
              aria-describedby={descriptionId}
              style={{minWidth: 0, ...fill}}
              {...focus.handlers}
            >
              <ConceptUseRow document={document} schemaType={schemaType} />
            </Button>
          </Popover>
        ) : (
          <Box padding={2}>
            <ConceptUseRow document={document} />
          </Box>
        )}
        <span id={descriptionId} hidden>
          {description}
        </span>
      </Box>
      <Box
        flex="none"
        // Under the title, past the row button's own 8px padding.
        style={narrow ? {paddingLeft: 8 + TITLE_INSET, paddingRight: 8} : undefined}
        data-testid="preview-bar"
      >
        <Stack
          gap={2}
          style={{width: scale.span * PREVIEW_TAG_WIDTH, maxWidth: '100%'}}
          aria-hidden
        >
          <BarPieces
            counts={rowCounts(row)}
            scale={scale}
            cap={cap}
            tooltip={(part) =>
              `${BAR_PARTS[part].label}: ${(conceptsOf.get(part) ?? []).join(', ')}`
            }
          />
          <BarTicks scale={scale} cap={cap} />
        </Stack>
      </Box>
    </Flex>
  )
}

/**
 * Whether a row has the keyboard's focus (Andy's review, D83): shown on a
 * focus that no pointer press began, so hovering or clicking a row never opens
 * its concepts, and hidden again on blur or Escape. An Escape that hides them
 * is marked handled, so it doesn't close the Preview as well (D84).
 */
function useKeyboardFocus() {
  const [shown, setShown] = useState(false)
  const pressed = useRef(false)
  return {
    shown,
    handlers: {
      onPointerDown: () => {
        pressed.current = true
      },
      onFocus: () => {
        setShown(!pressed.current)
        pressed.current = false
      },
      onBlur: () => setShown(false),
      onKeyDown: (event: {key: string; preventDefault: () => void}) => {
        if (event.key !== 'Escape' || !shown) return
        event.preventDefault()
        setShown(false)
      },
    },
  }
}

/**
 * A focused row's concepts, a line a part, as its segments' tooltips name
 * them. Hidden from screen readers, which hear the row's description.
 */
function RowConcepts({parts}: {parts: readonly RowPart[]}) {
  return (
    <Stack gap={2} padding={2} style={{maxWidth: 320}} aria-hidden data-testid="row-concepts">
      {parts.length === 0 ? <Text size={1}>No tags.</Text> : null}
      {parts.map(({part, concepts}) => (
        <Text key={part} size={1}>
          {`${BAR_PARTS[part].label}: ${concepts.join(', ')}`}
        </Text>
      ))}
    </Stack>
  )
}
