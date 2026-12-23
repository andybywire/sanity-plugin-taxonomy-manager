import {LaunchIcon} from '@sanity/icons/Launch'
import {Button, Flex, Stack, Text, useClickOutsideEvent} from '@sanity/ui'
import {Popover} from '@sanity/ui/popover'
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react'

import type {HelpNote} from './HelpTip'

/** Figma's details box, 280px wide. */
const WIDTH = 280

/**
 * #### Details Popover
 * An icon that opens its details beside it on a click (#308, D97), from Figma's
 * "Info Box": a title with the icon at its end, the notes in muted text, and a
 * link if there's somewhere to go. For a status, a warning or an error, whose
 * text is worth selecting or acting on; a tip with nothing to act on is an
 * `InfoLabel`.
 *
 * It behaves as Vision's help for Perspectives does. The box takes the focus
 * when it opens; Escape closes it and gives the focus back to the icon, and a
 * click outside closes it. It's portaled to the page's end, where Tab would
 * leave the page, so a Tab past either end closes it, back at the icon.
 *
 * Its content is drawn only while it's open: `@sanity/ui`'s Popover hides
 * itself in jsdom, so tests go by presence.
 *
 * @param label - the button's name: what the icon stands for, such as
 *   "Concepts: Needs attention"
 * @param title - the box's title, and its name to a screen reader
 * @param color - the icon's color, when it says something. Muted otherwise.
 */
export function DetailsPopover({
  icon,
  label,
  title,
  notes,
  link,
  color = 'var(--card-muted-fg-color)',
}: {
  icon: ReactNode
  label: string
  title: string
  notes: readonly HelpNote[]
  link?: {href: string; text: string}
  color?: string
}) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const box = useRef<HTMLDivElement>(null)
  // `@sanity/ui`'s Text draws an icon in `--card-icon-color`, whatever the color around it.
  const colored: CSSProperties & Record<'--card-icon-color', string> = {'--card-icon-color': color}

  useClickOutsideEvent(open && (() => setOpen(false)), () => [trigger.current, box.current])

  /** Closed from the keyboard: back to the icon. */
  const leave = useCallback((event: KeyboardEvent) => {
    event.preventDefault()
    setOpen(false)
    trigger.current?.focus()
  }, [])
  const onKeyDown = (event: KeyboardEvent) => {
    if (!open) return
    if (event.key === 'Escape') leave(event)
    else if (event.key === 'Tab' && pastTheEnd(event, box.current)) leave(event)
  }

  return (
    <Popover
      open={open}
      content={
        open ? (
          <Details
            id={id}
            box={box}
            title={title}
            icon={icon}
            iconStyle={colored}
            link={link}
            onKeyDown={onKeyDown}
          >
            {notes.map((note) => (
              <Stack key={`${note.title ?? ''}\u0000${note.text}`} gap={2}>
                {note.title ? (
                  <Text size={1} weight="medium">
                    {note.title}
                  </Text>
                ) : null}
                <Text size={1} muted>
                  {note.text}
                </Text>
              </Stack>
            ))}
          </Details>
        ) : null
      }
      placement="right-start"
      fallbackPlacements={['left-start', 'bottom-end', 'bottom-start', 'top-end']}
      portal
      preventOverflow
      radius={3}
      shadow={2}
    >
      <Button
        ref={trigger}
        mode="bleed"
        fontSize={1}
        padding={2}
        // A 25px target that takes no more room than the icon's own trimmed box.
        style={{...colored, margin: -8}}
        icon={icon}
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}
        onKeyDown={(event) => {
          if (open && event.key === 'Escape') leave(event)
        }}
      />
    </Popover>
  )
}

/** The open box. It takes the focus as it's drawn. */
function Details({
  id,
  box,
  title,
  icon,
  iconStyle,
  link,
  onKeyDown,
  children,
}: {
  id: string
  box: RefObject<HTMLDivElement | null>
  title: string
  icon: ReactNode
  iconStyle: CSSProperties
  link?: {href: string; text: string}
  onKeyDown: (event: KeyboardEvent) => void
  children: ReactNode
}) {
  const titleId = useId()
  useEffect(() => {
    box.current?.focus({preventScroll: true})
  }, [box])
  return (
    <div
      ref={box}
      id={id}
      role="dialog"
      aria-labelledby={titleId}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      style={{width: WIDTH, boxSizing: 'border-box', outline: 'none'}}
    >
      <Stack gap={3} padding={3}>
        <Flex align="center" justify="space-between" gap={3}>
          <Text size={1} weight="medium" id={titleId}>
            {title}
          </Text>
          <Text size={1} aria-hidden style={iconStyle}>
            {icon}
          </Text>
        </Flex>
        {children}
        {link ? (
          <Flex align="center" gap={1}>
            <Text size={1} weight="medium">
              <a href={link.href} target="_blank" rel="noreferrer">
                {link.text}
              </a>
            </Text>
            <Text size={0} muted aria-hidden>
              <LaunchIcon />
            </Text>
          </Flex>
        ) : null}
      </Stack>
    </div>
  )
}

/** Whether this Tab would leave the box: off its last stop, or back off its first. */
function pastTheEnd(event: KeyboardEvent, box: HTMLElement | null): boolean {
  const stops = [...(box?.querySelectorAll<HTMLElement>('a[href], button') ?? [])]
  const at = stops.indexOf(event.target as HTMLElement)
  return event.shiftKey ? at <= 0 : at === stops.length - 1
}
