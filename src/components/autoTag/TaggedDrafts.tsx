import {ChevronDownIcon} from '@sanity/icons/ChevronDown'
import {ChevronUpIcon} from '@sanity/icons/ChevronUp'
import {PublishIcon} from '@sanity/icons/Publish'
import {ResetIcon} from '@sanity/icons/Reset'
import {Badge, Box, Button, Card, Dialog, Flex, Heading, Stack, Text} from '@sanity/ui'
import {useContext, useId, useState, type CSSProperties} from 'react'
import {useSchema} from 'sanity'

import {NarrowPaneContext} from '../../context'
import {isActiveConcept} from '../../core/activeConcept'
import {countOf, formatCount} from '../../core/autoTag/count'
import {
  onlyEditsLeft,
  settlingNote,
  taggedDraftsLine,
  unpublishedEditsNote,
  type TaggedDrafts as Drafts,
} from '../../core/autoTag/rounds'
import type {useAutoTagPanel} from '../../hooks/useAutoTagPanel'
import {useRowsInView} from '../../hooks/useRowsInView'
import type {SchemaType} from '../../types'
import {ConceptUseRow, TITLE_INSET} from '../../views/ConceptUseRow'

import type {DraftsSettled, SettlingDrafts} from '../SchemeRunProvider'

import {AutoTagMessage} from './AutoTagMessage'
import {useOpenDocument, useRowFill} from './StagingPreview'
import {STUDIO_BUTTON} from './studioButton'

type Panel = ReturnType<typeof useAutoTagPanel>

/** Rows shown before "Show all {n} items", as Studio's array inputs show them (D76). */
const COLLAPSED_ROWS = 4

const LIST_RESET: CSSProperties = {listStyle: 'none', margin: 0, padding: 0}

/** On a line of its own too, where the two buttons don't fit on one (D106). */
const AT_THE_RIGHT: CSSProperties = {marginLeft: 'auto'}

const documents = (n: number) => countOf(n, 'document', 'documents')

/** Discard's confirmation (#299, D88; Andy's wording, D91), as `notices-and-alerts.md` has it. */
const DISCARD_CONFIRM = {
  title: 'Discard draft documents?',
  text: 'Changes AutoTag made to documents will be discarded. Published documents and unpublished edits made outside of AutoTag are not affected.',
  confirm: 'Discard draft documents',
}

/**
 * #### Tagged Drafts
 * AutoTag's drafts waiting to be published or discarded (#299, D76, D88), from
 * Andy's Figma ("Auto Tag — New Use, Happy Path 4", `655:18523`): beneath the
 * heading, "{n} of {n} eligible documents" (Andy, D85); the drafts in the
 * order staged, in Studio's array-list style, four rows and then "Show all
 * {n} items"; each opening its draft in the pane to the right, the open one
 * highlighted. A draft with unpublished edits outside AutoTag, there before it
 * or made since, carries a pill (Andy, D91). No `•••` menu.
 */
