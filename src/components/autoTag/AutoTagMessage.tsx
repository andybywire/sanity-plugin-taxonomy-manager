import {ErrorOutlineIcon} from '@sanity/icons/ErrorOutline'
import {WarningOutlineIcon} from '@sanity/icons/WarningOutline'
import {Box, Card, Flex, Stack, Text} from '@sanity/ui'
import type {ReactNode} from 'react'

/**
 * - `info`: blue, no icon, as the panel's "Changes since last matching run".
 * - `off`: gray, `ErrorOutline`, as "AutoTag disabled".
 * - `caution`: yellow, `WarningOutline`, as "Document embedded whole".
 */
export type AutoTagMessageKind = 'info' | 'off' | 'caution'

const TONE = {info: 'primary', off: 'transparent', caution: 'caution'} as const
const ICON = {info: null, off: <ErrorOutlineIcon />, caution: <WarningOutlineIcon />}

/**
 * #### AutoTag Message
 * The panel's info and alert boxes, from the Figma pane (D30): a bordered
 * card, padding 3, its title in medium weight beside the kind's icon, and the
 * body below. With no title, the icon sits beside the body. The body is muted
 * except in a caution, where Figma keeps it in the card's own color.
 *
 * Icons render inside a `Text size={1}`, which is how the package's icons
 * take the 21px Figma draws them at.
 */
export function AutoTagMessage({
  kind,
  title,
  children,
}: {
  kind: AutoTagMessageKind
  title?: string
  children?: ReactNode
}) {
  const icon = ICON[kind]
  const muted = kind !== 'caution'
  return (
    <Card border radius={2} padding={3} tone={TONE[kind]}>
      {title ? (
        <Stack gap={3}>
          <Flex align="center" gap={1}>
            {icon ? <Text size={1}>{icon}</Text> : null}
            <Text size={1} weight="medium">
              {title}
            </Text>
          </Flex>
          {children ? <Box paddingX={icon ? 1 : 0}>{body(children, muted)}</Box> : null}
        </Stack>
      ) : (
        <Flex align="flex-start" gap={1}>
          {icon ? <Text size={1}>{icon}</Text> : null}
          <Box flex={1}>{body(children, muted)}</Box>
        </Flex>
      )}
    </Card>
  )
}

function body(children: ReactNode, muted: boolean) {
  if (typeof children !== 'string') return children
  return (
    <Text size={1} muted={muted}>
      {children}
    </Text>
  )
}

/**
 * #### Message List
 * A message's bulleted lines, as Figma's list in "Changes since last matching
 * run": a real list, each line a flex row with its own bullet, since
 * `@sanity/ui`'s `Text` is a block and would lose a list marker.
 */
export function MessageList({items}: {items: readonly string[]}) {
  return (
    <Stack as="ul" gap={2} paddingLeft={1} margin={0}>
      {items.map((item) => (
        <Flex as="li" key={item} gap={2}>
          <Text size={1} muted aria-hidden>
            •
          </Text>
          <Text size={1} muted>
            {item}
          </Text>
        </Flex>
      ))}
    </Stack>
  )
}
