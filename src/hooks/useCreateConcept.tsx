import {useToast} from '@sanity/ui/toast'
import {uuid} from '@sanity/uuid'
import {useCallback, useContext} from 'react'

import {ReleaseContext} from '../context'
import {planCreateConcept} from '../core/mutations'
import {useTaxonomyDataPort} from '../seams/TaxonomyPortContext'
import type {ConceptSchemeDocument} from '../types'

import {useOpenNewConceptPane} from './useOpenNewConceptPane'

/**
 * #### Concept Creation Hook
 * Used for creating concepts and top concepts from the Concept Scheme hierarchy
 * view, the way Studio's own "Create new" creates a referenced document: the
 * scheme's reference is written through the port, and the new concept's pane
 * opens on the plugin's template. Studio creates the concept on the first
 * edit, so it isn't validated, or marked as an error, before anyone has typed
 * (`core/mutations.planCreateConcept`, #179).
 *
 * No success toast: nothing has been created yet, and the pane opening is the
 * response. The identifier is the template's to generate.
 */
export function useCreateConcept(document: ConceptSchemeDocument) {
  const toast = useToast()
  const openInNewPane = useOpenNewConceptPane()
  const port = useTaxonomyDataPort()
  const applyConceptPlan = port.useApplyConceptPlan()
  // Where the edit lands: the perspective the tree is rendering, never the
  // scheme's displayed id (see `deriveSchemeMutationTarget`).
  const perspective = useContext(ReleaseContext)

  const schemaBaseIri = document.displayed.baseIri

  const createConcept = useCallback(
    (conceptType: 'topConcept' | 'concept', concept?: {id: string; _originalId?: string}) => {
      const plan = planCreateConcept({
        scheme: document.displayed,
        perspective,
        conceptType,
        broaderConcept: concept?.id
          ? {id: concept.id, _originalId: concept._originalId ?? ''}
          : undefined,
        newConceptUuid: uuid(),
        schemeBaseIri: schemaBaseIri,
        newConceptKey: uuid(),
      })

      applyConceptPlan(plan)
        .then(() => openInNewPane(plan.newConceptId, plan.template))
        .catch((err) => {
          toast.push({
            closable: true,
            status: 'error',
            title: 'Error creating concept',
            description: err instanceof Error ? err.message : 'Unknown error occurred',
          })
        })
    },
    [document.displayed, perspective, schemaBaseIri, applyConceptPlan, toast, openInNewPane],
  )
  return createConcept
}
