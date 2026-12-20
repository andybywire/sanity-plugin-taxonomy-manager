import {AddCircleIcon} from '@sanity/icons/AddCircle'
import {InfoOutlineIcon} from '@sanity/icons/InfoOutline'
import {RemoveCircleIcon} from '@sanity/icons/RemoveCircle'
import {Box, Button, Card, Flex, Heading, Radio, Select, Stack, Text} from '@sanity/ui'
import {useId, type ReactNode} from 'react'

import type {Matches} from '../../core/autoTag/selection'
import {MAX_TAG_COUNT, PRECISIONS, type Precision} from '../../core/autoTag/settings'
import type {useAutoTagPanel} from '../../hooks/useAutoTagPanel'

import {AutoTagMessage} from './AutoTagMessage'
import {HelpTip} from './HelpTip'
import {TagsPerDocumentChart} from './TagsPerDocumentChart'

type Panel = ReturnType<typeof useAutoTagPanel>

const PRECISION_LABELS: Record<Precision, string> = {
  rigorous: 'Rigorous',
  strict: 'Strict',
  acceptable: 'Acceptable',
  permissive: 'Permissive',
}

/** D46's matches options, as the dropdown names them. */
const MATCHES_OPTIONS: readonly {value: Matches; label: string}[] = [
  {value: 'every-field', label: 'All matches'},
  {value: 'strong-and-good', label: 'Best and good matches'},
  {value: 'strong', label: 'Best matches'},
]

/** The info tooltips' copy (#288), approved by Andy where Figma has none. */
export const TUNE_HELP = {
  precision:
    'How closely a concept must match to count as strong. Each level sets the share of documents that get a strong match: Rigorous about half, Strict two-thirds, Acceptable four-fifths, Permissive nine-tenths. Good matches start at 85% of strong.',
  existingTags:
    'Re-evaluate replaces an existing tag with a better-scoring match, never a pinned one. Keep leaves every existing tag in place, counting toward the max.',
  min: 'Under All matches, a field with fewer tags than this takes its next-best matches up to it.',
  minOff:
    'The minimum applies only under All matches: Best matches and Best and good matches stage only matches that clear their thresholds.',
  max: 'The most tags a field holds in all, existing tags included, or the field’s own limit if lower.',
}

/**
 * #### Tune Section
 * 2. Tune (#288), from Figma's "Auto Tag — New Use, Happy Path 3" to "5": the
 * matching settings, and what they select, from one selection (D48). Nothing
 * here searches.
 *
 * - **Precision, existing tags, min and max** set the selection; the max is
 *   capped at {@link MAX_TAG_COUNT}, and the min is off unless All matches is
 *   chosen (D46).
 * - **The Tag overview:** the matches option, new and existing tags and
 *   documents, and tags per document (`TagsPerDocumentChart`).
 * - **"This level would now give different thresholds"** (D51), with
 *   "Apply {level} again", which takes the level's fresh thresholds.
 * - **Reset to default** restores D46's defaults.
 *
 * Shown once there's an outcome to tune from: a finished run's, or what's
 * stored while a refresh waits.
 */
