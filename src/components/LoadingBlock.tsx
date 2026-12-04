import {Box, Flex, Spinner, Text} from '@sanity/ui'

/**
 * #### Loading Block
 * The plugin's one loading state: a muted spinner over a muted line, set in
 * from the top. The Tree View pane, the input tree in its dialog and the input
 * field itself all wait the same way, so they share the same block rather than
 * three near-copies that had drifted apart.
 */
export function LoadingBlock({label}: {label: string}) {
  return (
    <Box padding={4} paddingTop={6}>
      <Flex align="center" direction="column" gap={5} height="fill" justify="center">
        <Spinner muted />
        <Text muted size={1}>
          {label}
        </Text>
      </Flex>
    </Box>
  )
}
