import {DocumentIcon} from '@sanity/icons/Document'
import {Box, Flex, Stack, Text} from '@sanity/ui'
import {isValidElement, useEffect, useState, type ComponentType, type ReactNode} from 'react'
import {useDocumentPreviewStore, usePerspective} from 'sanity'

import {
  conceptUseRowText,
  conceptUseUnknownTypeText,
  type ConceptUsePreview,
} from '../core/conceptUse'
import type {SchemaType} from '../types'

const ICON_BOX = 33
/** Where a row's title starts: past its icon's box and the 8px gap after it. */
export const TITLE_INSET = ICON_BOX + 8

/**
 * #### Concept Use Row
 * One tagged resource in a concept's usage view: the type's icon beside the
 * title and subtitle its own preview prepares.
 *
 * Studio's `Preview` drew this until Studio 7 stopped publishing it. The
 * preview store is public in Studio 6 and 7, so the row subscribes to the
 * prepared preview there and draws it (#216). It is prepared in the selected
 * perspective, so a resource in a release or in draft reads as it stands
 * there. No thumbnails: the type's icon stands in for its preview's media.
 *
 * Without a `schemaType` — a resource of a type this Studio's schema doesn't
 * define — there is no preview to prepare, and the row shows the resource's
 * own title with the document icon and a note on its type (#229).
 */
export function ConceptUseRow({
  document,
  schemaType,
}: {
  document: {_id: string; _type: string; title?: string}
  schemaType?: SchemaType
}) {
  const previewStore = useDocumentPreviewStore()
  const {perspectiveStack} = usePerspective()
  const [preview, setPreview] = useState<ConceptUsePreview | null>()

  const {_id, _type} = document
  useEffect(() => {
    if (!schemaType) return undefined
    const subscription = previewStore
      .observeForPreview({_id, _type}, schemaType, {perspective: perspectiveStack})
      .subscribe(({snapshot}) => setPreview(snapshot ?? null))
    return () => subscription.unsubscribe()
  }, [previewStore, _id, _type, schemaType, perspectiveStack])

  // A type's title falls back to its name, as Studio fills it in.
  const {title, subtitle} = schemaType
    ? conceptUseRowText(preview, document.title, schemaType.title || schemaType.name)
    : conceptUseUnknownTypeText(document.title, _type)

  return (
    <Flex align="center" gap={2}>
      <Flex align="center" justify="center" flex="none" style={{width: ICON_BOX, height: ICON_BOX}}>
        <Text size={2}>
          <TypeIcon icon={schemaType?.icon} />
        </Text>
      </Flex>
      {/* Free to shrink, so a long title ends in an ellipsis in a narrow row, as in the
          Staging Preview (#297), rather than overflowing it. */}
      <Stack flex={1} gap={2} style={{minWidth: 0}}>
        <Text size={1} weight="medium" textOverflow="ellipsis">
          {title}
        </Text>
        {subtitle && (
          <Box>
            <Text muted size={1} textOverflow="ellipsis">
              {subtitle}
            </Text>
          </Box>
        )}
      </Stack>
    </Flex>
  )
}

/**
 * A schema type's `icon`, which a schema may give as a component or as an
 * element; the document icon for a type without one, as Studio falls back.
 */
function TypeIcon({icon}: {icon: ComponentType | ReactNode}) {
  if (isValidElement(icon)) return icon
  if (typeof icon === 'function' || (typeof icon === 'object' && icon !== null)) {
    const Icon = icon as ComponentType
    return <Icon />
  }
  return <DocumentIcon />
}
