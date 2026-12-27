import {ErrorFilledIcon} from '@sanity/icons/ErrorFilled'
import {InfoOutlineIcon} from '@sanity/icons/InfoOutline'
import {WarningOutlineIcon} from '@sanity/icons/WarningOutline'
import {Box, Checkbox, Flex, Heading, Stack, Text} from '@sanity/ui'
import {useCallback, useContext, useEffect, useId, useState, type ReactElement} from 'react'

import {NarrowPaneContext} from '../../context'
import {AUTO_TAG_DOCS} from '../../core/autoTag/docs'
import type {FieldSummary} from '../../core/autoTag/overview'
import {PARTS} from '../../core/autoTag/overview'
import {changesOfType, type TypeGroup} from '../../core/autoTag/panelSelection'
import type {FieldStatus} from '../../core/autoTag/status'
import {
  fieldLabel,
  fieldNotes,
  barScale,
  rowStatus,
  typeNotes,
  type RowLevel,
  type RowNote,
  type BarScale,
  type RowStatus,
} from '../../core/autoTag/tagRows'
import type {useAutoTagPanel} from '../../hooks/useAutoTagPanel'

import {AutoTagMessage} from './AutoTagMessage'
import {CollapsiblePanel} from './CollapsiblePanel'
import {OutLink} from './OutLink'
import {BAR_PARTS, FieldBar, useKeptGray} from './FieldBar'
import {DetailsIcon} from './DetailsPopover'
import {InfoLabel} from './InfoLabel'
import {StateCard} from './RunControls'
import {StageControls} from './StageControls'
import {PreviewToggle, StagingPreview, useEscapeToClose} from './StagingPreview'

type Panel = ReturnType<typeof useAutoTagPanel>

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/**
 * Each level's icon, color and the word its button's name ends with. Can't be
 * tagged is Figma's filled icon in the text color; a warning the caution
 * badge's icon color, as Match's tiles; info muted.
 */
const LEVELS: Record<RowLevel, {icon: ReactElement; color: string | undefined; word: string}> = {
  blocked: {icon: <ErrorFilledIcon />, color: 'var(--card-fg-color)', word: 'can’t be tagged'},
  warning: {
    icon: <WarningOutlineIcon />,
    color: 'var(--card-badge-caution-icon-color)',
    word: 'warning',
  },
  info: {icon: <InfoOutlineIcon />, color: undefined, word: 'note'},
}

/**
 * #### Tag Section
 * Tag (#295, D77), from Andy's Figma ("Auto Tag — New Use, Happy Path 3"):
 * a row for each document type bound to the scheme, with its checkbox, its
 * field and the most tags it takes, its document count and a status icon, and
 * under each chosen field its bar. It replaces "1. Select Documents".
 *
 * - **A type's checkbox** selects every field it can tag, or clears them, and
 *   shows mixed when only some are. A type with more than one field says how
 *   many, and lists each beneath it, indented, with a checkbox of its own.
 * - **A field AutoTag can't write** can't be chosen: AutoTag off for it, or
 *   always read-only.
 * - **What's chosen decides only what's staged:** a run covers every field it
 *   can tag, and Tune's overview never narrows to the checked ones (D41,
 *   D47). The bars come from the same overview.
 * - **What a row has to say** (`core/autoTag/tagRows`): a warning, or why it
 *   can't be tagged, is an icon that opens every reason on a click, the most
 *   serious first. A note with nothing to act on is the document count's own
 *   tooltip, underlined with dots (#308, D97, Andy). A row with nothing to say
 *   has neither: its summary is in plain text beneath the bar (D78).
 *
 * - **A Preview button beside each chosen field's bar** opens its Staging
 *   Preview under it (#297, D82): one at a time, closed when its field is
 *   unchecked, or by Escape from the panel's own pane (D84).
 *
 * - **Before the scheme's first run,** a card says what will be here (#308,
 *   D97).
 *
 * - **Filter and sort, and the button that stages its batch,** beneath the
 *   rows (#298, D85): what they choose decides only what's staged.
 */
