import {DocumentsIcon} from '@sanity/icons/Documents'
import {Box, Button, Checkbox, Flex, Heading, Select, Stack, Text} from '@sanity/ui'
import {useEffect, useId, useRef} from 'react'

import {
  SORT_LABELS,
  SORT_ORDERS,
  batchSizeFor,
  batchSizeLabel,
  batchSizes,
  draftEditsNote,
  stageLabel,
  type SortOrder,
} from '../../core/autoTag/batch'
import {formatCount} from '../../core/autoTag/count'
import type {useAutoTagPanel} from '../../hooks/useAutoTagPanel'

import {AutoTagMessage} from './AutoTagMessage'
import {InfoLabel} from './InfoLabel'
import {ReleaseActions} from './ReleaseActions'
import {DraftActions, TaggedDrafts} from './TaggedDrafts'
import {STUDIO_BUTTON} from './studioButton'

type Panel = ReturnType<typeof useAutoTagPanel>

/** Filter and sort's tooltips, approved by Andy (`notices-and-alerts.md`). */
export const FILTER_HELP = {
  filterAndSort:
    'Stage smaller batches of documents to keep each review manageable. Sort order sets which documents are added first. Batch size sets how many are staged per batch. The remaining documents stay ready for the next batch, once the current batch is published or discarded. A batch holds at most 1,000 documents.',
  untaggedOnly:
    'Stage only documents with no tags yet in any of the selected fields. Documents that already have tags wait for a later batch.',
  noneUntagged: 'Every document to stage already has tags in the selected fields.',
} as const

/** The documents staging leaves out for having no matches yet (D94), as `notices-and-alerts.md` words it. */
export const newDocumentsNote = (n: number): string =>
  n === 1
    ? '1 new document is left out of staging: it has no matches yet. Refresh matches to include it.'
    : `${formatCount(n)} new documents are left out of staging: they have no matches yet. Refresh matches to include them.`

/**
 * Figma's select width. `@sanity/ui`'s Select is sized by a box around it, as
 * Tune's is: a width on the Select itself reaches only its inner `<select>`,
 * and its caret, drawn by the component's own wrapper, sat at the row's far
 * end (Andy's review, D86).
 */
const SELECT_WIDTH = 160

/** A control's label, 13px medium, on one line whatever room the row leaves (D86). */
function FieldLabel({
  htmlFor,
  help,
  helpId,
  children,
}: {
  htmlFor: string
  /** Its tooltip, underlining it with dots (#308, D97). */
  help?: string
  helpId?: string
  children: string
}) {
  return (
    <Box flex="none">
      <Text size={1} weight="medium" style={{whiteSpace: 'nowrap'}}>
        {help ? (
          <InfoLabel htmlFor={htmlFor} help={help} helpId={helpId}>
            {children}
          </InfoLabel>
        ) : (
          <label htmlFor={htmlFor}>{children}</label>
        )}
      </Text>
    </Box>
  )
}

/**
 * #### Stage Controls
 * Tag's Filter and sort, and the button that stages its batch (#298, D76,
 * D85), from Andy's Figma ("Auto Tag — New Use, Happy Path 4", `655:18523`).
 *
 * - **Sort order, "Untagged documents only" and batch size** choose what's
 *   staged, and nothing else: the bars and the Staging Preview show the whole
 *   field (Andy, 2026-12-20). Batch sizes are only those below the eligible
 *   total, never over 1,000.
 * - **The button counts the batch:** "Create {n} draft documents", or "Add {n}
 *   documents to a release" where releases are supported, in the default tone,
 *   as Studio publishes (D76).
 * - **It's off** with nothing to stage, while another scheme spends, and while
 *   where staging goes is read. A refresh waiting doesn't stop it (D94): edited
 *   documents are staged from their last scores, and a message above it says
 *   how many new ones are left out.
 *   While staging writes, its progress shows beside it.
 * - **Into a release,** a message above it says how many of the batch have
 *   unpublished edits, which go in too (D134).
 * - **While AutoTag's drafts wait,** Filter and sort is off, and Tagged drafts,
 *   with Discard and Publish, or Clear, takes the button's place (#299, D88, D92).
 * - **While its release is staged,** Clear and Open release take the button's
 *   place (#300, D90).
 */
