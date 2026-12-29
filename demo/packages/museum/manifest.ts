import {museum} from '../../registry.ts'
import type {DemoManifest} from '../../tools/manifest.ts'

const [{schemeId}] = museum.schemes

export const manifest: DemoManifest = {
  package: museum,
  taxonomies: [
    {
      file: 'collection-themes.csv',
      schemeId,
      description:
        "What a work shows and what it was for, beside the museum's own departments and types.",
      idPrefix: 'museum-concept-',
    },
  ],
  content: [
    {
      folder: 'exhibitions',
      type: 'museumExhibition',
      idPrefix: 'museum-exhibition-',
      intent: {themes: schemeId},
      fields: {opensOn: 'date', closesOn: 'date', objects: {references: 'museum-object-'}},
    },
  ],
  records: {
    file: 'objects.jsonl',
    type: 'museumObject',
    idPrefix: 'museum-object-',
    intentScheme: schemeId,
    themed: 'themed.json',
  },
  // Only a sample of the objects has intended tags.
  coverage: 'report',
}