export function TagSection({panel}: {panel: Panel}) {
  const {status, groups, tune, isSelected, nothingToTag} = panel
  const summaries = tune?.overview.fields ?? []
  const shown = summaries.filter((summary) =>
    status?.fields.some(
      (f) => f.documentType === summary.documentType && f.field === summary.field && isSelected(f),
    ),
  )
  // One scale for every bar: ten tags to a full row (Andy's review, D79).
  const scale = barScale(shown)
  // One Preview at a time (D82), and none for a field no longer chosen.
  const [openPreview, setOpenPreview] = useState<string | null>(null)
  const openId = shown.some((s) => previewKey(s) === openPreview) ? openPreview : null
  useEffect(() => {
    if (openPreview !== null && openId === null) setOpenPreview(null)
  }, [openPreview, openId])
  const toggle = useCallback(
    (key: string) => setOpenPreview((current) => (current === key ? null : key)),
    [],
  )
  const close = useCallback(() => setOpenPreview(null), [])
  const previews: Previews = {
    openId,
    toggle,
    close,
    names: status?.conceptNames ?? NO_NAMES,
  }

  return (
    <CollapsiblePanel
      title="Tag"
      open={panel.panels.open.tag}
      onToggle={() => panel.panels.toggle('tag')}
      data-testid="tag"
    >
      <Stack gap={panel.firstRun ? 4 : 5}>
        <Text size={1} muted>
          Select document types to tag and stage as drafts.
        </Text>
        {panel.firstRun ? (
          <StateCard title="Tagging controls will appear here after the first matching run">
            <Text size={1} muted>
              The first matching run will calibrate AutoTag’s algorithm based on your document
              embeddings and recommend tags for selected documents. You’ll be able to select
              document types, create tagged drafts, and publish tagged documents here.
            </Text>
            <OutLink href={AUTO_TAG_DOCS.tag} text="AutoTag documentation" />
          </StateCard>
        ) : null}
        {nothingToTag && !panel.firstRun ? (
          <AutoTagMessage kind="caution">
            No field bound to this scheme has AutoTag on, so there’s nothing to tag. Add autoTag to
            a field’s filter.
          </AutoTagMessage>
        ) : null}
        {status && !panel.firstRun ? (
          <Stack gap={4}>
            <Heading as="h3" size={0}>
              Document types
            </Heading>
            <Legend />
            <Stack gap={5} paddingTop={1}>
              {groups.map((group) => (
                <TypeRow
                  key={group.documentType}
                  group={group}
                  panel={panel}
                  summaries={summaries}
                  scale={scale}
                  previews={previews}
                />
              ))}
            </Stack>
          </Stack>
        ) : null}
        {status && tune && !nothingToTag && !panel.firstRun ? (
          <StageControls panel={panel} />
        ) : null}
      </Stack>
    </CollapsiblePanel>
  )
}

/** Figma's "Tag Key:", once for every bar. Hidden from screen readers: each bar's table names its parts. */
function Legend() {
  const gray = useKeptGray()
  return (
    <Flex gap={3} wrap="wrap" align="center" aria-hidden>
      <Text size={0} weight="medium">
        Tag Key:
      </Text>
      {PARTS.map((part) => (
        <Flex key={part} align="center" gap={2}>
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: 2,
              background: BAR_PARTS[part].color ?? gray,
            }}
          />
          <Text size={0} muted>
            {BAR_PARTS[part].label}
          </Text>
        </Flex>
      ))}
    </Flex>
  )
}

/** A row's status icon: a button that opens the row's notes on a click. */
function StatusIcon({label, status}: {label: string; status: RowStatus}) {
  const {icon, color, word} = LEVELS[status.level]
  return (
    <DetailsIcon
      icon={icon}
      color={color}
      name={`${label}: ${word}`}
      label={label}
      link={{href: AUTO_TAG_DOCS.weak, text: 'AutoTag docs'}}
      messages={status.notes.map((note) => ({
        icon: LEVELS[note.level].icon,
        color: LEVELS[note.level].color,
        title: note.title ?? label,
        text: note.text,
      }))}
    />
  )
}

const summaryOf = (summaries: readonly FieldSummary[], field: FieldStatus) =>
  summaries.find((s) => s.documentType === field.documentType && s.field === field.field) ?? null

/** A field's key for its Preview. */
const previewKey = (summary: Pick<FieldSummary, 'documentType' | 'field'>) =>
  `${summary.documentType}\u0000${summary.field}`

const NO_NAMES: ReadonlyMap<string, string> = new Map()

/** Which field's Preview is open, how to open or close one, and the concepts' names. */
type Previews = {
  openId: string | null
  toggle: (key: string) => void
  close: () => void
  names: ReadonlyMap<string, string>
}

/** A chosen field's bar, with its Preview button and, open, its Preview (D82). */
function ChosenFieldBar({
  summary,
  documentTitle,
  fieldTitle,
  scale,
  previews,
}: {
  summary: FieldSummary
  documentTitle: string
  fieldTitle: string
  scale: BarScale
  previews: Previews
}) {
  const id = useId()
  const toggleId = useId()
  const key = previewKey(summary)
  const open = previews.openId === key
  const label = `${documentTitle}, ${fieldTitle}`
  useEscapeToClose(open, toggleId, id, previews.close)
  return (
    <FieldBar
      summary={summary}
      documentTitle={documentTitle}
      fieldTitle={fieldTitle}
      scale={scale}
      action={
        <PreviewToggle
          id={toggleId}
          open={open}
          // Off with nothing to list, no document changing or left with no tags; never while
          // open, so it can always close.
          disabled={!open && summary.changed + summary.empty === 0}
          label={label}
          controls={id}
          onToggle={() => previews.toggle(key)}
        />
      }
      preview={
        open ? (
          <StagingPreview id={id} summary={summary} label={label} names={previews.names} />
        ) : null
      }
    />
  )
}

/**
 * One document type's row, and its fields' rows when it has more than one. In a
 * narrow pane (D106) its document count goes under its title, and its fields'
 * rows are indented less, for their bars' sake.
 */
