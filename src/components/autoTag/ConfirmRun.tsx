import {Button, Dialog, Flex, Stack, Text} from '@sanity/ui'

import type {RunPlan} from '../../core/autoTag/run'

import {CostNote} from './RunControls'
import {STUDIO_BUTTON} from './studioButton'

/**
 * #### Confirm Run
 * The one confirmation before a run that needs one (#286, #289): a
 * recalibration nobody advised, with its cost, and a run that won't evaluate
 * every concept as it stands, saying what it leaves. Both reasons share one
 * dialog, so two never stack. Studio's own dialog: Figma has no frame for it.
 *
 * @param paragraphs - what to say, in order
 * @param plan - the run's plan, to show its cost; omitted where the cost is
 *   already in view
 */
export function ConfirmRun({
  id,
  title,
  paragraphs,
  plan,
  confirmText,
  canConfirm,
  onConfirm,
  onCancel,
}: {
  id: string
  title: string
  paragraphs: readonly string[]
  plan?: RunPlan | null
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
        {plan ? <CostNote plan={plan} /> : null}
      </Stack>
    </Dialog>
  )
}
