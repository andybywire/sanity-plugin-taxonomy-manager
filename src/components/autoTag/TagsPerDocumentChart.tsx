import {Box, Flex, Stack, Text, useRootTheme} from '@sanity/ui'
import {Tooltip} from '@sanity/ui/tooltip'
import {useContext, type CSSProperties} from 'react'

import {NarrowPaneContext} from '../../context'
import {countOf, formatCount} from '../../core/autoTag/count'
import type {DocumentStatus, TagOverview} from '../../core/autoTag/overview'

/**
 * The chart's series, bottom to top, as Andy's sketch stacks them. Unchanged
 * is the theme's neutral gray, recessive; Gains is the design system's chart
 * blue, `#2A78D6`; Loses is the theme's orange, `#fa6412`, as the panel's
 * other removals. Blue and orange were run through the dataviz validator in
 * light and dark (#288): every check passes, worst CVD ΔE 26.8.
 */
const SERIES: readonly {status: DocumentStatus; label: string; color: string | null}[] = [
  {status: 'unchanged', label: 'Unchanged', color: null},
  {status: 'gains', label: 'Gains tags', color: '#2A78D6'},
  {status: 'loses', label: 'Loses a tag', color: '#fa6412'},
]

/**
 * The axes' titles (Andy, 2026-12-19, D81), in the axes' muted ink: a column counts
 * documents, and sits at the tags a document holds after staging, summed across its fields.
 */
const Y_AXIS_TITLE = 'Documents'
const X_AXIS_TITLE = 'Tags after staging'

/**
 * The y-axis's tick column (Andy, 2026-12-19): 20px, which holds three digits and keeps the
 * axis title beside its ticks, widening only for a top tick of four digits and its comma, or
 * more, which would otherwise run into the title.
 */
export const tickWidth = (top: number) => (top < 1000 ? 20 : top < 10_000 ? 30 : 36)

/** Short enough that the controls and the chart share a laptop screen (Andy, 2026-12-18). */
const PLOT_HEIGHT = 120
const COLUMN_WIDTH = 24
/** The surface gap between stacked segments (dataviz: 2px). */
const GAP = 2

/** One column: its label, and its documents by status. */
export type Bucket = {label: string; counts: Record<DocumentStatus, number>}

/**
 * #### Buckets
 * Tags per document in columns from 0 to the max, then one for more than the
 * max (#288): with a max of 5, Figma's 0 to 5 and "6+". A document's tags are
 * summed across its fields (D48), so some can pass the max.
 */
export function buckets(tagsPerDocument: TagOverview['tagsPerDocument'], max: number): Bucket[] {
  const empty = (): Record<DocumentStatus, number> => ({unchanged: 0, gains: 0, loses: 0})
  const columns: Bucket[] = Array.from({length: max + 2}, (_, i) => ({
    label: i <= max ? String(i) : `${max + 1}+`,
    counts: empty(),
  }))
  tagsPerDocument.forEach((counts, tags) => {
    const column = columns[Math.min(tags, max + 1)]
    for (const {status} of SERIES) column.counts[status] += counts[status]
  })
  return columns
}

const total = (counts: Record<DocumentStatus, number>) =>
  counts.unchanged + counts.gains + counts.loses

/** A clean top for the y-axis, and its step: 1, 2 or 5 times a power of ten, three steps up. */
function scale(most: number): {top: number; step: number} {
  if (most <= 3) return {top: 3, step: 1}
  const rough = most / 3
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 5, 10].map((m) => m * power).find((s) => s >= rough) ?? 10 * power
  return {top: step * Math.ceil(most / step), step}
}

/**
 * #### Tags Per Document Chart
 * How many tags each document holds after staging, by whether it changes
 * (#288): stacked columns, Unchanged, Gains tags and Loses a tag, from Andy's
 * sketch in "Auto Tag — New Use, Happy Path 3". To the dataviz skill's marks:
 * columns 24px wide, a 4px rounded top and a square base, a 2px gap between
 * segments, the total on each column's cap, hairline gridlines in the border
 * color, a legend above, titles on both axes (D81), a tooltip on each column,
 * and the numbers in a table for screen readers. In a narrow pane its totals are
 * 10px, and a column gives up width to keep its gap from the next (D104).
 */
