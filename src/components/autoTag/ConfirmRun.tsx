import {Button, Dialog, Flex, Stack, Text} from '@sanity/ui'

import {STUDIO_BUTTON} from './studioButton'

/**
 * #### Confirm Run
 * The confirmation before a run that won't evaluate every concept as it stands
 * (#289), saying what it leaves. Its cost is already in view, in the card
 * behind it (#312). Studio's own dialog: Figma has no frame for it.
 *
 * @param paragraphs - what to say, in order
 */
export function ConfirmRun({
  id,
  title,
  paragraphs,
  confirmText,
  canConfirm,
  onConfirm,
  onCancel,
}: {
  id: string
  title: string
  paragraphs: readonly string[]
  confirmText: string
  canConfirm: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  return (
    <Dialog
      id={id}
      header={title}
      onClose={onCancel}
      width={1}
      zOffset={900}
      footer={
        <Flex justify="flex-end" gap={2} padding={3}>
          <Button {...STUDIO_BUTTON} mode="ghost" text="Cancel" onClick={onCancel} />
          <Button
            {...STUDIO_BUTTON}
            tone="primary"
            text={confirmText}
            disabled={!canConfirm}
            onClick={onConfirm}
          />
        </Flex>
      }
    >
      <Stack gap={4} padding={4}>
        {paragraphs.map((paragraph) => (
          <Text key={paragraph} size={1}>
            {paragraph}
          </Text>
        ))}
      </Stack>
    </Dialog>
  )
}
