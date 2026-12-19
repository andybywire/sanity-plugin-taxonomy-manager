import {Box, Card, Checkbox, Flex, Heading, Stack, Text} from '@sanity/ui'

import {isTaggable} from '../../core/autoTag/fields'
import {changesOfType, fieldLimit, type TypeGroup} from '../../core/autoTag/panelSelection'
import {DEFAULT_SELECTION_SETTINGS} from '../../core/autoTag/settings'
import type {FieldStatus} from '../../core/autoTag/status'
import type {useAutoTagPanel} from '../../hooks/useAutoTagPanel'

import {AutoTagMessage, MessageList} from './AutoTagMessage'

type Panel = ReturnType<typeof useAutoTagPanel>

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** "Field: Themes · up to 6 tags", as Figma labels a field. */
function fieldLabel(field: FieldStatus): string {
  // D46's default max until the panel's Matching Behavior passes its setting (#268).
  const limit = fieldLimit(field, DEFAULT_SELECTION_SETTINGS.max)
  if (!limit) return `Field: ${field.fieldTitle}`
  const tags =
    limit.tags === 1 && !limit.isDefault ? '1 tag' : `up to ${plural(limit.tags, 'tag', 'tags')}`
  return `Field: ${field.fieldTitle} · ${tags}${limit.isDefault ? ' (default)' : ''}`
}

const OFF = 'AutoTag is off for this field. Turn it on with autoTag in the field’s filter.'

/**
 * #### Select Documents
 * Step 1 of the scheme panel (D30, D38), to the Figma pane "AutoTag — Subjects
 * First Run": a row for each document type bound to the scheme, with its
 * fields, each field's limit, and the type's document count, and a checkbox
 * for what a run will tag.
 *
 * - **A type's checkbox** selects every field it can tag, or clears them, and
 *   shows mixed when only some are selected. A type with more than one field
 *   lists each beneath it, indented, with a checkbox of its own.
 * - **A field with AutoTag off** can't be selected, and says why. So can't one
 *   that's always read-only.
 * - **Messages sit below what they're about:** the changes since the last
 *   matching run, and a type the projection leaves out, under the type; AutoTag
 *   being off, under the field. The safeguard, when nothing can be tagged,
 *   sits above the rows.
 *
 * A run covers every field AutoTag can tag; the checked fields decide only
 * what's staged (#253, D41). "Reset to the most recent run" went with that,
 * since a run's fields no longer vary.
 */
export function SelectDocuments({panel}: {panel: Panel}) {
  const {status, groups} = panel
  const nothingToTag = Boolean(status) && !status?.fields.some(isTaggable)

  return (
    <Card border radius={2} paddingTop={4} paddingX={4} paddingBottom={5}>
      <Stack gap={5}>
        <Stack gap={4} paddingY={2}>
          <Heading as="h2" size={1}>
            1. Select Documents
          </Heading>
          <Text size={1} muted>
            AutoTag will match concepts in this scheme to the document fields checked below.
            AutoTag’s first run will also calibrate its matching algorithm based on your document
            embeddings and concept examples, titles, descriptions, and scope notes.
          </Text>
        </Stack>
        {nothingToTag ? (
          <AutoTagMessage kind="caution">
            No field bound to this scheme has AutoTag on, so there’s nothing to tag. Add autoTag to
            a field’s filter.
          </AutoTagMessage>
        ) : null}
        {status ? (
          <Stack gap={5}>
            {groups.map((group) => (
              <TypeChoice key={group.documentType} group={group} panel={panel} />
            ))}
          </Stack>
        ) : null}
      </Stack>
    </Card>
  )
}

