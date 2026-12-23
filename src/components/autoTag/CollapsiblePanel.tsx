import {ChevronDownIcon} from '@sanity/icons/ChevronDown'
import {ChevronRightIcon} from '@sanity/icons/ChevronRight'
import {Box, Button, Card, Flex, Heading} from '@sanity/ui'
import {useId, type ReactNode} from 'react'

/**
 * #### Collapsible Panel
 * One of the scheme's panels (#308, D97), from Figma's "AutoTag — Scheme":
 * a bordered card whose header opens and closes it.
 *
 * - **The header** is a heading holding a button, which says whether the panel
 *   is open and names what it opens. A 21px chevron 20px from the top and 8px
 *   from the left, 4px before a 16px bold title. The button carries 4px of that
 *   on each side, for its hover and focus.
 * - **The body** sits 12px below the header and 32px in from the sides, 20px
 *   above the card's edge. Closed, its content isn't drawn, though its element
 *   stays, hidden, for the button to name. State worth keeping while a panel is
 *   closed belongs above it.
 * - **`closedAside`** shows at the header's end while the panel is closed, as
 *   Configuration's status icons do.
 */
export function CollapsiblePanel({
  title,
  open,
  onToggle,
  closedAside,
  children,
  'data-testid': testId,
}: {
  title: string
  open: boolean
  onToggle: () => void
  closedAside?: ReactNode
  children: ReactNode
  'data-testid'?: string
}) {
  const bodyId = useId()
  const Chevron = open ? ChevronDownIcon : ChevronRightIcon
  return (
    <Card border radius={2} data-testid={testId}>
      <Flex
        align="center"
        gap={3}
        paddingLeft={1}
        // Closed, 20px below the title too, less the button's own 4px; open, the body has the rest.
        style={{paddingTop: 16, paddingBottom: open ? 0 : 16, paddingRight: 4}}
      >
        <h2 style={{flex: 1, minWidth: 0, margin: 0}}>
          <Button
            mode="bleed"
            padding={1}
            width="fill"
            justify="flex-start"
            aria-expanded={open}
            aria-controls={bodyId}
            onClick={onToggle}
          >
            <Flex as="span" align="center" gap={1} style={{height: 21}}>
              <Chevron style={{display: 'block', flex: 'none', fontSize: 21}} aria-hidden />
              <Heading as="span" size={1}>
                {title}
              </Heading>
            </Flex>
          </Button>
        </h2>
        {!open && closedAside ? (
          <Box flex="none" style={{paddingRight: 28}}>
            {closedAside}
          </Box>
        ) : null}
      </Flex>
      <div id={bodyId} hidden={!open}>
        {open ? (
          // 12px below the header, whose button has 4 of them.
          <Box paddingX={5} paddingTop={2} paddingBottom={4}>
            {children}
          </Box>
        ) : null}
      </div>
    </Card>
  )
}