export function TuneSection({panel}: {panel: Panel}) {
  const {tune, settings, setSettings, resetSettings, applyFresh} = panel
  if (!tune) return null
  const {overview} = tune.overview
  const {drift} = tune
  const minOff = settings.matches !== 'every-field'

  return (
    <Card border radius={2} padding={4} data-testid="tune">
      <Stack gap={6}>
        {/* The intro and the controls sit closer, so the chart stays in view as they change (Andy). */}
        <Stack gap={5}>
          <Stack gap={4}>
            <Heading as="h2" size={1}>
              2. Tune
            </Heading>
            <Text size={1} muted>
              Fine-tune how AutoTag picks tags from the matches: how close a strong match must be,
              what happens to tags already there, and how many each field gets. Changes here spend
              no searches.
            </Text>
          </Stack>

          <Stack gap={4}>
            <Stack gap={3}>
              <Label help={TUNE_HELP.precision}>Precision</Label>
              <Text size={1} muted>
                Precision sets the thresholds at which tags are considered strong matches.
              </Text>
            </Stack>
            <Flex gap={6} paddingLeft={3} role="radiogroup" aria-label="Precision" wrap="wrap">
              {PRECISIONS.map((precision) => (
                <Choice
                  key={precision}
                  name="precision"
                  label={PRECISION_LABELS[precision]}
                  checked={settings.precision === precision}
                  onChange={() => setSettings({precision})}
                />
              ))}
            </Flex>
            {drift ? (
              <AutoTagMessage kind="info" title="This level would now give different thresholds">
                <Stack gap={3}>
                  <Text size={1} muted>
                    {`Applying ${PRECISION_LABELS[settings.precision]} again would change ${plural(drift.tags, 'tag', 'tags')} on ${plural(drift.documents, 'document', 'documents')}.`}
                  </Text>
                  <Box>
                    <Button
                      mode="bleed"
                      tone="primary"
                      text={`Apply ${PRECISION_LABELS[settings.precision]} again`}
                      fontSize={1}
                      padding={2}
                      onClick={applyFresh}
                    />
                  </Box>
                </Stack>
              </AutoTagMessage>
            ) : null}
          </Stack>

          <Flex gap={5} wrap="wrap">
            <Stack gap={4}>
              <Label help={TUNE_HELP.existingTags}>Existing tags</Label>
              <Stack gap={3} paddingLeft={3} role="radiogroup" aria-label="Existing tags">
                <Choice
                  name="existing-tags"
                  label="Re-evaluate existing tags"
                  checked={settings.existingTags === 'reevaluate'}
                  onChange={() => setSettings({existingTags: 'reevaluate'})}
                />
                <Choice
                  name="existing-tags"
                  label="Keep existing tags"
                  checked={settings.existingTags === 'keep'}
                  onChange={() => setSettings({existingTags: 'keep'})}
                />
              </Stack>
            </Stack>
            <Stack flex={1} gap={4}>
              <Label help={minOff ? TUNE_HELP.minOff : TUNE_HELP.min}>Min tag count</Label>
              <Stepper
                label="Min tag count"
                value={settings.min}
                lowest={0}
                highest={settings.max}
                disabled={minOff}
                onChange={(min) => setSettings({min})}
              />
            </Stack>
            <Stack flex={1} gap={4}>
              <Label help={TUNE_HELP.max}>Max tag count</Label>
              <Stepper
                label="Max tag count"
                value={settings.max}
                lowest={1}
                highest={MAX_TAG_COUNT}
                onChange={(max) => setSettings({max, min: Math.min(settings.min, max)})}
              />
            </Stack>
          </Flex>
        </Stack>

        <Stack gap={5}>
          <Stack gap={3}>
            <Flex align="center" justify="space-between" gap={3}>
              <Heading as="h3" size={0}>
                Tag overview
              </Heading>
              <Box style={{width: 190}}>
                <Select
                  aria-label="Matches to stage"
                  fontSize={1}
                  padding={2}
                  value={settings.matches}
                  onChange={(event) => setSettings({matches: event.currentTarget.value as Matches})}
                >
                  {MATCHES_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </Box>
            </Flex>
            <Flex gap={3}>
              <Counts
                title="New Tags"
                spread={false}
                counts={[
                  ['Strong', overview.newTags.strong],
                  ['Good', overview.newTags.good],
                  ['Next best', overview.newTags.nextBest],
                ]}
              />
              <Counts
                title="Existing Tags"
                counts={[
                  ['Kept', overview.existingTags.kept],
                  ['Removed', overview.existingTags.removed],
                ]}
              />
              <Counts
                title="Documents"
                counts={[
                  ['Changed', overview.documents.changed],
                  ['No tags', overview.documents.noTags],
                ]}
              />
            </Flex>
          </Stack>
          <Stack gap={3}>
            <Heading as="h3" size={0}>
              Tags per document
            </Heading>
            <TagsPerDocumentChart tagsPerDocument={overview.tagsPerDocument} max={settings.max} />
          </Stack>
        </Stack>

        <Flex justify="flex-end">
          <Button
            mode="bleed"
            tone="primary"
            text="Reset to default"
            fontSize={2}
            padding={3}
            onClick={resetSettings}
          />
        </Flex>
      </Stack>
    </Card>
  )
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/**
 * A control's heading, 13px bold, with its info icon and tooltip: a help tip,
 * so the keyboard reaches it and a screen reader reads the help (#295). Not in
 * a `Text`, whose cap-height trim lifted it above the heading's line (D78); at
 * size 0, a step below the tiles' and rows' icons, as Figma draws it (D79).
 */
function Label({help, children}: {help: string; children: ReactNode}) {
  return (
    <Flex align="center" gap={2}>
      <Heading as="h3" size={0}>
        {children}
      </Heading>
      <HelpTip
        icon={<InfoOutlineIcon />}
        size={0}
        label={`About ${String(children)}`}
        notes={[{title: null, text: help}]}
      />
    </Flex>
  )
}

/** A radio and its label, 13px medium, 8 apart. */
function Choice({
  name,
  label,
  checked,
  onChange,
}: {
  name: string
  label: string
  checked: boolean
  onChange: () => void
}) {
  const id = useId()
  return (
    <Flex align="center" gap={2}>
      <Radio id={id} name={name} checked={checked} onChange={onChange} />
      <Text size={1} weight="medium">
        <label htmlFor={id}>{label}</label>
      </Text>
    </Flex>
  )
}

/** A count with − and + either side of its value, as Figma draws the min and max. */
function Stepper({
  label,
  value,
  lowest,
  highest,
  disabled = false,
  onChange,
}: {
  label: string
  value: number
  lowest: number
  highest: number
  disabled?: boolean
  onChange: (value: number) => void
}) {
  return (
    <Flex align="center" gap={2} role="group" aria-label={label}>
      <Button
        mode="bleed"
        icon={RemoveCircleIcon}
        padding={1}
        aria-label={`Fewer: ${label}`}
        disabled={disabled || value <= lowest}
        onClick={() => onChange(value - 1)}
      />
      <Card
        border
        radius={2}
        paddingX={2}
        paddingY={2}
        style={{minWidth: 34}}
        tone={disabled ? 'transparent' : 'default'}
      >
        <Text size={1} align="center" muted={disabled} aria-live="polite">
          {value}
        </Text>
      </Card>
      <Button
        mode="bleed"
        icon={AddCircleIcon}
        padding={1}
        aria-label={`More: ${label}`}
        disabled={disabled || value >= highest}
        onClick={() => onChange(value + 1)}
      />
    </Flex>
  )
}

/** One of the Tag overview's cards: its title in 10px semibold, its counts below. */
function Counts({
  title,
  counts,
  spread = true,
}: {
  title: string
  counts: readonly [string, number][]
  spread?: boolean
}) {
  return (
    <Card
      border
      radius={2}
      padding={3}
      flex={spread ? 1 : undefined}
      data-testid={`counts-${title}`}
    >
      <Stack gap={3}>
        <Text size={0} weight="semibold" muted>
          {title}
        </Text>
        <Flex gap={5} justify={spread ? 'space-between' : 'flex-start'}>
          {counts.map(([label, n]) => (
            <Stack key={label} gap={3}>
              <Text size={0} muted>
                {label}
              </Text>
              <Text size={2} weight="semibold">
                {n}
              </Text>
            </Stack>
          ))}
        </Flex>
      </Stack>
    </Card>
  )
}