export function TaggedDrafts({panel, drafts}: {panel: Panel; drafts: Drafts}) {
  const [expanded, setExpanded] = useState(false)
  const headingId = useId()
  const schema = useSchema()
  const {active, open} = useOpenDocument()
  const types = panel.tune?.outcome.types
  // Opened, drawn as they come near: a batch can be 1,000 (D128).
  const inView = useRowsInView(expanded ? drafts.documents.length : COLLAPSED_ROWS)
  const shown = drafts.documents.slice(0, inView.shown)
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
            {shown.map((document, i) => {
              const type = types?.get(document)
              const schemaType = type ? (schema.get(type) as SchemaType | undefined) : undefined
              return (
                <DraftRow
                  key={document}
                  document={document}
                  position={i + 1}
                  of={drafts.documents.length}
                  type={type ?? ''}
                  schemaType={schemaType}
                  edited={drafts.edited.includes(document)}
                  active={isActiveConcept(document, active)}
                  onOpen={() => type && open(document, type)}
                />
              )
            })}
          </Stack>
          {inView.endRef ? <div ref={inView.endRef} style={{height: 1}} /> : null}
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

/**
 * One draft: its type's icon and title, opening it to the right, with its pill at
 * the end, or in a narrow pane under the title (D106).
 */
function DraftRow({
  document,
  position,
  of,
  type,
  schemaType,
  edited,
  active,
  onOpen,
}: {
  document: string
  /** Where it is among all of them, for a screen reader, since not all may be drawn. */
  position: number
  of: number
  type: string
  schemaType: SchemaType | undefined
  edited: boolean
  active: boolean
  onOpen: () => void
}) {
  const narrow = useContext(NarrowPaneContext)
  const fill = useRowFill(active)
  const row = {_id: document, _type: type}
  const content = (
    <Flex
      direction={narrow ? 'column' : 'row'}
      align={narrow ? 'stretch' : 'center'}
      gap={narrow ? 1 : 3}
      data-testid="draft-content"
    >
      <Box flex={narrow ? undefined : 1} style={{minWidth: 0}}>
        <ConceptUseRow document={row} schemaType={schemaType} />
      </Box>
      {edited ? (
        <Badge
          tone="caution"
          fontSize={0}
          style={narrow ? {alignSelf: 'flex-start', marginLeft: TITLE_INSET} : {flexShrink: 0}}
        >
          unpublished edits
        </Badge>
      ) : null}
    </Flex>
  )
  return (
    <Box as="li" aria-posinset={position} aria-setsize={of}>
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
          {content}
        </Button>
      ) : (
        <Box padding={2}>{content}</Box>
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
        {...STUDIO_BUTTON}
        text={expanded ? 'Show fewer items' : `Show all ${formatCount(count)} items`}
        iconRight={expanded ? ChevronUpIcon : ChevronDownIcon}
        aria-expanded={expanded}
        onClick={onToggle}
      />
      <Box flex={1} style={rule} />
    </Flex>
  )
}

/**
 * "Publishing 3 of 10…", against the button pressed. It takes the room between the
 * two buttons, on two lines where that's short, so neither button moves for it.
 */
function SettlingNote({progress}: {progress: Pick<SettlingDrafts, 'mode' | 'done' | 'total'>}) {
  return (
    <Box style={{flex: '1 1 72px', textWrap: 'balance'}}>
      <Text size={1} muted align={progress.mode === 'publish' ? 'right' : 'left'}>
        {settlingNote(progress)}
      </Text>
    </Box>
  )
}

/**
 * #### Draft Actions
 * "Discard draft documents" and "Publish {n} documents" (#299, D55, D76), in
 * place of the stage button while drafts wait. Publish in the default tone, as
 * Studio publishes; Discard a critical bleed button, confirmed first.
 *
 * Where Publish leaves drafts with unpublished edits, a message above says so,
 * which is why Publish isn't confirmed (Andy, D91). Once only those are left,
 * "Clear draft documents" takes its place: it ends the batch and leaves the
 * drafts as they are, to publish from Studio's document list (Andy, D92).
 *
 * While they're published or discarded, how far it's got shows beside the button
 * pressed, as staging's does (Andy, D132). The button keeps the count it was pressed
 * with: the drafts left fall as it goes, which would be a second count going the other way.
 */
export function DraftActions({panel, drafts}: {panel: Panel; drafts: Drafts}) {
  const [asking, setAsking] = useState(false)
  const [settling, setSettling] = useState<DraftsSettled['mode'] | null>(null)
  const held = settling !== null || panel.draftsHeld
  // The drafts as they were when a button was pressed.
  const [pressed, setPressed] = useState<Drafts | null>(null)
  if (pressed && !held) setPressed(null)
  const shown = pressed ?? drafts
  // From the press, before the first request has said how many there are.
  const progress =
    panel.draftsProgress ??
    (settling && settling !== 'clear'
      ? {mode: settling, done: 0, total: shown.documents.length + shown.gone.length}
      : null)
  const settle = async (mode: DraftsSettled['mode'], send: () => Promise<unknown>) => {
    setAsking(false)
    setPressed(drafts)
    setSettling(mode)
    try {
      await send()
    } finally {
      setSettling(null)
    }
  }
  const note = unpublishedEditsNote(shown)

  return (
    <Stack gap={4}>
      {note ? (
        <AutoTagMessage kind="info" title="Pre-existing unpublished edits">
          {note}
        </AutoTagMessage>
      ) : null}
      <Flex align="center" justify="space-between" gap={4} wrap="wrap">
        <Button
          mode="bleed"
          tone="critical"
          {...STUDIO_BUTTON}
          icon={ResetIcon}
          text="Discard draft documents"
          disabled={held}
          onClick={() => setAsking(true)}
        />
        {progress ? <SettlingNote progress={progress} /> : null}
        {onlyEditsLeft(shown) ? (
          <Button
            {...STUDIO_BUTTON}
            text="Clear draft documents"
            style={AT_THE_RIGHT}
            disabled={held}
            onClick={() => void settle('clear', panel.clearDrafts)}
          />
        ) : (
          <Button
            icon={PublishIcon}
            {...STUDIO_BUTTON}
            text={`Publish ${documents(shown.publishable)}`}
            style={AT_THE_RIGHT}
            disabled={held || shown.publishable === 0}
            onClick={() => void settle('publish', panel.publishDrafts)}
          />
        )}
      </Flex>
      {asking ? (
        <Dialog
          id="autotag-drafts-confirm"
          header={DISCARD_CONFIRM.title}
          onClose={() => setAsking(false)}
          width={1}
          zOffset={900}
          footer={
            <Flex justify="flex-end" gap={2} padding={3}>
              <Button
                {...STUDIO_BUTTON}
                mode="ghost"
                text="Cancel"
                onClick={() => setAsking(false)}
              />
              <Button
                {...STUDIO_BUTTON}
                tone="critical"
                text={DISCARD_CONFIRM.confirm}
                onClick={() => void settle('undo', panel.discardDrafts)}
              />
            </Flex>
          }
        >
          <Box padding={4}>
            <Text size={1}>{DISCARD_CONFIRM.text}</Text>
          </Box>
        </Dialog>
      ) : null}
    </Stack>
  )
}
