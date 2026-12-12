import {Stack} from '@sanity/ui'

import type {TaxonomyPerspective} from '../../core/ports'
import {useAutoTagPanel} from '../../hooks/useAutoTagPanel'
import {DescriptionBlock} from '../DescriptionBlock'
import {LoadingBlock} from '../LoadingBlock'

import {AutoTagMessage} from './AutoTagMessage'
import {SelectDocuments} from './SelectDocuments'

/**
 * #### AutoTag Panel
 * The scheme panel's body (D30, D38): the Description Block, then its steps,
 * 52px apart as Figma spaces them. Step 1, Select Documents, so far; steps 2
 * and 3 follow in their own pieces.
 *
 * @param scheme - the scheme document's published id
 * @param schemeId - the scheme's `schemeId` field, which the fields' filters name
 * @param debounceMs - how long a selection change waits before it's prepared;
 *   tests pass a short one
 */
export function AutoTagPanel({
  scheme,
  schemeId,
  perspective,
  debounceMs,
}: {
  scheme: string
  schemeId: string
  perspective: TaxonomyPerspective
  debounceMs?: number
}) {
  const panel = useAutoTagPanel({scheme, schemeId, perspective, debounceMs})

  return (
    <Stack gap={5}>
      <DescriptionBlock
        title="AutoTag"
        body="Tag concepts in this scheme to selected documents using calibrated semantic matching based on dataset embeddings."
      />
      {panel.error ? (
        <AutoTagMessage kind="caution" title="AutoTag couldn’t read this scheme’s status">
          {panel.error instanceof Error ? panel.error.message : String(panel.error)}
        </AutoTagMessage>
      ) : panel.loading ? (
        <LoadingBlock label="Reading this scheme’s fields…" />
      ) : (
        <Stack gap={6}>
          <SelectDocuments panel={panel} />
        </Stack>
      )}
    </Stack>
  )
}
