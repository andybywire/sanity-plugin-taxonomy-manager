import {Box, Flex, Stack, Text} from '@sanity/ui'
import {useEffect, useState} from 'react'
import {useCurrentLocale} from 'sanity'

import {versionDate, type VersionStatusLine} from '../../core/versionStatus'

import {ConceptStatusMarkers} from './ConceptStatusMarkers'

/**
 * #### Version Status Tooltip
 * What the Tree View says over a concept: one line per version — published,
 * draft, and each release — each with its marker. The same tooltip Studio's
 * document lists show over their own markers, so the glyphs beside a row are
 * explained the way an editor has already learned them.
 *
 * Laid out as Studio lays out `DocumentVersionsStatus`: a medium title over a
 * muted dated line, the marker to the right, `paddingY={2}` a line, inside the
 * `padding={2}` its tooltip has. The date is phrased by `core/versionStatus`
 * in Studio's own locale, against the moment the tooltip is shown. A release
 * title Studio would cut carries the whole of it in its `title` attribute, as
 * Studio's does.
 */
export function VersionStatusTooltip({lines}: {lines: readonly VersionStatusLine[]}) {
  const {id: locale} = useCurrentLocale()
  const now = useShownAt()

  return (
    <Box padding={2}>
      <Stack gap={1}>
        {lines.map((line) => (
          <Flex
            key={line.key}
            data-testid="version-status"
            gap={2}
            justify="space-between"
            paddingY={2}
          >
            <Stack gap={2}>
              <Text
                size={1}
                weight="medium"
                title={line.fullTitle === line.title ? undefined : line.fullTitle}
              >
                {line.title}
              </Text>
              {line.at && (
                <Text muted size={1}>
                  {`${line.verb} ${versionDate(line.at, now, locale)}`}
                </Text>
              )}
            </Stack>
            <Box paddingRight={2}>
              <ConceptStatusMarkers markers={[line.marker]} />
            </Box>
          </Flex>
        ))}
      </Stack>
    </Box>
  )
}

/**
 * The moment this was last shown.
 *
 * Not the moment it rendered. `@sanity/ui`'s Tooltip keeps its content in a
 * hidden React `<Activity>`, which is rendered ahead of time and kept between
 * openings without re-rendering — so a clock read during render is the moment
 * the tree loaded, and an edit made since would still say "just now". A hidden
 * Activity runs no effects and mounts them afresh each time it is shown, which
 * makes a mount effect exactly "each time the tooltip opens", however it was
 * opened: hover, focus, or a delay group.
 */
function useShownAt(): Date {
  const [shownAt, setShownAt] = useState(() => new Date())
  useEffect(() => {
    setShownAt(new Date())
  }, [])
  return shownAt
}
