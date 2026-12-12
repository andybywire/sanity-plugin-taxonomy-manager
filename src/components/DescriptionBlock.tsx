import {Stack, Text} from '@sanity/ui'

/**
 * #### Description Block
 * A titled paragraph below the scheme header, as the Figma panes draw it
 * (Tree View, Stats and AutoTag): its title in medium weight, the body muted,
 * both `Text size={1}`, 12px apart, with 8px above and below.
 *
 * Renders nothing without a body, so an empty block can't push a view's
 * content down in one tab and not another.
 */
export function DescriptionBlock({title, body}: {title: string; body?: string}) {
  if (!body) return null
  return (
    <Stack gap={3} paddingY={2}>
      <Text size={1} weight="medium">
        {title}
      </Text>
      <Text size={1} muted>
        {body}
      </Text>
    </Stack>
  )
}
