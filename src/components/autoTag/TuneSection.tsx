import {AddCircleIcon} from '@sanity/icons/AddCircle'
import {RemoveCircleIcon} from '@sanity/icons/RemoveCircle'
import {Box, Button, Card, Flex, Heading, Radio, Select, Stack, Text} from '@sanity/ui'
import {useContext, useId} from 'react'

import {NarrowPaneContext} from '../../context'
import {formatCount} from '../../core/autoTag/count'
import {AUTO_TAG_DOCS} from '../../core/autoTag/docs'
import type {Matches} from '../../core/autoTag/selection'
import {
  isDefaultSettings,
  MAX_TAG_COUNT,
  PRECISIONS,
  type Precision,
} from '../../core/autoTag/settings'
import type {useAutoTagPanel} from '../../hooks/useAutoTagPanel'

import {CollapsiblePanel} from './CollapsiblePanel'
import {InfoLabel} from './InfoLabel'
import {StateCard} from './RunControls'
import {TagsPerDocumentChart} from './TagsPerDocumentChart'
import {OutLink} from './OutLink'
import {STUDIO_BUTTON} from './studioButton'

type Panel = ReturnType<typeof useAutoTagPanel>

const PRECISION_LABELS: Record<Precision, string> = {
  rigorous: 'Rigorous',
  strict: 'Strict',
  acceptable: 'Acceptable',
  permissive: 'Permissive',
}

/** D46's matches options, as the dropdown names and orders them (D97). */
const MATCHES_OPTIONS: readonly {value: Matches; label: string}[] = [
  {value: 'strong', label: 'Strong matches'},
  {value: 'strong-and-good', label: 'Strong and good matches'},
  {value: 'every-field', label: 'All matches'},
]

/** The info tooltips' copy (#288), approved by Andy where Figma has none. */
export const TUNE_HELP = {
  precision:
    'How closely a concept must match to count as strong. Each level sets the share of documents that get a strong match: Rigorous about half, Strict two-thirds, Acceptable four-fifths, Permissive nine-tenths. Good matches start at 85% of strong.',
  existingTags:
    'Re-evaluate replaces an existing tag with a better-scoring match, never a pinned one. Keep leaves every existing tag in place, counting toward the max.',
  min: 'Under All matches, a field with fewer tags than this takes its next-best matches up to it.',
  minOff:
    'The minimum applies only under All matches: Strong matches and Strong and good matches stage only matches that clear their thresholds.',
  max: 'The most tags a field holds in all, existing tags included, or the field’s own limit if lower.',
}

/**
 * #### Tune Section
 * Tune (#288), from Figma's "Auto Tag — New Use, Happy Path 3" to "5": the
 * matching settings, and what they select, from one selection (D48). Nothing
 * here searches.
 *
 * - **Precision, existing tags, min and max** set the selection; the max is
 *   capped at {@link MAX_TAG_COUNT}, and the min is off unless All matches is
 *   chosen (D46).
 * - **The Tag overview:** the matches option, new and existing tags and
 *   documents, and tags per document (`TagsPerDocumentChart`).
 * - **Thresholds follow the matches:** refreshing them settles the level's
 *   thresholds, with nothing to apply again (Andy, D92).
 * - **Reset to default** restores D46's defaults, and is off at them (D97).
 *
 * **The controls** show once there's an outcome to tune from: a finished run's,
 * or what's stored while a refresh waits. Before the scheme's first run, a card
 * says what will be here (#308, D97).
 */
export function TuneSection({panel}: {panel: Panel}) {
  const {tune} = panel
  return (
    <CollapsiblePanel
      title="Tune"
      open={panel.panels.open.tune}
      onToggle={() => panel.panels.toggle('tune')}
      data-testid="tune"
    >
      {/* The intro and the controls sit closer, so the chart stays in view as they change (Andy). */}
      <Stack gap={tune ? 5 : 4}>
        <Text size={1} muted>
          Refine matching behavior here to tune your taxonomy to your data set.
        </Text>
        {panel.firstRun ? (
          <StateCard title="Tuning controls will appear here after the first matching run">
            <Text size={1} muted>
              The first matching run will calibrate AutoTag’s algorithm based on your document
              embeddings and your concepts’ labels, definitions, and examples. You’ll be able to
              fine-tune that calibration here.
            </Text>
            <OutLink href={AUTO_TAG_DOCS.tune} text="AutoTag documentation" />
          </StateCard>
        ) : tune ? (
          <TuneControls panel={panel} tune={tune} />
        ) : (
          <Text size={1} muted>
            {panel.nothingToTag
              ? 'There’s nothing to tune until a field has AutoTag on.'
              : 'Tuning controls appear here once AutoTag has read this scheme’s matches.'}
          </Text>
        )}
      </Stack>
    </CollapsiblePanel>
  )
}

/**
 * The matching settings, and what they select. In a narrow pane (D104) what sits
 * in a row is set one under another: the choices, Existing tags and the two
 * counts, and the overview's cards. The same elements at every width, so a pane
 * dragged across the threshold keeps the focus.
 */
