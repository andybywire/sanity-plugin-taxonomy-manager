import {Stack, Text} from '@sanity/ui'
import {Tooltip} from '@sanity/ui/tooltip'
import {useId, type CSSProperties} from 'react'

/** A tooltip's paragraph: a title in medium weight, if it has one, over its text. */
export type HelpNote = {title?: string | null; text: string}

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
 *   doesn't tie its content to its trigger (D77): several notes as one line,
 *   "Title: text".
 * - **`htmlFor`** makes it the label of a control: a click still reaches the
 *   control, and its own stop in the tab order shows the help.
 * - **`helpId`** names that hidden element, for a control to be described by it
 *   too.
 */
export function InfoLabel({
  help,
  htmlFor,
  helpId,
  children,
}: {
  help: string | readonly HelpNote[]
  /** The id of the control it labels, if it labels one. */
  htmlFor?: string
  helpId?: string
  children: string
}) {
  const ownId = useId()
  const id = helpId ?? ownId
  const notes = typeof help === 'string' ? [{text: help}] : help
  return (
    <>
      <Tooltip
        content={
          <Stack gap={3} padding={2} style={{maxWidth: 320}}>
            {notes.map((note: HelpNote) => (
              <Stack key={`${note.title ?? ''}\u0000${note.text}`} gap={2}>
                {note.title ? (
                  <Text size={1} weight="medium">
                    {note.title}
                  </Text>
                ) : null}
                <Text size={1}>{note.text}</Text>
              </Stack>
            ))}
          </Stack>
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
        {notes
          .map((note: HelpNote) => (note.title ? `${note.title}: ${note.text}` : note.text))
          .join(' ')}
      </span>
    </>
  )
}
