import {LaunchIcon} from '@sanity/icons/Launch'
import {ResetIcon} from '@sanity/icons/Reset'
import {Box, Button, Dialog, Flex, Stack, Text} from '@sanity/ui'
import {useState} from 'react'
import {useWorkspace} from 'sanity'

import {releaseHref, type OpenStaged} from '../../core/autoTag/staged'
import type {useAutoTagPanel} from '../../hooks/useAutoTagPanel'
import {STUDIO_BUTTON} from './studioButton'

type Panel = ReturnType<typeof useAutoTagPanel>

/** The confirmation's wording (#300, D90), as `notices-and-alerts.md` has it. */
export const CLEAR_CONFIRM = {
  title: 'Clear staged documents?',
  text: (title: string) =>
    `This archives and deletes “${title}”, with every document staged in it, including any that others have added. Published documents aren’t affected.`,
  confirm: 'Clear staged documents',
} as const

/**
 * #### Release Actions
 * Where staging goes to a release, while the release AutoTag staged into is
 * open (#300, D36, D76, D90): its name, then "Clear staged documents" and
 * "Open release" in the stage button's place. No drafts list: the release
 * lists its own documents (D76). Clear is confirmed, then archives and deletes
 * the release; it's off for a release that's no longer active, which Studio
 * clears. Open release goes to it in Studio's releases tool.
 */
export function ReleaseActions({panel, release}: {panel: Panel; release: OpenStaged}) {
  const {basePath} = useWorkspace()
  const [asking, setAsking] = useState(false)
  const [clearing, setClearing] = useState(false)
  const title = release.title ?? 'Untitled release'
  const clear = async () => {
    setAsking(false)
    setClearing(true)
    try {
      await panel.clearStaged()
    } finally {
      setClearing(false)
    }
  }

  return (
    <Stack gap={4} data-testid="release-actions">
      <Text size={1} muted>
        {`Documents are staged in “${title}”.`}
      </Text>
      <Flex align="center" justify="space-between" gap={4} wrap="wrap">
        <Button
          mode="bleed"
          tone="critical"
          {...STUDIO_BUTTON}
          icon={ResetIcon}
          text="Clear staged documents"
          disabled={clearing || !release.clearable}
          onClick={() => setAsking(true)}
        />
        <Button
          as="a"
          href={releaseHref(basePath, release.release)}
          {...STUDIO_BUTTON}
          iconRight={LaunchIcon}
          text="Open release"
          // At the right on a line of its own too, where the two don't fit on one (D106).
          style={{marginLeft: 'auto'}}
        />
      </Flex>
      {asking ? (
        <Dialog
          id="autotag-release-confirm"
          header={CLEAR_CONFIRM.title}
          onClose={() => setAsking(false)}
          width={1}
          zOffset={900}
          footer={
            <Flex justify="flex-end" gap={2} padding={3}>
              <Button
                {...STUDIO_BUTTON}
                mode="ghost"
                text="Cancel"
                onClick={() => setAsking(false)}
              />
              <Button
                {...STUDIO_BUTTON}
                tone="critical"
                text={CLEAR_CONFIRM.confirm}
                onClick={() => void clear()}
              />
            </Flex>
          }
        >
          <Box padding={4}>
            <Text size={1}>{CLEAR_CONFIRM.text(title)}</Text>
          </Box>
        </Dialog>
      ) : null}
    </Stack>
  )
}