function TypeRow({
  group,
  panel,
  summaries,
  scale,
  previews,
}: {
  group: TypeGroup
  panel: Panel
  summaries: readonly FieldSummary[]
  scale: BarScale
  previews: Previews
}) {
  const {status, changes, typeState, toggleType, isSelected, settings, run, canStage} = panel
  const narrow = useContext(NarrowPaneContext)
  if (!status) return null
  const fields = group.fields
    .map((f) => status.fields.find((s) => s.documentType === f.documentType && s.field === f.field))
    .filter((f): f is FieldStatus => f !== undefined)
  const [first] = fields
  if (!first) return null
  const single = fields.length === 1
  const state = typeState(group.documentType)
  // Can be chosen: not a type that publishes on edit where staging goes to drafts (D85).
  const taggable = fields.some(canStage)
  const documents = first.documents
  const count = typeof documents === 'number' ? plural(documents, 'document', 'documents') : null

  const typeLevel: RowNote[] = [
    ...typeNotes({
      documentTitle: group.documentTitle,
      coverage: first.coverage,
      wholeDocuments: status.readiness.warnings.includes('no-projection'),
      liveEdit: Boolean(first.liveEdit),
      staging: run.staging,
      changes: changes && status.lastRun ? changesOfType(changes, group.documentType) : null,
    }),
    ...(single ? fieldNotes(first) : []),
    ...(!single && !taggable
      ? [
          {
            level: 'blocked' as const,
            title: null,
            text: `None of ${group.documentTitle}’s fields can be tagged.`,
          },
        ]
      : []),
  ]
  const summary = single ? summaryOf(summaries, first) : null
  const rowState = rowStatus(typeLevel)
  // Nothing to act on: the count's own tooltip. With no count to carry it, an icon.
  const tip = count && rowState?.level === 'info' ? rowState.notes : null

  return (
    <Stack gap={4}>
      <Flex gap={3} align="flex-start">
        <Checkbox
          checked={state === 'all'}
          indeterminate={state === 'some'}
          // Off while AutoTag's drafts wait or its release is staged (D76, D88, D90).
          disabled={!taggable || panel.stagingWaits}
          onChange={() => toggleType(group.documentType)}
          aria-label={group.documentTitle}
        />
        <Stack flex={1} gap={4} paddingY={1}>
          <Flex
            direction={narrow ? 'column' : 'row'}
            align={narrow ? 'flex-start' : 'center'}
            justify="space-between"
            gap={2}
            data-testid={`type-head-${group.documentType}`}
          >
            <Flex align="center" gap={2} wrap="wrap">
              <Text size={1} weight="semibold">
                {group.documentTitle}
              </Text>
              <Text size={1} muted>
                {single ? fieldLabel(first, settings.max) : `${fields.length} Fields`}
              </Text>
            </Flex>
            <Flex align="center" flex="none" gap={2}>
              {count ? (
                <Text size={1} muted style={{whiteSpace: 'nowrap'}}>
                  {tip ? <InfoLabel help={tip}>{count}</InfoLabel> : count}
                </Text>
              ) : null}
              {rowState && !tip ? (
                <StatusIcon label={group.documentTitle} status={rowState} />
              ) : null}
            </Flex>
          </Flex>
          {single && summary && isSelected(first) ? (
            <ChosenFieldBar
              summary={summary}
              documentTitle={group.documentTitle}
              fieldTitle={first.fieldTitle}
              scale={scale}
              previews={previews}
            />
          ) : null}
        </Stack>
      </Flex>
      {single ? null : (
        <Box paddingLeft={narrow ? 3 : 5}>
          <Stack gap={4}>
            {fields.map((field) => (
              <FieldRow
                key={field.field}
                field={field}
                panel={panel}
                summary={summaryOf(summaries, field)}
                scale={scale}
                previews={previews}
              />
            ))}
          </Stack>
        </Box>
      )}
    </Stack>
  )
}

/** One field of a type with several, indented beneath it: an icon only when it has something to say. */
function FieldRow({
  field,
  panel,
  summary,
  scale,
  previews,
}: {
  field: FieldStatus
  panel: Panel
  summary: FieldSummary | null
  scale: BarScale
  previews: Previews
}) {
  const {isSelected, toggleField, settings, canStage} = panel
  const rowState = rowStatus(fieldNotes(field))
  return (
    <Flex gap={3} align="flex-start">
      <Checkbox
        checked={isSelected(field)}
        disabled={!canStage(field) || panel.stagingWaits}
        onChange={() => toggleField(field)}
        aria-label={`${field.documentTitle}: ${field.fieldTitle}`}
      />
      <Stack flex={1} gap={4} paddingY={1}>
        <Flex align="center" gap={2}>
          <Text size={1} muted>
            {fieldLabel(field, settings.max)}
          </Text>
          {rowState ? (
            <StatusIcon label={`${field.documentTitle} ${field.fieldTitle}`} status={rowState} />
          ) : null}
        </Flex>
        {summary && isSelected(field) ? (
          <ChosenFieldBar
            summary={summary}
            documentTitle={field.documentTitle}
            fieldTitle={field.fieldTitle}
            scale={scale}
            previews={previews}
          />
        ) : null}
      </Stack>
    </Flex>
  )
}
