import {useTheme_v2} from '@sanity/ui'
import type {CSSProperties} from 'react'

import type {VersionMarker} from '../../core/publicationStatus'
import {releaseTone, type ReleaseType} from '../../core/releases'

/**
 * The `top concept` / `orphan` chip on a current row.
 *
 * A blue off the row's own fill, which is the shape of Studio's answer but not
 * its values: Studio's `selectable…selected.badge.default` measures
 * **2.20:1** between chip and text, so it fails AA outright and is the reason
 * that chip is hard to read in light mode.
 *
 * The chip's text is the row's own `fg`, so it matches the label beside it.
 * Each ground is then a shade of the fill's hue, fixed by two numbers:
 *
 * 1. **AA (4.5:1) against that text.** The chip is 10px, well under the
 *    large-text threshold.
 * 2. **A step against the row that reads without shouting.** There is no
 *    formula for this one. The chip on an ordinary row measures **1.16:1**
 *    against its own and was the starting reference, but the light ground was
 *    found by walking the lightness up a notch at a time until it broke, and
 *    then back: 1.16 and 1.32 too quiet, 1.43 right, **1.49 too much**. The
 *    dark ground sat correctly at the ordinary level first time.
 *
 * - light, white text: `#2D48FB` — 6.12:1 on the text, **1.43:1** on the row
 *   - #324CFB bg is also a slightly toned down possibility if "less" is ever
 *     needed in the future.
 * - dark, near-black text: `#98AAE1` — 8.43:1 on the text, **1.19:1** on the row
 *
 * Each notch is a step in lightness alone. Hue and saturation stay at the
 * row's, which is what keeps the chip reading as the row's own color, and it
 * means a future adjustment is one value moved along the same line.
 *
 * **The two schemes do not share a recipe, and copying one to the other is
 * what made light mode look dirty.** White text forces the light ground
 * *below* the row's luminance, and a blue that is both darker and less
 * saturated than a vivid ground reads as mud. So the light chip keeps the
 * row's own saturation and takes its whole step from lightness: same hue,
 * same chroma, a shade deeper, which reads as the row's color rather than a
 * grayed version of it. The dark ground sits *above* its row instead, where
 * desaturating lands on a pastel and stays clean — so that one is held at 55%.
 *
 * Going lighter in light mode would fix the mud the same way, and is not
 * available: the row already sits at the AA threshold for white text, so
 * anything lighter fails.
 */
const CHIP_GROUND_UNDER_LIGHT_TEXT = '#2D48FB'
const CHIP_GROUND_UNDER_DARK_TEXT = '#98aae1'

/**
 * WCAG relative luminance of a `#rrggbb` color: whether the current row's
 * foreground is the light one or the dark one, and how `MatchChip` tells which
 * text reads better.
 */
export function relativeLuminance(hex: string): number {
  const h = hex.replace('#', '')
  const channels = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Where each piece of the selected treatment goes. */
export type SelectedStyle = {
  /** On the button: the fill, or nothing when the row is not selected. */
  button: CSSProperties | undefined
  /** On the label's `Text`: the paired foreground. */
  label: CSSProperties
  /** On every chip in the row — `top concept`, `orphan`. */
  chip: CSSProperties
  /** For `ConceptStatusMarkers`: the selected state's own badge palette. */
  markers: Record<VersionMarker, string> | undefined
}

/**
 * #### Selected Style
 * Studio's current-item treatment — a solid blue fill — for a concept row, as
 * the pieces it has to be applied in. The Tree View uses it for the concept
 * whose pane is open, and the input tree for the terms the field holds.
 *
 * The colors come from `color.selectable`, the palette Studio styles those
 * items from. It carries both schemes, so dark mode needs no second set of
 * values. `@sanity/ui` applies `selectable` only to a `Card` rendered as a
 * button or link, and to `MenuItem` and `TreeItem`. These rows are bleed
 * `Button`s, which draw a selected state in their own pale pressed colors, so
 * the behavior is reproduced from the theme.
 *
 * - **The fill is a background only, never a `boxShadow`.** `@sanity/ui`
 *   draws the focus ring with one, and an inline shadow would override it and
 *   leave a keyboard user unable to see where they are.
 * - **The label takes the palette's paired `fg` itself.** `Text` declares its
 *   own color, so the fill alone would leave dark text on a solid blue — the
 *   same reason `ConceptStatusMarkers` puts its dot colors on the glyph rather
 *   than on an ancestor.
 * - **The chips set `--card-fg-color`, not just `color`.** `Badge` wraps its
 *   children in a `Text` declaring `color: var(--card-fg-color)`, so a `color`
 *   on the Badge is overridden before it reaches the glyph, and the chip's text
 *   stayed muted on a current row. Custom properties inherit, so the variable
 *   reaches the inner `Text`. The plain `color` is kept beside it for the day
 *   Badge stops nesting one.
 * - **The publication dots keep two distinct colors.** The state carries its
 *   own badge palette for exactly this — cyan and pink in light, deep teal and
 *   olive in dark — because the ring and the dot mean different things and a
 *   single foreground would merge them. Draft is caution and published is
 *   positive, as in `MARKER_STYLE`, read from the selected state instead of the
 *   enabled card. A release's glyph takes its tone's *icon* color from the
 *   same palette, as `MARKER_STYLE` takes it from the card.
 */
export function useSelectedStyle(selected: boolean): SelectedStyle {
  const {color} = useTheme_v2()
  const colors = selected ? color.selectable?.default?.selected : undefined

  if (!colors) {
    return {button: undefined, label: {}, chip: {flexShrink: 0}, markers: undefined}
  }

  // A release's type badges in one of these three tones (`releaseTone`).
  const releaseIcon = (releaseType: ReleaseType) => colors.badge[releaseTone(releaseType)].icon

  return {
    button: {backgroundColor: colors.bg},
    label: {color: colors.fg},
    chip: {
      flexShrink: 0,
      backgroundColor:
        relativeLuminance(colors.fg) > 0.5
          ? CHIP_GROUND_UNDER_LIGHT_TEXT
          : CHIP_GROUND_UNDER_DARK_TEXT,
      color: colors.fg,
      '--card-fg-color': colors.fg,
    } as CSSProperties,
    markers: {
      draft: colors.badge.caution.dot,
      published: colors.badge.positive.dot,
      asap: releaseIcon('asap'),
      scheduled: releaseIcon('scheduled'),
      undecided: releaseIcon('undecided'),
    },
  }
}
