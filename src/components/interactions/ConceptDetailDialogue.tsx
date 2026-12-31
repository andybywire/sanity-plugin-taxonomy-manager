import {InfoOutlineIcon} from '@sanity/icons/InfoOutline'
import {Dialog, Box, Text, Stack, Label, Button} from '@sanity/ui'
import {Tooltip} from '@sanity/ui/tooltip'
import {useCallback, useState} from 'react'

import type {ChildConceptTerm, TopConceptTerm} from '../../types'

import {ConceptEditAction} from './ConceptEditAction'

const MessageHelper = ({title, message}: {title: string; message: string}) => {
  return (
    <Stack gap={2}>
      <Label size={1}>{title}</Label>
      <Text size={2} muted style={{whiteSpace: 'pre-wrap'}}>
        {message}
      </Text>
    </Stack>
  )
}

/**
 * #### Information Icon and Dialogue with Concept Details
 * - Affords Tree View access to Definition, Examples, and Scope Notes
 * - Holds its place, empty, when there are none: the row's chip and its pin or
 *   block sit beside it, and would move out of line with every other row's
 */
export const ConceptDetailDialogue = ({
  concept,
}: {
  concept: (ChildConceptTerm | TopConceptTerm) & {
    definition?: string
    example?: string
    scopeNote?: string
  }
}) => {
  const [open, setOpen] = useState(false)
  const onClose = useCallback(() => setOpen(false), [])
  const onOpen = useCallback(() => setOpen(true), [])

  if (!concept || (!concept.definition && !concept.example && !concept.scopeNote)) {
    return <ConceptEditAction reserved icon={InfoOutlineIcon} message="" />
  }

  return (
    <>
      <Tooltip
        delay={{open: 750}}
        content={
          <Box padding={1} sizing="content">
            <Text muted size={1}>
              View concept details
            </Text>
          </Box>
        }
        fallbackPlacements={['right', 'left']}
        placement="top"
        portal
      >
        <Button icon={InfoOutlineIcon} mode={'bleed'} onClick={onOpen} tone={'default'} />
      </Tooltip>

      {open && (
        <Dialog
          header={concept.prefLabel}
          id="dialog-example"
          onClose={onClose}
          // Informational, so an outside click dismisses it — including a
          // click on the move dialog behind it, which this one opens over.
          onClickOutside={onClose}
          zOffset={1000}
          width={1}
        >
          <Box padding={4} paddingTop={2} paddingBottom={5}>
            <Stack gap={4}>
              {concept.definition && (
                <MessageHelper title={'Definition'} message={concept.definition} />
              )}
              {concept.example && <MessageHelper title={'Examples'} message={concept.example} />}
              {concept.scopeNote && (
                <MessageHelper title={'Scope Notes'} message={concept.scopeNote} />
              )}
            </Stack>
          </Box>
        </Dialog>
      )}
    </>
  )
}
