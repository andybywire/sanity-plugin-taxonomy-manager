import {CheckmarkIcon} from '@sanity/icons/Checkmark'
import {CircleIcon} from '@sanity/icons/Circle'
import {CopyIcon} from '@sanity/icons/Copy'
import {ErrorOutlineIcon} from '@sanity/icons/ErrorOutline'
import {LaunchIcon} from '@sanity/icons/Launch'
import {Progress50Icon} from '@sanity/icons/Progress50'
import {Box, Button, Flex, Heading, Stack, Text} from '@sanity/ui'
import {useToast} from '@sanity/ui/toast'
import type {CSSProperties} from 'react'

import {
  configurationPrompt,
  SETTINGS_UNKNOWN,
  setupSummary,
  type LabelPart,
  type SetupChecklist,
  type SetupItem,
  type SetupState,
} from '../../core/autoTag/configuration'
import {AUTO_TAG_DOCS} from '../../core/autoTag/docs'
import {AUTO_TAG_NARROW_HEADER_WIDTH} from '../../core/paneLayout'
import type {useAutoTagPanel} from '../../hooks/useAutoTagPanel'
import {useNarrowPane} from '../../hooks/useNarrowPane'

import {CollapsiblePanel} from './CollapsiblePanel'
import {InfoLabel} from './InfoLabel'
import {OutLink} from './OutLink'
import {STUDIO_BUTTON} from './studioButton'

type Panel = ReturnType<typeof useAutoTagPanel>

/**
 * #### Configuration Section
 * AutoTag's setup (#308, D97), from Figma's "Configuration": what's required,
 * what's recommended, and a prompt that hands what's left to a coding agent
 * (`core/autoTag/configuration`). It replaced Getting Started.
 *
 * - **Each item** has an icon for its state, and its label: part of it
 *   underlined with dots, whose tooltip explains it, and part a link to
 *   Sanity's docs, underlined and marked as one.
 * - **What couldn't be read** says so at the item's end, since its icon alone
 *   can't.
 * - **Closed,** the header shows every item's icon, or one for them all
 *   where they'd run over its title (D105); open, it doesn't.
 *
 * Figma's "Read more about AutoTag configuration" waits for the page it would
 * open (#309).
 */
export function ConfigurationSection({
  panel,
  schemeId,
  schemeTitle,
}: {
  panel: Panel
  schemeId: string
  schemeTitle?: string
}) {
  const {checklist, status} = panel
  const toast = useToast()
  // Its header's own threshold, below the panel's.
  const {paneRef, narrow} = useNarrowPane(AUTO_TAG_NARROW_HEADER_WIDTH)
  if (!checklist || !status) return null
  const {required, recommended} = checklist

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(
        configurationPrompt({title: schemeTitle, schemeId, status}),
      )
      toast.push({status: 'success', title: 'Configuration prompt copied'})
    } catch {
      toast.push({
        status: 'error',
        title: 'Couldn’t copy the prompt',
        description: 'Your browser refused access to the clipboard.',
      })
    }
  }

  return (
    <div ref={paneRef}>
      <CollapsiblePanel
        title="Configuration"
        open={panel.panels.open.configuration}
        onToggle={() => panel.panels.toggle('configuration')}
        closedAside={<SetupIcons {...checklist} narrow={narrow} />}
        data-testid="configuration"
      >
        {/* Figma gives this body 20px above and 32px below, where the others have 12 and 20. */}
        <Stack gap={5} paddingTop={2} paddingBottom={3}>
          <Stack gap={4}>
            <Text size={1}>
              Follow the AutoTag configuration steps below, or have your coding agent set it up for
              you.
            </Text>
            <Flex>
              {/* `Button`'s own `text` never wraps, and this one is wider than a 320px pane (D105). */}
              <Button
                mode="ghost"
                padding={STUDIO_BUTTON.padding}
                style={{whiteSpace: 'normal', textAlign: 'left'}}
                onClick={() => void copy()}
              >
                <Flex as="span" gap={STUDIO_BUTTON.gap}>
                  <Text as="span" size={STUDIO_BUTTON.fontSize}>
                    <CopyIcon aria-hidden />
                  </Text>
                  <Text as="span" size={STUDIO_BUTTON.fontSize} weight="medium">
                    Copy AutoTag configuration prompt
                  </Text>
                </Flex>
              </Button>
            </Flex>
            <OutLink
              href={AUTO_TAG_DOCS.configuration}
              text="Read more about AutoTag configuration"
            />
          </Stack>
          <Checklist
            title="Required configuration"
            text="AutoTag uses Sanity’s dataset embeddings to match concepts with documents."
            items={required}
            required
          />
          <Checklist
            title="Recommended configuration"
            text="AutoTag is more accurate and predictable when you include definitions and examples for your concepts and embed the meaning-rich sections of your documents."
            items={recommended}
          />
        </Stack>
      </CollapsiblePanel>
    </div>
  )
}

