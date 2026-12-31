import {Badge, useTheme_v2} from '@sanity/ui'
import type {CSSProperties} from 'react'

import {CHIP_TEXT, type MatchChip as Chip} from '../../core/autoTag/matchChips'

import {relativeLuminance} from './useSelectedStyle'

/** WCAG contrast between two `#rrggbb` colors. */
function contrast(a: string, b: string): number {
  const [light, dark] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

/**
 * #### Match Chip
 * How well a concept matches the document, or that it needs review (#305), at the
 * right end of its row (D98). The row's tooltip explains it (`CHIP_TIPS`).
 *
 * - **The colors are its own, on a selected row too,** as Figma has them, so
 *   they're read from the theme. The row's button redefines the `--card-*`
 *   variables a `Badge` would take them from, for its hovered and pressed states.
 * - **A strong match's text is whichever of two greens reads better.** Figma's,
 *   the positive card's text, is 5.6:1 on the fill in the light scheme and 1.2:1
 *   in the dark one; the positive button's own text is 2.6:1 and 12.9:1.
 * - **Hidden from screen readers.** Inside the row's button it would become part
 *   of the button's name, so the row describes its button with it instead
 *   (`ConceptSelectLink`).
 *
 * @param under - drawn under its concept's name, in a narrow dialog (D107), rather
 *   than at the row's end
 */
export function MatchChip({chip, under = false}: {chip: Chip; under?: boolean}) {
  const {color} = useTheme_v2()
  const badge = color.badge.positive
  const strong = color.button.default.positive.enabled
  const deep = color.button.bleed.positive.hovered.fg
  const found = {bg: color.bg, fg: badge.fg, border: color.selectable.positive.hovered.border}
  const review = {bg: color.badge.caution.bg, fg: color.badge.caution.fg, border: null}
  const {bg, fg, border} = {
    strong: {
      bg: strong.bg,
      fg: contrast(deep, strong.bg) > contrast(strong.fg, strong.bg) ? deep : strong.fg,
      border: null,
    },
    good: {bg: badge.bg, fg: badge.fg, border: null},
    match: found,
    unranked: found,
    mixed: review,
    unscored: review,
  }[chip]
  return (
    <Badge
      fontSize={0}
      aria-hidden
      data-match-chip={chip}
      style={
        {
          flexShrink: 0,
          // To the right, and 2px over the label's box each way: 15px in 11, so a row is no
          // taller for having one, and nothing moves as matches arrive.
          margin: under ? 0 : '-2px 0 -2px auto',
          alignSelf: under ? 'flex-start' : undefined,
          backgroundColor: bg,
          // `Badge` draws its text in this variable: see `useSelectedStyle`.
          '--card-fg-color': fg,
          // Inside the chip's own edge, so all of them are one size.
          boxShadow: border ? `inset 0 0 0 1px ${border}` : undefined,
        } as CSSProperties
      }
    >
      {CHIP_TEXT[chip]}
    </Badge>
  )
}
