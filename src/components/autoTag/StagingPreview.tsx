import {CloseIcon} from '@sanity/icons/Close'
import {Box, Button, Card, Flex, Stack, Text} from '@sanity/ui'
import {useCallback, useId, useMemo, type CSSProperties} from 'react'
import {stringToPath, useSchema} from 'sanity'
import {usePaneRouter} from 'sanity/structure'

import {activeConceptId, isActiveConcept} from '../../core/activeConcept'
import type {DocumentRow, FieldSummary} from '../../core/autoTag/overview'
import {previewRows, previewScale, rowCounts, rowParts} from '../../core/autoTag/preview'
import type {BarScale} from '../../core/autoTag/tagRows'
import type {SchemaType} from '../../types'
import {ConceptUseRow} from '../../views/ConceptUseRow'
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
 * #### Preview Toggle
 * The Staging Preview's button beside a field's bar (#297, D82): "Preview",
 * smaller than the panel's other buttons, as Figma draws it (13px text, a
 * bordered ghost button); open, a close icon in its place. One button for
 * both, so focus stays on it, and one width for both, the label's, so the bar
 * beside it doesn't move as it toggles. Off when no document changes.
 */
export function PreviewToggle({
  open,
  disabled,
  label,
  controls,
  onToggle,
}: {
  open: boolean
  disabled: boolean
  /** The field, as "Article, Themes": the button's name says what it previews. */
  label: string
  /** The open Preview's id. */
  controls: string
  onToggle: () => void
}) {
  // Both faces in one grid cell: the hidden one keeps the button's width.
  const face = (shown: boolean): CSSProperties => ({
    gridArea: '1 / 1',
    justifySelf: 'center',
    alignSelf: 'center',
    visibility: shown ? 'visible' : 'hidden',
  })
  return (
    <Button
      mode={open ? 'bleed' : 'ghost'}
      padding={2}
      disabled={disabled}
      onClick={onToggle}
      aria-label={open ? `Close preview of ${label}` : `Preview ${label}`}
      aria-expanded={open}
      aria-controls={open ? controls : undefined}
    >
      <Box style={{display: 'grid'}}>
        <Text size={1} weight="medium" style={face(!open)}>
          Preview
        </Text>
        <Text size={1} style={face(open)}>
          <CloseIcon />
        </Text>
      </Box>
    </Button>
  )
}

/**
 * #### Staging Preview
 * A field's documents as staging would change them (#297, D82, Andy,
 * 2026-12-19): opened inline under the field's bar, one at a time.
 *
 * - **Only the documents that change,** newest created first
 *   (`core/autoTag/preview`), in a scrolling field five rows tall.
 * - **Each row is its document:** its title with its type's icon, from
 *   Studio's preview store (`ConceptUseRow`, as the concept usage view draws
 *   it), opening the document in the pane to the right; the open one is
 *   highlighted, and marked current. The selected fill stays on the title, so
 *   3. Tag's blues keep the panel's surface behind them.
 * - **Beside it, the document's bar,** on one scale for the Preview's rows,
 *   with every tick; each segment's tooltip names its concepts.
 * - **For screen readers,** each row's button is described by what changes,
 *   every part with its count and its concepts by name.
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
  const rows = useMemo(() => previewRows(summary.rows), [summary.rows])
  const scale = useMemo(() => previewScale(rows, summary.cap), [rows, summary.cap])
  const schemaType = useSchema().get(summary.documentType) as SchemaType | undefined
  const {routerPanesState, groupIndex, handleEditReference} = usePaneRouter()
  const active = activeConceptId(routerPanesState, groupIndex)

  // Opens a document in the pane to the right, as the concept usage view does.
  const openDocument = useCallback(
    (document: string) => {
      const {parentRefPath} = routerPanesState[groupIndex + 1]?.[0]?.params ?? {}
      handleEditReference({
        id: document,
        type: summary.documentType,
        parentRefPath: parentRefPath ? stringToPath(parentRefPath) : [``],
        template: {id: document},
      })
    },
    [routerPanesState, groupIndex, handleEditReference, summary.documentType],
  )

  return (
    <Card
      id={id}
      role="region"
      aria-label={`${label}: documents that change`}
      border
      radius={2}
      padding={1}
      style={{maxHeight: PREVIEW_HEIGHT, overflowY: 'auto'}}
      data-testid={`preview-${summary.documentType}-${summary.field}`}
    >
      {rows.length === 0 ? (
        // Settings changed while it was open, leaving nothing to change.
        <Box padding={3}>
          <Text size={1} muted>
            No documents change with these settings.
          </Text>
        </Box>
      ) : null}
      <Stack as="ul" gap={1} style={LIST_RESET}>
        {rows.map((row) => (
          <PreviewRow
            key={row.document}
            row={row}
            type={summary.documentType}
            schemaType={schemaType}
            scale={scale}
            cap={summary.cap}
            names={names}
            active={isActiveConcept(row.document, active)}
            onOpen={openDocument}
          />
        ))}
      </Stack>
    </Card>
  )
}

/** One document of the Preview: its title, opening it, and its bar. */
function PreviewRow({
  row,
  type,
  schemaType,
  scale,
  cap,
  names,
  active,
  onOpen,
}: {
  row: DocumentRow
  type: string
  schemaType: SchemaType | undefined
  scale: BarScale
  cap: number
  names: ReadonlyMap<string, string>
  active: boolean
  onOpen: (document: string) => void
}) {
  const descriptionId = useId()
  const selected = useSelectedStyle(active)
  const parts = rowParts(row, names)
  const conceptsOf = new Map(parts.map(({part, concepts}) => [part, concepts]))
  const description = parts
    .map(
      ({part, concepts}) => `${BAR_PARTS[part].label} ${concepts.length}: ${concepts.join(', ')}.`,
    )
    .join(' ')
  // The selected fill, and its paired foreground for the row's own text and icon, which
  // `Text` draws from these variables.
  const fg = selected.label.color
  const fill = {
    ...selected.button,
    ...(fg ? {'--card-fg-color': fg, '--card-muted-fg-color': fg, '--card-icon-color': fg} : {}),
  } as CSSProperties
  const document = {_id: row.document, _type: type}

  return (
    <Flex as="li" align="center" gap={3}>
      <Box flex={1} style={{minWidth: 0}}>
        {schemaType ? (
          <Button
            mode="bleed"
            padding={2}
            width="fill"
            justify="flex-start"
            onClick={() => onOpen(row.document)}
            aria-current={active ? 'true' : undefined}
            aria-describedby={descriptionId}
            style={{minWidth: 0, ...fill}}
          >
            <ConceptUseRow document={document} schemaType={schemaType} />
          </Button>
        ) : (
          <Box padding={2}>
            <ConceptUseRow document={document} />
          </Box>
        )}
        <span id={descriptionId} hidden>
          {description}
        </span>
      </Box>
      <Stack flex="none" gap={2} style={{width: scale.span * PREVIEW_TAG_WIDTH}} aria-hidden>
        <BarPieces
          counts={rowCounts(row)}
          scale={scale}
          cap={cap}
          tooltip={(part) => `${BAR_PARTS[part].label}: ${(conceptsOf.get(part) ?? []).join(', ')}`}
        />
        <BarTicks scale={scale} cap={cap} />
      </Stack>
    </Flex>
  )
}