/** One document type's row, and its fields when it has more than one. */
function TypeChoice({group, panel}: {group: TypeGroup; panel: Panel}) {
  const {status, changes, typeState, toggleType} = panel
  if (!status) return null
  const fields = group.fields
    .map((f) => status.fields.find((s) => s.documentType === f.documentType && s.field === f.field))
    .filter((f): f is FieldStatus => f !== undefined)
  const [first] = fields
  const single = fields.length === 1
  const state = typeState(group.documentType)
  const taggable = fields.some(isTaggable)
  // With no projection every document is embedded whole; with one, a type it leaves out isn't
  // embedded at all (#290).
  const wholeDocuments = panel.status?.readiness.warnings.includes('no-projection') ?? false
  const documents = first?.documents
  const typeChanges = changes && status.lastRun ? changesOfType(changes, group.documentType) : null
  const changeLines = typeChanges
    ? [
        ...(typeChanges.edited > 0
          ? [
              `${plural(typeChanges.edited, `${group.documentTitle} document`, `${group.documentTitle} documents`)} ${typeChanges.edited === 1 ? 'has' : 'have'} been edited`,
            ]
          : []),
        ...(typeChanges.added > 0
          ? [
              `${plural(typeChanges.added, `${group.documentTitle} document`, `${group.documentTitle} documents`)} ${typeChanges.added === 1 ? 'has' : 'have'} been added`,
            ]
          : []),
      ]
    : []

  return (
    <Stack gap={4}>
      <Flex gap={3} align="flex-start">
        <Checkbox
          checked={state === 'all'}
          indeterminate={state === 'some'}
          disabled={!taggable}
          onChange={() => toggleType(group.documentType)}
          aria-label={group.documentTitle}
        />
        <Stack flex={1} gap={4} paddingY={1}>
          <Flex align="center" justify="space-between" gap={2}>
            <Flex align="center" gap={2}>
              <Text size={1} weight="semibold">
                {group.documentTitle}
              </Text>
              {single && first ? (
                <Text size={1} muted>
                  {fieldLabel(first)}
                </Text>
              ) : null}
            </Flex>
            {typeof documents === 'number' ? (
              <Text size={1} muted>
                {plural(documents, 'document', 'documents')}
              </Text>
            ) : null}
          </Flex>
          {changeLines.length > 0 ? (
            <AutoTagMessage kind="info" title="Changes since last matching run">
              <MessageList items={changeLines} />
            </AutoTagMessage>
          ) : null}
          {first?.coverage === 'unprojected' && taggable ? (
            wholeDocuments ? (
              <AutoTagMessage kind="caution" title="Document embedded whole">
                {`With no embeddings projection, “${group.documentTitle}” is embedded whole. Expect weaker matches.`}
              </AutoTagMessage>
            ) : (
              <AutoTagMessage kind="caution" title="Not embedded">
                {`“${group.documentTitle}” isn’t in the embeddings projection, so its documents aren’t embedded and can’t be matched. Add it to the projection.`}
              </AutoTagMessage>
            )
          ) : null}
          {single && first && !first.autoTag ? (
            <AutoTagMessage kind="off" title="AutoTag disabled">
              {OFF}
            </AutoTagMessage>
          ) : null}
        </Stack>
      </Flex>
      {single ? null : (
        <Box paddingLeft={5}>
          <Stack gap={3}>
            {fields.map((field) => (
              <FieldChoice key={field.field} field={field} panel={panel} />
            ))}
          </Stack>
        </Box>
      )}
    </Stack>
  )
}

/** One field of a type with several, indented beneath it. */
function FieldChoice({field, panel}: {field: FieldStatus; panel: Panel}) {
  const {status, isSelected, toggleField} = panel
  if (!status) return null
  return (
    <Flex gap={3} align="flex-start">
      <Checkbox
        checked={isSelected(field)}
        disabled={!isTaggable(field)}
        onChange={() => toggleField(field)}
        aria-label={`${field.documentTitle}: ${field.fieldTitle}`}
      />
      <Stack flex={1} gap={3} paddingY={1}>
        <Text size={1} muted>
          {fieldLabel(field)}
        </Text>
        {field.autoTag ? null : (
          <AutoTagMessage kind="off" title="AutoTag disabled">
            {OFF}
          </AutoTagMessage>
        )}
      </Stack>
    </Flex>
  )
}
