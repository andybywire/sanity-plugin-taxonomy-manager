import {LaunchIcon} from '@sanity/icons/Launch'
import {Flex, Text} from '@sanity/ui'

/**
 * #### Out Link
 * Figma's "Docs link": a link that leaves Studio, in its own tab, with the icon
 * that says so. For AutoTag's docs (`core/autoTag/docs`) and Sanity's.
 */
export function OutLink({
  href,
  text,
  muted = false,
}: {
  href: string
  text: string
  muted?: boolean
}) {
  return (
    <Flex align="center" gap={2}>
      <Text size={1} weight="medium">
        <a href={href} target="_blank" rel="noreferrer">
          {text}
        </a>
      </Text>
      <Text size={0} muted={muted} aria-hidden>
        <LaunchIcon />
      </Text>
    </Flex>
  )
}
