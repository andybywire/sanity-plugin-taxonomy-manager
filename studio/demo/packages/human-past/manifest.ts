import {humanPast} from '../../registry.ts'
import type {DemoManifest} from '../../tools/manifest.ts'

export const manifest: DemoManifest = {
  package: humanPast,
  taxonomies: [
    {
      file: 'human-past.csv',
      schemeId: humanPast.schemes[0].schemeId,
      description: 'Topics for content on history, archaeology and anthropology.',
      idPrefix: 'past-concept-',
      // A technical term, two everyday words that turn up in passing, and a top concept.
      labelOnly: ['Dendrochronology', 'Warfare', 'Migration', 'Museums'],
    },
  ],
  content: [
    {folder: 'articles', type: 'pastArticle', idPrefix: 'past-article-'},
    {folder: 'posts', type: 'pastPost', idPrefix: 'past-post-'},
    {folder: 'pages', type: 'pastPage', idPrefix: 'past-page-'},
  ],
}
