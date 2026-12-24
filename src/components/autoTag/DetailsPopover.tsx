import {LaunchIcon} from '@sanity/icons/Launch'
import {Button, Flex, Stack, Text, useClickOutsideEvent, type Placement} from '@sanity/ui'
import {Popover} from '@sanity/ui/popover'
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type JSX,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react'

import {MessageList} from './AutoTagMessage'

/** Figma's details box, 280px wide. */
const WIDTH = 280

/** One message: its title with its icon at the end, its text, and a bulleted list. */
export type DetailsMessage = {
  icon: ReactNode
  /** The icon's color, when it says something. Muted otherwise. */
  color?: string
  title: string
  text?: string | null
  items?: readonly string[]
}

/** Where the box opens from its button, then where it goes with no room there. */
type Opens = 'beside' | 'below' | 'above'
const PLACEMENTS: Record<Opens, {placement: Placement; fallbackPlacements: Placement[]}> = {
  beside: {
    placement: 'right-start',
    fallbackPlacements: ['left-start', 'bottom-end', 'bottom-start', 'top-end'],
  },
  below: {
    placement: 'bottom-start',
    fallbackPlacements: ['bottom-end', 'top-start', 'top-end'],
  },
  above: {
    placement: 'top-start',
    fallbackPlacements: ['top-end', 'bottom-start', 'bottom-end'],
  },
}

type Link = {href: string; text: string}

/** What the element that opens the details takes: spread it on a button. */
export type DetailsTrigger = {
  ref: RefObject<HTMLButtonElement | null>
  'aria-haspopup': 'dialog'
  'aria-expanded': boolean
  'aria-controls': string | undefined
  onClick: () => void
  onKeyDown: (event: KeyboardEvent) => void
}

/** `@sanity/ui`'s Text draws an icon in `--card-icon-color`, whatever the color around it. */
export const iconColor = (
  color = 'var(--card-muted-fg-color)',
): CSSProperties & Record<'--card-icon-color', string> => ({'--card-icon-color': color})

/**
 * #### Details Popover
 * A button that opens its details by it on a click (#308, D97), from
 * Figma's "Info Box" and "Match Messages": one or more messages, and a link if
 * there's somewhere to go. For a status, a warning or an error, whose text is
 * worth selecting or acting on; a tip with nothing to act on is an `InfoLabel`.
 * What opens it is the caller's: one of Match's whole tiles, or an icon
 * ({@link DetailsIcon}).
 *
 * It behaves as Vision's help for Perspectives does. The box takes the focus
 * when it opens; Escape closes it and gives the focus back to its button, and a
 * click outside closes it. It's portaled to the page's end, where Tab would
 * leave the page, so a Tab past either end closes it, back at the button.
 *
 * Its content is drawn only while it's open: `@sanity/ui`'s Popover hides
 * itself in jsdom, so tests go by presence.
 *
 * @param label - the box's name to a screen reader: what the details are of
 * @param opens - beside its button; below it, as Vision's does, since Match's
 *   tiles sit in a row and a box to the side would cover the next one; or above
 *   it, at a dialog's foot, where it would cover the line it's about
 */
export function DetailsPopover({
  label,
  messages,
  link,
  opens = 'beside',
  children,
}: {
  label: string
  messages: readonly DetailsMessage[]
  link?: Link
  opens?: Opens
  children: (trigger: DetailsTrigger) => JSX.Element
}) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const box = useRef<HTMLDivElement>(null)

  useClickOutsideEvent(open && (() => setOpen(false)), () => [trigger.current, box.current])

  /**
   * Closed from the keyboard: back to its button. The key goes no further: by
   * the time a dialog behind it heard an Escape, on the window, the box would
   * be gone and the dialog would take it for its own.
   */
  const leave = useCallback((event: KeyboardEvent) => {
    event.preventDefault()
    event.stopPropagation()
    setOpen(false)
    trigger.current?.focus()
  }, [])

  return (
    <Popover
      open={open}
      content={
        open ? (
          <Details
            id={id}
            box={box}
            label={label}
            messages={messages}
            link={link}
            onKeyDown={(event) => {
              if (event.key === 'Escape') leave(event)
              else if (event.key === 'Tab' && pastTheEnd(event, box.current)) leave(event)
            }}
          />
        ) : null
      }
      {...PLACEMENTS[opens]}
      portal
      preventOverflow
      radius={3}
      shadow={2}
    >
      {children({
        ref: trigger,
        'aria-haspopup': 'dialog',
        'aria-expanded': open,
        'aria-controls': open ? id : undefined,
        onClick: () => setOpen(!open),
        onKeyDown: (event) => {
          if (open && event.key === 'Escape') leave(event)
        },
      })}
    </Popover>
  )
}

/**
 * #### Details Icon
 * A status icon that opens its details (#308, D97), as Tag's rows have.
 *
 * @param name - the button's name: the row and its status, such as "Article:
 *   can't be tagged"
 */
export function DetailsIcon({
  icon,
  color,
  name,
  ...details
}: {
  icon: ReactNode
  color?: string
  name: string
  label: string
  messages: readonly DetailsMessage[]
  link?: Link
}) {
  return (
    <DetailsPopover {...details}>
      {(trigger) => (
        <Button
          {...trigger}
          mode="bleed"
          fontSize={1}
          padding={2}
          // A 25px target that takes no more height than the icon's own trimmed box. At its right it
          // keeps the 21px icon's edge, so an icon ends a row where the text above it does (D97).
          style={{...iconColor(color), margin: '-8px -2px -8px -8px'}}
          icon={icon}
          aria-label={name}
        />
      )}
    </DetailsPopover>
  )
}

/** The open box. It takes the focus as it's drawn. */
function Details({
  id,
  box,
  label,
  messages,
  link,
  onKeyDown,
}: {
  id: string
  box: RefObject<HTMLDivElement | null>
  label: string
  messages: readonly DetailsMessage[]
  link?: Link
  onKeyDown: (event: KeyboardEvent) => void
}) {
  useEffect(() => {
    box.current?.focus({preventScroll: true})
  }, [box])
  return (
    <div
      ref={box}
      id={id}
      role="dialog"
      aria-label={label}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      style={{width: WIDTH, boxSizing: 'border-box', outline: 'none'}}
    >
      <Stack gap={4} padding={3}>
        {messages.map(({icon, color, title, text, items = []}) => (
          <Stack key={title} gap={3}>
            <Flex align="center" justify="space-between" gap={3}>
              <Text size={1} weight="medium">
                {title}
              </Text>
              <Text size={1} aria-hidden style={iconColor(color)}>
                {icon}
              </Text>
            </Flex>
            {text ? (
              <Text size={1} muted>
                {text}
              </Text>
            ) : null}
            {items.length > 0 ? <MessageList items={items} /> : null}
          </Stack>
        ))}
        {link ? (
          <Flex align="center" gap={2}>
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
