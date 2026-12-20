import {ChevronDownIcon} from '@sanity/icons/ChevronDown'
import {ChevronUpIcon} from '@sanity/icons/ChevronUp'
import {ResetIcon} from '@sanity/icons/Reset'
import {Box, Button, Card, Dialog, Flex, Heading, Stack, Text} from '@sanity/ui'
import {useId, useState, type CSSProperties} from 'react'
import {useSchema} from 'sanity'

import {isActiveConcept} from '../../core/activeConcept'
import {
  priorDraftsNote,
  taggedDraftsLine,
  type TaggedDrafts as Drafts,
} from '../../core/autoTag/rounds'
import type {useAutoTagPanel} from '../../hooks/useAutoTagPanel'
import type {SchemaType} from '../../types'
import {ConceptUseRow} from '../../views/ConceptUseRow'

import {useOpenDocument, useRowFill} from './StagingPreview'

type Panel = ReturnType<typeof useAutoTagPanel>

/** Rows shown before "Show all {n} items", as Studio's array inputs show them (D76). */
const COLLAPSED_ROWS = 4

const LIST_RESET: CSSProperties = {listStyle: 'none', margin: 0, padding: 0}

const documents = (n: number) => `${n} ${n === 1 ? 'document' : 'documents'}`

/** The confirmations' wording (#299, D88), as `notices-and-alerts.md` has it. */
export const DRAFTS_CONFIRM = {
  publish: (n: number) => ({
    title: `Publish ${documents(n)}?`,
    text: `This publishes the ${n} draft ${n === 1 ? 'document' : 'documents'} AutoTag created, with their new tags. Drafts someone has edited since are left to their editors.`,
    confirm: `Publish ${documents(n)}`,
  }),
  discard: {
    title: 'Discard draft documents?',
    text: 'This discards the drafts AutoTag created, and puts back any draft it changed, unless someone has edited it since. Published documents aren’t affected.',
    confirm: 'Discard draft documents',
  },
} as const

/**
 * #### Tagged Drafts
 * AutoTag's drafts waiting to be published or discarded (#299, D76, D88), from
 * Andy's Figma ("Auto Tag — New Use, Happy Path 4", `655:18523`): beneath the
 * heading, "{n} of {n} eligible documents" (Andy, D85); the drafts in the
 * order staged, in Studio's array-list style, four rows and then "Show all
 * {n} items"; each opening its draft in the pane to the right, the open one
 * highlighted. No status marks, and no `•••` menu.
 */
export function TaggedDrafts({panel, drafts}: {panel: Panel; drafts: Drafts}) {
  const [expanded, setExpanded] = useState(false)
  const headingId = useId()
  const schema = useSchema()
  const {active, open} = useOpenDocument()
  const types = panel.tune?.outcome.types
  const shown = expanded ? drafts.documents : drafts.documents.slice(0, COLLAPSED_ROWS)
  const more = drafts.documents.length > COLLAPSED_ROWS

  return (
    <Stack gap={4} data-testid="tagged-drafts">
      <Stack gap={3}>
        <Heading as="h3" size={0} id={headingId}>
          Tagged drafts
        </Heading>
        <Text size={1} muted>
          {taggedDraftsLine(drafts)}
        </Text>
      </Stack>
      <Stack gap={2}>
        <Card border radius={2} padding={1}>
          <Stack as="ul" gap={1} style={LIST_RESET} aria-labelledby={headingId}>
            {shown.map((document) => {
              const type = types?.get(document)
              const schemaType = type ? (schema.get(type) as SchemaType | undefined) : undefined
              return (
                <DraftRow
                  key={document}
                  document={document}
                  type={type ?? ''}
                  schemaType={schemaType}
                  active={isActiveConcept(document, active)}
                  onOpen={() => type && open(document, type)}
                />
              )
            })}
          </Stack>
        </Card>
        {more ? (
          <ItemsToggle
            expanded={expanded}
            count={drafts.documents.length}
            onToggle={() => setExpanded((value) => !value)}
          />
        ) : null}
      </Stack>
    </Stack>
  )
}

