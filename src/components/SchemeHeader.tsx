import type {Theme} from '@sanity/ui'
import {styled, css} from 'styled-components'

import {SCHEME_TYPE_TITLE} from '../schemeTypes'

/**
 * The text trim Studio's own `@sanity/ui` v5 (`ui5`) applies with `trim`:
 * zero-height pseudo-elements whose negative margins cut the line box to the
 * cap height, by a fixed `--trim` per size.
 */
const trimmed = css`
  margin: 0;
  &::before,
  &::after {
    content: '';
    display: block;
    width: 0;
    height: 0;
  }
  &::before {
    margin-bottom: var(--trim);
  }
  &::after {
    margin-top: var(--trim);
  }
`

const FONT_FAMILY =
  'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", "Liberation Sans", sans-serif'

/** Studio's `TitleContainer`: a column, 20px apart and 52px above the form. */
const Root = styled.div`
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  gap: var(--space-4, 20px);
  margin-bottom: var(--space-6, 52px);

  @supports not (container-type: inline-size) {
    display: none !important;
  }
`

/** The type: a muted size 1 `Text`, trimmed by 5px. */
const Label = styled.div`
  ${trimmed}
  --trim: -5px;
  font: var(--body-1, 400 13px/1.5 ${FONT_FAMILY});
  color: var(--foreground-low, var(--card-muted-fg-color));
`

/**
 * The title: a `Heading` with no size of its own, so it takes size 2's 6px
 * trim, set in the theme's heading size 4 (3 at 560px or less, 2 at 420px or
 * less) by container query, as Studio's `TitleContainer` sets it.
 */
const Title = styled.h2(({theme}) => {
  // The theme `@sanity/ui`'s provider gives styled-components, as Studio reads it.
  const sizes = (theme as Theme).sanity.fonts.heading.sizes
  const size = (n: number) => `
    font-size: ${sizes[n].fontSize}px;
    line-height: ${sizes[n].lineHeight}px;
  `
  return css`
    ${trimmed}
    --trim: -6px;
    font: var(--heading-2, 400 21px/1.25 ${FONT_FAMILY});
    font-weight: var(--bold, 700);
    color: var(--foreground-high, var(--card-fg-color));
    overflow-wrap: break-word;
    text-wrap: pretty;
    ${size(4)}

    @container (max-width: 560px) {
      ${size(3)}
    }
    @container (max-width: 420px) {
      ${size(2)}
    }

    &[data-untitled] {
      color: var(--foreground-low, var(--card-muted-fg-color));
    }
  `
})

/**
 * #### Scheme Header
 * The header the plugin's scheme views open with: the document type above the
 * scheme's title, drawn exactly as Studio's Editor draws its own, so moving
 * between Tree View, Stats, AutoTag and the Editor keeps the header still
 * (Andy, 2026-12-11).
 *
 * Studio draws its form header (`FormHeader`, in the structure tool's document
 * pane) with its own `@sanity/ui` v5, `ui5`, whose text is trimmed and sized
 * differently from the plugin's v4. Drawn with v4's `Text` and `Heading`, the
 * title sat about 4px higher than the Editor's. So this reproduces Studio's
 * CSS: the same fonts, trims, gap and margin, and the same container queries.
 * Colors and fonts read `ui5`'s variables, which Studio sets on `:root`. A
 * Studio from before `ui5` (before 6.20, at the latest) falls back to the v4
 * theme's colors, and its Editor header may then sit a pixel or two apart.
 *
 * Like Studio's, it hides itself in a browser without container queries.
 */
export function SchemeHeader({title}: {title?: string}) {
  return (
    <Root>
      <Label>{SCHEME_TYPE_TITLE}</Label>
      <Title data-untitled={title ? undefined : ''}>{title || 'Untitled'}</Title>
    </Root>
  )
}