export function TagsPerDocumentChart({
  tagsPerDocument,
  max,
}: {
  tagsPerDocument: TagOverview['tagsPerDocument']
  max: number
}) {
  const {theme, scheme} = useRootTheme()
  const gray = theme.v2?.color[scheme].default.avatar.gray.bg ?? '#727892'
  const colorOf = (series: (typeof SERIES)[number]) => series.color ?? gray
  const columns = buckets(tagsPerDocument, max)
  const {top, step} = scale(columns.reduce((most, c) => Math.max(most, total(c.counts)), 0))
  const ticks = Array.from({length: top / step + 1}, (_, i) => i * step)
  const px = (n: number) => (n / top) * PLOT_HEIGHT

  return (
    <Stack gap={3} data-testid="tags-per-document">
      <Flex gap={3} wrap="wrap" aria-hidden>
        {SERIES.map((series) => (
          <Flex key={series.status} align="center" gap={2}>
            <span style={{width: 10, height: 10, borderRadius: 2, background: colorOf(series)}} />
            <Text size={1} muted>
              {series.label}
            </Text>
          </Flex>
        ))}
      </Flex>
      <Flex gap={2} aria-hidden>
        {/* The y-axis title, set vertically beside its ticks (D81). */}
        <Box style={{position: 'relative', width: 13, height: PLOT_HEIGHT, marginTop: 23}}>
          <Box
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              transform: 'translate(-50%, -50%) rotate(-90deg)',
              whiteSpace: 'nowrap',
            }}
          >
            <Text size={0} muted>
              {Y_AXIS_TITLE}
            </Text>
          </Box>
        </Box>
        {/* The y-axis: its ticks, beside the plot. */}
        <Box
          style={{position: 'relative', width: tickWidth(top), height: PLOT_HEIGHT, marginTop: 23}}
        >
          {ticks.map((tick) => (
            <Box key={tick} style={{position: 'absolute', right: 0, bottom: px(tick) - 7}}>
              <Text size={0} muted align="right">
                {formatCount(tick)}
              </Text>
            </Box>
          ))}
        </Box>
        <Stack flex={1} gap={2}>
          <Box style={{position: 'relative', height: PLOT_HEIGHT + 23}}>
            {ticks.map((tick) => (
              <div
                key={tick}
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: px(tick),
                  height: 1,
                  background: 'var(--card-border-color)',
                }}
              />
            ))}
            <Flex style={{position: 'absolute', inset: 0}} align="flex-end">
              {columns.map((column) => (
                <Column key={column.label} column={column} px={px} colorOf={colorOf} max={max} />
              ))}
            </Flex>
          </Box>
          <Flex>
            {columns.map((column) => (
              <Box key={column.label} flex={1}>
                <Text size={1} muted align="center">
                  {column.label}
                </Text>
              </Box>
            ))}
          </Flex>
          {/* The x-axis title, centered under the columns (D81). */}
          <Box paddingTop={1}>
            <Text size={0} muted align="center">
              {X_AXIS_TITLE}
            </Text>
          </Box>
        </Stack>
      </Flex>
      <table style={VISUALLY_HIDDEN}>
        <caption>Documents by the tags they hold after staging</caption>
        <thead>
          <tr>
            <th scope="col">Tags</th>
            {SERIES.map((series) => (
              <th key={series.status} scope="col">
                {series.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {columns.map((column) => (
            <tr key={column.label}>
              <th scope="row">{column.label}</th>
              {SERIES.map((series) => (
                <td key={series.status}>{column.counts[series.status]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Stack>
  )
}

/** One column: its segments bottom to top, a gap between each, its total on the cap. */
function Column({
  column,
  px,
  colorOf,
  max,
}: {
  column: Bucket
  px: (n: number) => number
  colorOf: (series: (typeof SERIES)[number]) => string
  max: number
}) {
  const narrow = useContext(NarrowPaneContext)
  const sum = total(column.counts)
  const shown = SERIES.filter((series) => column.counts[series.status] > 0)
  const tags =
    column.label === `${max + 1}+`
      ? `more than ${max} tags`
      : countOf(Number(column.label), 'tag', 'tags')
  return (
    <Flex flex={1} justify="center" style={{height: '100%'}}>
      <Tooltip
        content={
          <Stack gap={2} padding={2}>
            <Text size={1} weight="medium">
              {`${countOf(sum, 'document', 'documents')} with ${tags}`}
            </Text>
            {SERIES.map((series) => (
              <Text key={series.status} size={1} muted>
                {`${series.label}: ${formatCount(column.counts[series.status])}`}
              </Text>
            ))}
          </Stack>
        }
        placement="top"
        portal
      >
        {/* The hit target is the whole column band, bigger than its bar. */}
        <Flex
          direction="column"
          justify="flex-end"
          align="center"
          style={{height: '100%', width: 40, maxWidth: '100%'}}
        >
          {sum > 0 ? (
            <Box paddingBottom={1}>
              <Text size={narrow ? 0 : 1} align="center">
                {formatCount(sum)}
              </Text>
            </Box>
          ) : null}
          <Flex
            direction="column-reverse"
            style={{width: COLUMN_WIDTH, maxWidth: 'calc(100% - 4px)'}}
          >
            {shown.map((series, i) => {
              const last = i === shown.length - 1
              return (
                <div
                  key={series.status}
                  data-series={series.status}
                  style={{
                    height: Math.max(1, px(column.counts[series.status]) - (last ? 0 : GAP)),
                    marginTop: last ? 0 : GAP,
                    background: colorOf(series),
                    borderRadius: last ? '4px 4px 0 0' : 0,
                  }}
                />
              )
            })}
          </Flex>
        </Flex>
      </Tooltip>
    </Flex>
  )
}

/** Hidden from sight, read by screen readers: the charts' tables. */
export const VISUALLY_HIDDEN: CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
  border: 0,
}
