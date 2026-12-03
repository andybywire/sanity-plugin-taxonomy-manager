import {AddIcon} from '@sanity/icons/Add'
import type {SanityDocument} from '@sanity/types'
import {Card, Label, Stack, Text, Button, Dialog, Box, TextArea, TextInput} from '@sanity/ui'
import {useCallback, useState} from 'react'

import {useAddTitle} from '../../hooks'

/**
 * #### New Concept Scheme Guide
 * - Prompts adding title and description to new concept scheme.
 * - Data must be saved to newly created Concept Scheme documents before
 *  add top concept / add concept buttons will work.
 */
export const NewScheme = ({document}: {document: SanityDocument}) => {
  const [open, setOpen] = useState(false)
  const [titleValue, setTitleValue] = useState('')
  const [descriptionValue, setDescriptionValue] = useState('')
  const onClose = useCallback(() => setOpen(false), [])
  const onOpen = useCallback(() => setOpen(true), [])

  const handleTitleChange = useCallback((event: any) => {
    setTitleValue(event.currentTarget.value)
  }, [])
  const handleDescriptionChange = useCallback((event: any) => {
    setDescriptionValue(event.currentTarget.value)
  }, [])

  const addTitle = useAddTitle()

  const handleAddTitle = useCallback(() => {
    addTitle(document, titleValue, descriptionValue)
  }, [addTitle, descriptionValue, document, titleValue])

  return (
    <div style={{marginTop: '2rem'}}>
      <Card padding={[3, 3, 4]} radius={2} shadow={1} tone="primary">
        <Stack gap={6}>
          <Stack gap={4}>
            <Label size={4}>New Concept Scheme</Label>
            <Text size={2}>
              To start using hierarchy view taxonomy builder, first give your concept scheme a name
              and optional description. You can also use the "Editor" tab to add concepts to the
              tree manually.
            </Text>
          </Stack>
          <Button tone="primary" fontSize={2} icon={AddIcon} onClick={onOpen} text="Add Title" />
        </Stack>
      </Card>
      {open && (
        <Dialog
          header="Title & Description"
          id="title-description"
          onClose={onClose}
          // Deliberately no `onClickOutside`, unlike every other dialog here.
          // This one holds typed text that has not been saved, and dismissing
          // it on a stray click would throw that away — which is the line
          // Studio draws too.
          zOffset={1000}
          width={1}
        >
          <Box padding={4}>
            <Stack gap={4}>
              <Stack gap={2}>
                <Label size={1}>Title</Label>
                <Text size={1} muted>
                  Describe the concept scheme in one or two words.
                </Text>
              </Stack>
              <TextInput
                fontSize={2}
                onChange={handleTitleChange}
                padding={3}
                placeholder=""
                value={titleValue}
              />
              <Stack gap={2}>
                <Label size={1}>Description (optional)</Label>
                <Text size={1} muted>
                  Describe the intended use of this concept scheme.
                </Text>
              </Stack>
              <TextArea
                fontSize={2}
                onChange={handleDescriptionChange}
                padding={3}
                placeholder=""
                value={descriptionValue}
                rows={3}
              />
              <Button tone="primary" fontSize={2} onClick={handleAddTitle} text="Save" />
            </Stack>
          </Box>
        </Dialog>
      )}
    </div>
  )
}