/** One draft: its type's icon and title, opening it to the right. */
function DraftRow({
  document,
  type,
  schemaType,
  active,
  onOpen,
}: {
  document: string
  type: string
  schemaType: SchemaType | undefined
  active: boolean
  onOpen: () => void
}) {
  const fill = useRowFill(active)
  const row = {_id: document, _type: type}
  return (
    <Box as="li">
      {schemaType ? (
        <Button
          mode="bleed"
          padding={2}
          width="fill"
          justify="flex-start"
          onClick={onOpen}
          aria-current={active ? 'true' : undefined}
          style={{minWidth: 0, ...fill}}
        >
          <ConceptUseRow document={row} schemaType={schemaType} />
        </Button>
      ) : (
        <Box padding={2}>
          <ConceptUseRow document={row} />
        </Box>
      )}
    </Box>
  )
}

/**
 * Studio's "Show all {n} items" between two rules (`ArrayItemsToggle`, not
 * exported, D76), rebuilt from `@sanity/ui`, with Studio's own wording.
 */
function ItemsToggle({
  expanded,
  count,
  onToggle,
}: {
  expanded: boolean
  count: number
  onToggle: () => void
}) {
  const rule: CSSProperties = {height: 1, background: 'var(--card-border-color)'}
  return (
    <Flex align="center" gap={3}>
      <Box flex={1} style={rule} />
      <Button
        mode="bleed"
        fontSize={1}
        padding={2}
        text={expanded ? 'Show fewer items' : `Show all ${count} items`}
        iconRight={expanded ? ChevronUpIcon : ChevronDownIcon}
        aria-expanded={expanded}
        onClick={onToggle}
      />
      <Box flex={1} style={rule} />
    </Flex>
  )
}

/**
 * #### Draft Actions
 * "Discard draft documents" and "Publish {n} documents" (#299, D55, D76), in
 * place of the stage button while drafts wait, each confirmed first. Publish
 * in the default tone, as Studio publishes; Discard a critical bleed button.
 * When Publish counts fewer than the list, a muted line beneath says why: a
 * draft that was there before AutoTag (Andy's review, D89).
 */
export function DraftActions({panel, drafts}: {panel: Panel; drafts: Drafts}) {
  const [asking, setAsking] = useState<'publish' | 'discard' | null>(null)
  const [settling, setSettling] = useState(false)
  const settle = async (mode: 'publish' | 'discard') => {
    setAsking(null)
    setSettling(true)
    try {
      await (mode === 'publish' ? panel.publishDrafts() : panel.discardDrafts())
    } finally {
      setSettling(false)
    }
  }
  const wording =
    asking === 'publish' ? DRAFTS_CONFIRM.publish(drafts.publishable) : DRAFTS_CONFIRM.discard

  const note = priorDraftsNote(drafts)

  return (
    <Stack gap={3}>
      <Flex align="center" justify="space-between" gap={4} wrap="wrap">
        <Button
          mode="bleed"
          tone="critical"
          fontSize={1}
          padding={2}
          icon={ResetIcon}
          text="Discard draft documents"
          disabled={settling}
          onClick={() => setAsking('discard')}
        />
        <Button
          fontSize={2}
          padding={3}
          text={`Publish ${documents(drafts.publishable)}`}
          disabled={settling || drafts.publishable === 0}
          onClick={() => setAsking('publish')}
        />
      </Flex>
      {note ? (
        <Text size={1} muted align="right">
          {note}
        </Text>
      ) : null}
      {asking ? (
        <Dialog
          id="autotag-drafts-confirm"
          header={wording.title}
          onClose={() => setAsking(null)}
          width={1}
          zOffset={900}
          footer={
            <Flex justify="flex-end" gap={2} padding={3}>
              <Button mode="ghost" text="Cancel" onClick={() => setAsking(null)} />
              <Button
                tone={asking === 'discard' ? 'critical' : 'default'}
                text={wording.confirm}
                onClick={() => void settle(asking)}
              />
            </Flex>
          }
        >
          <Box padding={4}>
            <Text size={1}>{wording.text}</Text>
          </Box>
        </Dialog>
      ) : null}
    </Stack>
  )
}
