import {useCallback, useContext} from 'react'
// On `sanity/_singletons`, the one entry Studio 6 and 7 both publish it from (#216).
import {RouterContext} from 'sanity/_singletons'
import {usePaneRouter} from 'sanity/structure'

import {conceptPane, type NewConceptTemplate} from '../core/newConcept'

/**
 * Open a concept in the pane to the right of the tree. Given a template, the
 * concept doesn't exist yet: the pane opens on the template, and Studio
 * creates the concept on the first edit (`core/newConcept.conceptPane`).
 */
export function useOpenNewConceptPane() {
  const routerContext = useContext(RouterContext)
  const {routerPanesState, groupIndex} = usePaneRouter()

  const openInNewPane = useCallback(
    (conceptId: string, template?: NewConceptTemplate | null) => {
      if (!routerContext || !conceptId) {
        return
      }

      const panes = [...routerPanesState]
      panes.splice(groupIndex + 1, groupIndex + 1, [conceptPane(conceptId, template)])

      const href = routerContext.resolvePathFromState({panes})
      routerContext.navigateUrl({path: href})
    },
    [routerContext, routerPanesState, groupIndex],
  )

  return openInNewPane
}
