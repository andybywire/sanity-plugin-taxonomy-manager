import {CheckmarkCircleIcon} from '@sanity/icons/CheckmarkCircle'
import {CircleIcon} from '@sanity/icons/Circle'
import {Box, Card, Flex, Heading, Stack, Text} from '@sanity/ui'
import {Tooltip} from '@sanity/ui/tooltip'
import type {ReactNode} from 'react'

import type {SetupItem} from '../../core/autoTag/gettingStarted'

import {usePrimaryOutline} from './RunControls'

const STEPS = [
  {
    title: 'Find Matches',
    body: 'AutoTag will use your scheme and document configurations to score scheme concepts based on your document embeddings. The first time concepts are scored, AutoTag is also calibrated to identify ranges for strong, good, and acceptable matches.',
  },
  {
    title: 'Fine-Tune Matching Thresholds',
    body: 'Once your schema is scored, you can adjust the matching threshold to set the desired level of precision, from rigorous, in which only the closest matches count as “strong,” to permissive, where less closely matching concepts are more likely to be recommended. You can also specify min and max counts, and whether existing tags are replaced',
  },
  {
    title: 'Stage Tags',
    body: 'Before AutoTag writes any changes to your documents, you can select the fields you’d like to update, preview the results, and then stage tag updates to drafts or, if available, a release. Once tags are staged you can review the drafts one by one, or publish the entire staging set at once.',
  },
]

/**
 * #### Getting Started
 * The top of the scheme panel (#285), from Figma's "Getting Started"
 * component: what AutoTag does, its setup as a checklist, and the guide to a
 * first run.
 *
 * - **The card** has the primary tone's pale blue and border, with the
 *   default tone's text (`usePrimaryOutline`), padding 3 at the top and sides
 *   and 5 below, its sections 5 apart.
 * - **Each setup line** is ticked when done. One that isn't says what to do
 *   in a tooltip.
 * - **`children`** go below the guide: before a first run, its cost, Find
 *   matches and its progress (`FirstRun`).
 * - **Dismiss** shows only when `onDismiss` is given: once a first run has
 *   finished.
 *
 * Figma's "Read more about AutoTag configuration" link waits for the docs
 * page it would open (D38).
 */
export function GettingStarted({
  checklist,
  onDismiss,
  children,
}: {
  checklist: {required: SetupItem[]; recommended: SetupItem[]}
  onDismiss?: () => void
  children?: ReactNode
}) {
  const {background} = usePrimaryOutline()
  return (
    <Card
      border
      radius={2}
      paddingTop={3}
      paddingX={3}
      paddingBottom={5}
      style={background}
      data-testid="getting-started"
    >
      <Stack gap={5}>
        <Stack gap={3}>
          <Heading as="h2" size={1}>
            Getting Started
          </Heading>
          <Text size={1}>
            AutoTag uses Sanity’s built-in Dataset Embeddings feature to suggest tag matches for
            documents configured to use this taxonomy. From this pane you can also fine-tune
            AutoTags matching behavior and apply suggested tags to Sanity documents.
          </Text>
        </Stack>
        <Checklist title="Required configuration" items={checklist.required} />
        <Checklist title="Recommended configuration" items={checklist.recommended} />
        <Stack gap={3}>
          <Heading as="h3" size={1}>
            Using AutoTag
          </Heading>
          <Text size={1}>
            AutoTag allows you to tag batches of content from a Concept Scheme (this pane), find and
            tag documents that match newly added concepts (from the Concept AutoTag pane), tag
            individual documents with scheme tags using Taxonomy Manager input components in a
            Sanity Studio editing form.
          </Text>
        </Stack>
        <Stack gap={3}>
          <Heading as="h4" size={0}>
            First Run
          </Heading>
          <Text size={1}>
            To ensure accuracy and predictability of tagging actions in each of these scenarios, you
            should first calibrate AutoTag with an initial set of content, then optionally fine-tune
            the matching behavior and write tags to a set of documents you specify. This involves
            three steps:
          </Text>
        </Stack>
        {STEPS.map((step, i) => (
          <Stack key={step.title} gap={3}>
            <Heading as="h5" size={0}>
              {`${i + 1}. ${step.title}`}
            </Heading>
            <Box paddingLeft={4}>
              <Text size={1}>{step.body}</Text>
            </Box>
          </Stack>
        ))}
        {children}
        {onDismiss ? (
          <Text size={2} align="center">
            <a
              href="#"
              role="button"
              style={{textDecoration: 'underline'}}
              onClick={(event) => {
                event.preventDefault()
                onDismiss()
              }}
            >
              Dismiss “Getting Started”
            </a>
          </Text>
        ) : null}
      </Stack>
    </Card>
  )
}

/** One setup list: its heading, and a line for each item, ticked when done. */
function Checklist({title, items}: {title: string; items: readonly SetupItem[]}) {
  return (
    <Stack gap={3}>
      <Heading as="h4" size={0}>
        {title}
      </Heading>
      <Stack as="ul" gap={2} margin={0} padding={0} style={{listStyle: 'none'}}>
        {items.map((item) => (
          <SetupLine key={item.key} item={item} />
        ))}
      </Stack>
    </Stack>
  )
}

function SetupLine({item}: {item: SetupItem}) {
  const line = (
    <Flex as="li" align="center" gap={1} data-setup={item.key} data-state={item.state}>
      <Text size={1}>
        {item.state === 'done' ? (
          <CheckmarkCircleIcon aria-label="Done" />
        ) : (
          <CircleIcon aria-label={item.state === 'unknown' ? 'Unknown' : 'To do'} />
        )}
      </Text>
      <Text size={1}>{item.label}</Text>
    </Flex>
  )
  if (!item.note) return line
  return (
    <Tooltip
      content={
        <Box padding={2} style={{maxWidth: 320}}>
          <Text size={1}>{item.note}</Text>
        </Box>
      }
      placement="top-start"
      portal
    >
      {line}
    </Tooltip>
  )
}
