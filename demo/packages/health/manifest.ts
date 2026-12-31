import {health} from '../../registry.ts'
import type {DemoManifest} from '../../tools/manifest.ts'

const [{schemeId}] = health.schemes

/** The same words as the schema's `DEMONSTRATION_NOTICE`, which a script can't import. */
const demonstrationNotice = 'Content for demonstration purposes only.'

export const manifest: DemoManifest = {
  package: health,
  taxonomies: [
    {
      file: 'health-topics.csv',
      schemeId,
      description: 'Conditions, treatments, tests and everyday health, for patient education.',
      idPrefix: 'health-concept-',
      matches: 'mesh',
    },
  ],
  content: [
    {
      folder: 'articles',
      type: 'healthArticle',
      idPrefix: 'health-article-',
      intent: {topics: schemeId, primaryTopic: schemeId},
      fields: {
        audience: 'list',
        sources: 'links',
        reviewedOn: 'date',
        relatedArticles: {references: 'health-article-'},
      },
      constants: {demonstrationNotice},
      repeats: true,
    },
  ],
  // About 300 concepts and half as many articles: some concepts wait for content, as in life.
  coverage: 'report',
  sharedWording: 'report',
}
