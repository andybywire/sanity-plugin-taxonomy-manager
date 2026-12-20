import {Box, Button, Stack, Text} from '@sanity/ui'
import {Tooltip} from '@sanity/ui/tooltip'
import {useId, type ReactNode} from 'react'

/** A tooltip's paragraph: a title in medium weight, if it has one, over its text. */
export type HelpNote = {title?: string | null; text: string}

/**
 * #### Help Tip
 * An icon whose tooltip says more, reachable by keyboard and read by screen
 * readers (#295): a bleed button, so it takes focus, opens its tooltip on
 * focus as on hover, and is described by the tooltip's text.
 *
 * `@sanity/ui`'s Tooltip opens on its trigger's focus, so the trigger has to be
 * focusable; a bare icon never is. Nor does it tie its content to the trigger,
 * and its hidden content isn't reliably in the DOM when the trigger is: an
 * icon drawn after the panel's reads arrive had none (#295). So the button
 * names a hidden element of its own with `aria-describedby`, the notes as one
 * line, "Title: text". A description may come from a hidden element it names.
 * The button's padding gives a 25px target; a negative margin of the same
 * keeps the row the icon's height.
 *
 * @param label - the button's name: what the icon stands for, such as "About
 *   Precision" or "Article: can't be tagged"
 * @param color - the icon's color, when it says something: the caution yellow
 *   of a warning. Muted otherwise.
 */
export function HelpTip({
  icon,
  label,
  notes,
  color,
  'data-testid': testId,
}: {
  icon: ReactNode
  label: string
  notes: readonly HelpNote[]
  color?: string
  'data-testid'?: string
}) {
  const id = useId()
  const description = notes
    .map((note) => (note.title ? `${note.title}: ${note.text}` : note.text))
    .join(' ')
  return (
    <>
      <Tooltip
        content={
          <Stack gap={3} padding={2} style={{maxWidth: 320}}>
            {notes.map((note) => (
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
        <Button
          mode="bleed"
          padding={1}
          style={{margin: -4}}
          aria-label={label}
          aria-describedby={id}
          data-testid={testId}
          icon={
            <Box as="span" style={{color: color ?? 'var(--card-muted-fg-color)', display: 'flex'}}>
              {icon}
            </Box>
          }
        />
      </Tooltip>
      <span id={id} hidden>
        {description}
      </span>
    </>
  )
}
