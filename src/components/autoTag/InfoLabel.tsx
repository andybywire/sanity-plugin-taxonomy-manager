import {Box, Text} from '@sanity/ui'
import {Tooltip} from '@sanity/ui/tooltip'
import {useId, type CSSProperties} from 'react'

/** Vision's own dotted labels: 60% of the text's color, 3px below its baseline. */
const DOTTED: CSSProperties = {
  textDecoration: 'underline dotted',
  textDecorationColor: 'color-mix(in srgb, currentColor 60%, transparent)',
  textUnderlineOffset: 3,
  cursor: 'help',
  // The browser's own ring, on a keyboard focus alone, in the theme's color.
  outlineColor: 'var(--card-focus-ring-color)',
  outlineOffset: 2,
}

/** A button that looks like the text it's drawn in. */
const PLAIN_BUTTON: CSSProperties = {
  appearance: 'none',
  margin: 0,
  padding: 0,
  border: 0,
  background: 'none',
  color: 'inherit',
  font: 'inherit',
  letterSpacing: 'inherit',
  textAlign: 'inherit',
}

/**
 * #### Info Label
 * A label whose tip has nothing to act on (#308, D97, Andy): underlined with
 * dots, as Sanity's Vision draws its own, with a "?" cursor, and its tooltip on
 * hover. It takes the type and color of the `Heading` or `Text` it's in. A
 * warning, or a tip with a link or an action, keeps an icon instead
 * (`DetailsPopover`).
 *
 * - **It takes the keyboard's focus,** which opens the tooltip as a hover does,
 *   and names a hidden element with its help, since `@sanity/ui`'s Tooltip
 *   doesn't tie its content to its trigger (`HelpTip`, D77).
 * - **`htmlFor`** makes it the label of a control: a click still reaches the
 *   control, and its own stop in the tab order shows the help.
 */
export function InfoLabel({
  help,
  htmlFor,
  children,
}: {
  help: string
  /** The id of the control it labels, if it labels one. */
  htmlFor?: string
  children: string
}) {
  const id = useId()
  return (
    <>
      <Tooltip
        content={
          <Box padding={2} style={{maxWidth: 320}}>
            <Text size={1}>{help}</Text>
          </Box>
        }
        placement="top"
        portal
      >
        {htmlFor ? (
          <label htmlFor={htmlFor} tabIndex={0} aria-describedby={id} style={DOTTED}>
            {children}
          </label>
        ) : (
          <button type="button" aria-describedby={id} style={{...PLAIN_BUTTON, ...DOTTED}}>
            {children}
          </button>
        )}
      </Tooltip>
      <span id={id} hidden>
        {help}
      </span>
    </>
  )
}
