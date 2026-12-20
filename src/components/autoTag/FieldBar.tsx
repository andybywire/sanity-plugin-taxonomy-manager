import {Box, Flex, Stack, Text, useRootTheme} from '@sanity/ui'
import {Tooltip} from '@sanity/ui/tooltip'
import type {CSSProperties} from 'react'

import type {FieldSummary, Part} from '../../core/autoTag/overview'
import {PARTS} from '../../core/autoTag/overview'
import {barSegments, barTicks, summaryLines} from '../../core/autoTag/tagRows'

import {VISUALLY_HIDDEN} from './TagsPerDocumentChart'

/**
 * Each part's label and color (#295). Kept is the theme's neutral gray, as 2.
 * Tune's Unchanged; Removed the theme's orange, as its Loses. New strong, good
 * and next best are a blue ramp, dark to light by strength: steps 550, 400 and
 * 250 of the dataviz skill's sequential blue, which pass its ordinal checks on
 * white and on Studio's dark `#13141b` (one hue, monotone lightness, the light
 * end 2.06:1 on white and the dark end 3.16:1 on dark). The light end is under
 * WCAG's 3:1 for graphics; the same numbers are in the summary and the table.
 */
export const BAR_PARTS: Readonly<Record<Part, {label: string; color: string | null}>> = {
  removed: {label: 'Removed', color: '#fa6412'},
  kept: {label: 'Kept', color: null},
  strong: {label: 'New strong', color: '#1b64be'},
  good: {label: 'New good', color: '#338ced'},
  nextBest: {label: 'New next best', color: '#84b9f3'},
}

/**
 * The scale every bar in 3. Tag shares (D77, D78): the tags it keeps left of 0,
 * and its span in tags, from there to the largest cap among them. Each bar
 * places its pieces as a share of the row's width, so the widest fills the row
 * and the others end short of it, on the same zero and the same width per tag.
 */
export type BarScale = {slots: number; span: number}

const HEIGHT = 14
/** Half of the dataviz skill's 2px surface gap, taken from each side of a piece. */
const HALF_GAP = 1
const RADIUS = 4

/** The theme's neutral gray, for Kept, as 2. Tune's chart takes it. */
export function useKeptGray(): string {
  const {theme, scheme} = useRootTheme()
  return theme.v2?.color[scheme].default.avatar.gray.bg ?? '#727892'
}

const decimals = (n: number) => (Math.round(n * 100) / 100).toString()

/**
 * #### Field Bar
 * A chosen field's tags after staging, per document, on one line (#295, Andy,
 * 2026-12-19): removed left of 0, then kept, new strong, good and next best,
 * an empty track out to the field's cap, and every whole-number tick. Every
 * bar in the section takes the same {@link BarScale}, so their zeros line up,
 * and the widest fills its row (Andy's review, D78).
 *
 * To the dataviz skill's marks: a 2px surface gap between pieces, the bar's
 * outer ends rounded, a tooltip on each part, and the numbers in a table for
 * screen readers, since the legend is hidden from them. Beneath it, the
 * summary on one line where it fits, wrapping at the rule between its halves.
 */
export function FieldBar({
  summary,
  documentTitle,
  fieldTitle,
  scale,
}: {
  summary: FieldSummary
  documentTitle: string
  fieldTitle: string
  scale: BarScale
}) {
  const gray = useKeptGray()
  const colorOf = (part: Part) => BAR_PARTS[part].color ?? gray
  const {cap, averages, totals} = summary
  const {slots, span} = scale
  // Where a number of tags falls, as a percentage of the row.
  const x = (tags: number) => ((tags + slots) / span) * 100
  const segments = barSegments(averages)
  const end = segments.length > 0 ? Math.max(0, ...segments.map((s) => s.to)) : 0
  const removed = averages.removed
  // The pieces left to right: the track left of what's removed, the parts, the track past them.
  const pieces: {key: string; from: number; to: number; color: string; part?: Part}[] = [
    ...(removed < slots
      ? [{key: 'track-left', from: -slots, to: -removed, color: 'var(--card-muted-bg-color)'}]
      : []),
    ...segments.map((s) => ({
      key: s.part,
      from: s.from,
      to: s.to,
      color: colorOf(s.part),
      part: s.part,
    })),
    ...(end < cap
      ? [{key: 'track-right', from: end, to: cap, color: 'var(--card-muted-bg-color)'}]
      : []),
  ]
  const lines = summaryLines(summary)

  return (
    <Stack gap={2} data-testid={`bar-${summary.documentType}-${summary.field}`}>
      <Box style={{position: 'relative', height: HEIGHT}} aria-hidden>
        {pieces.map((piece, i) => {
          const style: CSSProperties = {
            position: 'absolute',
            left: `calc(${x(piece.from)}% + ${HALF_GAP}px)`,
            width: `max(1px, calc(${x(piece.to) - x(piece.from)}% - ${2 * HALF_GAP}px))`,
            top: 0,
            height: HEIGHT,
            background: piece.color,
            borderTopLeftRadius: i === 0 ? RADIUS : 0,
            borderBottomLeftRadius: i === 0 ? RADIUS : 0,
            borderTopRightRadius: i === pieces.length - 1 ? RADIUS : 0,
            borderBottomRightRadius: i === pieces.length - 1 ? RADIUS : 0,
          }
          const {part} = piece
          if (!part) return <span key={piece.key} style={style} />
          return (
            <Tooltip
              key={piece.key}
              content={
                <Box padding={2}>
                  <Text size={1}>
                    {`${BAR_PARTS[part].label}: ${decimals(averages[part])} per document · ${totals[part]} in all`}
                  </Text>
                </Box>
              }
              placement="top"
              portal
            >
              <span style={style} />
            </Tooltip>
          )
        })}
      </Box>
      <Box
        style={{position: 'relative', height: 13}}
        aria-hidden
        data-testid={`ticks-${summary.documentType}-${summary.field}`}
      >
        {barTicks(slots, cap).map((tick) => (
          <Box
            key={tick}
            style={{position: 'absolute', left: `${x(tick)}%`, transform: 'translateX(-50%)'}}
          >
            <Text size={0} muted>
              {tick}
            </Text>
          </Box>
        ))}
      </Box>
      <Flex wrap="wrap" align="center" style={{columnGap: 10, rowGap: 4}} paddingTop={1}>
        <Text size={1} muted>
          {lines.tags}
        </Text>
        <span aria-hidden style={{width: 1, height: 12, background: 'var(--card-border-color)'}} />
        <Text size={1} muted>
          {lines.documents}
        </Text>
      </Flex>
      <table
        style={VISUALLY_HIDDEN}
        aria-label={`${documentTitle}, ${fieldTitle}: tags per document`}
      >
        <thead>
          <tr>
            <th scope="col">Part</th>
            <th scope="col">Per document</th>
            <th scope="col">In all</th>
          </tr>
        </thead>
        <tbody>
          {PARTS.map((part) => (
            <tr key={part}>
              <th scope="row">{BAR_PARTS[part].label}</th>
              <td>{decimals(averages[part])}</td>
              <td>{totals[part]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Stack>
  )
}