/** One of the two lists: its heading, why it matters, and its items. */
function Checklist({
  title,
  text,
  items,
  required = false,
}: {
  title: string
  text: string
  items: readonly SetupItem[]
  required?: boolean
}) {
  return (
    <Stack gap={4}>
      <Stack gap={3}>
        <Heading as="h3" size={0}>
          {title}
        </Heading>
        <Text size={1}>{text}</Text>
      </Stack>
      <Stack as="ul" gap={2} margin={0} padding={0} style={{listStyle: 'none'}}>
        {items.map((item) => (
          <Flex
            as="li"
            key={item.key}
            align="flex-start"
            gap={1}
            data-setup={item.key}
            data-state={item.state}
          >
            <SetupIcon state={item.state} required={required} />
            {/* 6px centers the first line on the 21px icon, however many lines there are. */}
            <Box flex={1} style={{paddingTop: 6, paddingBottom: 6}}>
              <Text size={1}>
                {item.label.map((part) => (
                  <Part key={part.text} part={part} />
                ))}
                {item.state === 'unknown' ? (
                  <>
                    {' · '}
                    <InfoLabel help={SETTINGS_UNKNOWN}>couldn’t be read</InfoLabel>
                  </>
                ) : null}
              </Text>
            </Box>
          </Flex>
        ))}
      </Stack>
    </Stack>
  )
}

/** Part of an item's label: plain, explained on hover, or a link out. */
function Part({part}: {part: LabelPart}) {
  if (part.tip) return <InfoLabel help={part.tip}>{part.text}</InfoLabel>
  if (!part.href) return part.text
  return (
    <a
      href={part.href}
      target="_blank"
      rel="noreferrer"
      style={{color: 'inherit', textDecoration: 'none', whiteSpace: 'nowrap'}}
    >
      <span style={{textDecoration: 'underline', textUnderlineOffset: 3}}>{part.text}</span>{' '}
      <LaunchIcon aria-hidden />
    </a>
  )
}

const ICON: CSSProperties = {display: 'block', flex: 'none', fontSize: 21}

/** What an icon says of its item, to a screen reader. */
const STATES = {done: 'Done', partial: 'Partly done', todo: 'To do', unknown: 'Unknown'} as const

/**
 * An item's icon, 21px: a white check on a green disc when it's done, half a
 * circle when it's partly done, an exclamation mark for something required
 * that's missing, and an empty circle otherwise.
 */
function SetupIcon({state, required}: {state: SetupState; required: boolean}) {
  const missing = required && state === 'todo'
  const label = missing ? 'Missing' : STATES[state]
  if (state === 'done') {
    return (
      <Flex
        flex="none"
        align="center"
        justify="center"
        role="img"
        aria-label={label}
        style={{width: 21, height: 21}}
      >
        <span
          style={{
            width: 13,
            height: 13,
            borderRadius: '50%',
            background: 'var(--card-badge-positive-dot-color)',
            color: 'white',
          }}
        >
          <CheckmarkIcon aria-hidden style={{display: 'block', fontSize: 13}} />
        </span>
      </Flex>
    )
  }
  const Icon = state === 'partial' ? Progress50Icon : missing ? ErrorOutlineIcon : CircleIcon
  return (
    <Flex flex="none" role="img" aria-label={label} style={{color: 'var(--card-icon-color)'}}>
      <Icon aria-hidden style={ICON} />
    </Flex>
  )
}

/**
 * The checklist as one state (D105): `missing` while something required is to do,
 * `done` only when everything is, and `partial` otherwise, as when something
 * couldn't be read.
 */
function overallSetup({required, recommended}: SetupChecklist): 'missing' | 'partial' | 'done' {
  if (required.some((item) => item.state === 'todo')) return 'missing'
  return [...required, ...recommended].every((item) => item.state === 'done') ? 'done' : 'partial'
}

/**
 * Every item's icon, for the closed header: one image to a screen reader, said in
 * words. Where they'd run over the title, one stands for them all (D105).
 */
function SetupIcons({narrow, ...checklist}: SetupChecklist & {narrow: boolean}) {
  const {required, recommended} = checklist
  const overall = overallSetup(checklist)
  return (
    <div role="img" aria-label={setupSummary([...required, ...recommended])}>
      <Flex gap={1} aria-hidden>
        {narrow ? (
          <SetupIcon state={overall === 'missing' ? 'todo' : overall} required />
        ) : (
          <>
            {required.map((item) => (
              <SetupIcon key={item.key} state={item.state} required />
            ))}
            {recommended.map((item) => (
              <SetupIcon key={item.key} state={item.state} required={false} />
            ))}
          </>
        )}
      </Flex>
    </div>
  )
}
