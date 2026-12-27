import {createDataAttribute} from '@sanity/visual-editing/create-data-attribute'

import {DATASET, PROJECT_ID, STUDIO_URL} from '../settings.ts'

/**
 * #### Edit Attribute
 * Says which field an element shows, so a click on it in Presentation opens that field. Only in
 * Presentation: otherwise it's `undefined` and nothing is written.
 */
export const editAttribute =
  (editing: boolean, id: string, type: string) =>
  (path: string): string | undefined =>
    editing
      ? createDataAttribute({
          projectId: PROJECT_ID,
          dataset: DATASET,
          baseUrl: STUDIO_URL,
          id,
          type,
          path,
        }).toString()
      : undefined