function TuneControls({panel, tune}: {panel: Panel; tune: NonNullable<Panel['tune']>}) {
  const {settings, setSettings, resetSettings} = panel
  const {overview} = tune.overview
  const narrow = useContext(NarrowPaneContext)
  const minOff = settings.matches !== 'every-field'
  // Its own on a page with two schemes open: radios that share a name are one choice (D130).
  const group = useId()

  return (
    <Stack gap={6}>
      <Stack gap={5}>
        <Stack gap={4}>
          <Stack gap={3}>
            <Label help={TUNE_HELP.precision}>Precision</Label>
            <Text size={1} muted>
              Precision sets the thresholds at which tags are considered strong matches.
            </Text>
          </Stack>
          <Flex
            direction={narrow ? 'column' : 'row'}
            gap={narrow ? 3 : 6}
            paddingLeft={3}
            role="radiogroup"
            aria-label="Precision"
          >
            {PRECISIONS.map((precision) => (
              <Choice
                key={precision}
                name={`${group}precision`}
                label={PRECISION_LABELS[precision]}
                checked={settings.precision === precision}
                onChange={() => setSettings({precision})}
              />
            ))}
          </Flex>
        </Stack>

        <Flex direction={narrow ? 'column' : 'row'} gap={5} data-testid="tag-settings">
          <Stack gap={4}>
            <Label help={TUNE_HELP.existingTags}>Existing tags</Label>
            <Stack gap={3} paddingLeft={3} role="radiogroup" aria-label="Existing tags">
              <Choice
                name={`${group}existing-tags`}
                label="Re-evaluate existing tags"
                checked={settings.existingTags === 'reevaluate'}
                onChange={() => setSettings({existingTags: 'reevaluate'})}
              />
              <Choice
                name={`${group}existing-tags`}
                label="Keep existing tags"
                checked={settings.existingTags === 'keep'}
                onChange={() => setSettings({existingTags: 'keep'})}
              />
            </Stack>
          </Stack>
          {/* Side by side where they fit, each as wide as its heading or its stepper. */}
          <Flex flex={narrow ? undefined : 1} gap={5} wrap={narrow ? 'wrap' : undefined}>
            <Stack flex={narrow ? 'none' : 1} gap={4}>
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
            <Stack flex={narrow ? 'none' : 1} gap={4}>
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
        </Flex>
      </Stack>

      <Stack gap={5}>
        <Stack gap={3}>
          {/* The select goes under its heading where the two don't fit on a line. */}
          <Flex align="center" justify="space-between" gap={3} wrap="wrap">
            <Heading as="h3" size={0}>
              Tag overview
            </Heading>
            <Box style={{width: 200}}>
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
          <Flex direction={narrow ? 'column' : 'row'} gap={3} data-testid="tag-counts">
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
          {...STUDIO_BUTTON}
          disabled={isDefaultSettings(settings)}
          onClick={resetSettings}
        />
      </Flex>
    </Stack>
  )
}

/** A control's heading, 13px bold, underlined with dots: its help is its own tooltip (#308, D97). */
function Label({help, children}: {help: string; children: string}) {
  return (
    <Heading as="h3" size={0}>
      <InfoLabel help={help}>{children}</InfoLabel>
    </Heading>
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

/**
 * A count with − and + either side of its value, as Figma draws the min and max.
 * In a narrow pane, which a phone's always is, − and + are 25px targets (D104).
 */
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
  const narrow = useContext(NarrowPaneContext)
  const padding = narrow ? 2 : 1
  return (
    <Flex
      align="center"
      gap={2}
      role="group"
      aria-label={label}
      // The bigger target's extra 4px, so − keeps its place under the heading.
      style={narrow ? {marginLeft: -4} : undefined}
    >
      <Button
        mode="bleed"
        icon={RemoveCircleIcon}
        padding={padding}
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
        padding={padding}
        aria-label={`More: ${label}`}
        disabled={disabled || value >= highest}
        onClick={() => onChange(value + 1)}
      />
    </Flex>
  )
}

/**
 * One of the Tag overview's cards: its title in 10px semibold, its counts below.
 * In a narrow pane the cards stack, and their counts share three columns (D104).
 */
function Counts({
  title,
  counts,
  spread = true,
}: {
  title: string
  counts: readonly [string, number][]
  spread?: boolean
}) {
  const narrow = useContext(NarrowPaneContext)
  return (
    <Card
      border
      radius={2}
      padding={3}
      flex={spread && !narrow ? 1 : undefined}
      data-testid={`counts-${title}`}
    >
      <Stack gap={3}>
        <Text size={0} weight="semibold" muted>
          {title}
        </Text>
        <Flex gap={narrow ? 3 : 5} justify={spread && !narrow ? 'space-between' : 'flex-start'}>
          {counts.map(([label, n]) => (
            <Stack
              key={label}
              gap={3}
              style={narrow ? {width: 'calc((100% - 24px) / 3)'} : undefined}
            >
              <Text size={0} muted>
                {label}
              </Text>
              <Text size={2} weight="semibold">
                {formatCount(n)}
              </Text>
            </Stack>
          ))}
        </Flex>
      </Stack>
    </Card>
  )
}