export function StageControls({panel}: {panel: Panel}) {
  const {batch, setBatch, eligible, untagged, count, target} = panel.staging
  const {newDocuments, withEdits, progress, ready, stage} = panel.staging
  const sortId = useId()
  const untaggedId = useId()
  const untaggedHelpId = useId()
  const sizeId = useId()
  const size = batchSizeFor(batch.size, eligible)
  // While AutoTag's drafts wait, Filter and sort is off, and they take the button's place (D76, D88).
  const drafts = panel.taggedDrafts
  const release = panel.stagedRelease
  const waiting = panel.stagingWaits
  // Publish, Discard and Clear go with what they were for, and the keyboard's place with them: it
  // comes back here, unless it's somewhere else by then (D130).
  const area = useRef<HTMLDivElement>(null)
  const waited = useRef(waiting)
  useEffect(() => {
    if (waited.current && !waiting && (document.activeElement ?? document.body) === document.body) {
      area.current?.focus({preventScroll: true})
    }
    waited.current = waiting
  }, [waiting])
  // Off with none untagged (D97), but never while it's checked, so it can always be cleared.
  const noneUntagged = untagged === 0 && !batch.untaggedOnly
  const note = progress
    ? `${target === 'drafts' ? 'Writing' : 'Staging'} ${formatCount(progress.done)} of ${formatCount(progress.total)}…`
    : null

  return (
    // 52px above the button, as Figma draws it (Andy, D87).
    <Stack
      ref={area}
      gap={6}
      paddingTop={4}
      role="group"
      aria-label="Staging"
      tabIndex={-1}
      style={{outline: 'none'}}
      data-testid="stage-controls"
    >
      <Stack gap={5}>
        <Stack gap={4}>
          <Heading as="h3" size={0}>
            <InfoLabel help={FILTER_HELP.filterAndSort}>Filter and sort</InfoLabel>
          </Heading>
          <Text size={1} muted>
            Limit the number of documents staged to a single batch. Excluded documents remain
            available for staging to subsequent batches.
          </Text>
        </Stack>
        {/* The two rows 20px apart, as Figma draws them (Andy, D87). */}
        <Stack gap={4}>
          <Flex align="center" justify="space-between" wrap="wrap" gap={4}>
            <Flex align="center" gap={3}>
              <FieldLabel htmlFor={sortId}>Sort order</FieldLabel>
              <Box style={{width: SELECT_WIDTH}}>
                <Select
                  id={sortId}
                  fontSize={1}
                  padding={2}
                  disabled={waiting}
                  value={batch.order}
                  onChange={(event) => setBatch({order: event.currentTarget.value as SortOrder})}
                >
                  {SORT_ORDERS.map((order) => (
                    <option key={order} value={order}>
                      {SORT_LABELS[order]}
                    </option>
                  ))}
                </Select>
              </Box>
            </Flex>
            <Flex align="center" gap={3}>
              <Checkbox
                id={untaggedId}
                disabled={waiting || noneUntagged}
                aria-describedby={untaggedHelpId}
                checked={batch.untaggedOnly}
                onChange={(event) => setBatch({untaggedOnly: event.currentTarget.checked})}
              />
              <FieldLabel
                htmlFor={untaggedId}
                helpId={untaggedHelpId}
                help={noneUntagged ? FILTER_HELP.noneUntagged : FILTER_HELP.untaggedOnly}
              >
                Untagged documents only
              </FieldLabel>
            </Flex>
          </Flex>
          <Flex align="center" gap={3}>
            <FieldLabel htmlFor={sizeId}>Batch size</FieldLabel>
            <Box style={{width: SELECT_WIDTH}}>
              <Select
                id={sizeId}
                fontSize={1}
                padding={2}
                disabled={waiting}
                value={String(size)}
                onChange={(event) => {
                  const {value} = event.currentTarget
                  setBatch({size: value === 'all' ? 'all' : Number(value)})
                }}
              >
                {batchSizes(eligible).map((option) => (
                  <option key={option} value={String(option)}>
                    {batchSizeLabel(option, eligible)}
                  </option>
                ))}
              </Select>
            </Box>
          </Flex>
        </Stack>
      </Stack>
      {drafts ? (
        <>
          <TaggedDrafts panel={panel} drafts={drafts} />
          <DraftActions panel={panel} drafts={drafts} />
        </>
      ) : release ? (
        <ReleaseActions panel={panel} release={release} />
      ) : (
        <Stack gap={4}>
          {newDocuments > 0 && !progress ? (
            <AutoTagMessage kind="info">{newDocumentsNote(newDocuments)}</AutoTagMessage>
          ) : null}
          {withEdits > 0 && !progress ? (
            <AutoTagMessage kind="caution">{draftEditsNote(withEdits)}</AutoTagMessage>
          ) : null}
          <Flex align="center" justify="flex-end" gap={4} wrap="wrap">
            {note ? (
              <Text size={1} muted>
                {note}
              </Text>
            ) : null}
            <Button
              icon={DocumentsIcon}
              {...STUDIO_BUTTON}
              text={stageLabel(count, target)}
              disabled={!ready}
              onClick={stage}
            />
          </Flex>
        </Stack>
      )}
    </Stack>
  )
}
