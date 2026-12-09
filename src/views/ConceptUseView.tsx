import {Flex, Spinner, Stack, Box, Card, Inline, Text, Button} from '@sanity/ui'
import {useCallback} from 'react'
import {useSchema, usePerspective, getPublishedId, stringToPath} from 'sanity'
import type {UserViewComponent} from 'sanity/structure'
import {usePaneRouter} from 'sanity/structure'
import {Feedback, useListeningQuery} from 'sanity-plugin-utils'

import {perspectiveOption} from '../core/perspective'
import {conceptUseBuilder} from '../core/queries'

import {ConceptUseRow} from './ConceptUseRow'

// Built once, outside the component: `useListeningQuery` keys its subscription
// effect on the query's identity, so a fresh string per render would tear the
// listener down and set it up again on every pass.
const CONCEPT_USE_QUERY = conceptUseBuilder()

interface TagReference {
  _id: string
  _type: string
  title?: string
}

export const ConceptUseView: UserViewComponent<Record<string, never>> = ({
  document,
}: {
  document: {displayed: {_id?: string}}
}) => {
  const {selectedPerspectiveName} = usePerspective()
  const {routerPanesState, groupIndex, handleEditReference} = usePaneRouter()
  const schema = useSchema()

  const refId = getPublishedId((document.displayed as {_id?: string})?._id ?? '')

  const handleClick = useCallback(
    (id: string, type: string) => {
      const childParams = routerPanesState[groupIndex + 1]?.[0].params || {}
      const {parentRefPath} = childParams

      handleEditReference({
        id,
        type,
        parentRefPath: parentRefPath ? stringToPath(parentRefPath) : [``],
        template: {id},
      })
    },
    [routerPanesState, groupIndex, handleEditReference],
  )

  const {data, loading, error} = useListeningQuery<TagReference[]>(CONCEPT_USE_QUERY, {
    params: {refId},
    options: {perspective: perspectiveOption(selectedPerspectiveName)},
  })

  if (loading) {
    return (
      <Box padding={5}>
        <Flex
          align="center"
          direction="column"
          gap={5}
          height="fill"
          justify="center"
          style={{paddingTop: '1rem'}}
        >
          <Spinner muted />
          <Text muted size={1}>
            Loading usage…
          </Text>
        </Flex>
      </Box>
    )
  }

  if (error) {
    return (
      <Stack padding={4} gap={5}>
        <Feedback tone={'caution'}>There was en error fetching use data</Feedback>
      </Stack>
    )
  }

  if (!data?.length) {
    return (
      <Stack padding={4} gap={5}>
        <Feedback>This concept is not currently in use</Feedback>
      </Stack>
    )
  }

  return (
    <Box padding={4} paddingTop={4}>
      <Stack gap={2}>
        <Card borderBottom paddingTop={3} paddingBottom={3}>
          <Inline paddingTop={1}>
            <Text weight="semibold" muted size={1}>
              Resource count (all schemes): {data.length}
            </Text>
          </Inline>
        </Card>
        {/* Every resource the count counts. One of a type this Studio's schema
            doesn't define, such as another Studio's in a shared dataset, is
            listed too, but can't be opened from here (#229). */}
        <Stack gap={1}>
          {data?.map((d: TagReference) => {
            const schemaType = schema.get(d._type)
            return schemaType ? (
              <Button
                key={d._id}
                onClick={() => handleClick(d._id, d._type)}
                padding={2}
                mode="bleed"
              >
                <ConceptUseRow document={d} schemaType={schemaType} />
              </Button>
            ) : (
              <Box key={d._id} padding={2}>
                <ConceptUseRow document={d} />
              </Box>
            )
          })}
        </Stack>
      </Stack>
    </Box>
  )
}
