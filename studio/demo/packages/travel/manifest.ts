import {travel} from '../../registry.ts'
import type {DemoManifest} from '../../tools/manifest.ts'

const [interests, practices] = travel.schemes

const intent = {interests: interests.schemeId, practices: practices.schemeId}

export const manifest: DemoManifest = {
  package: travel,
  taxonomies: [
    {
      file: 'traveler-interests.csv',
      schemeId: interests.schemeId,
      description: 'What a traveler goes to do or see. One list, with no levels.',
      idPrefix: 'travel-concept-',
    },
    {
      file: 'responsible-practices.csv',
      schemeId: practices.schemeId,
      description:
        'What travelers, hosts and places do so that a visit does good, or less harm. One list, with no levels.',
      idPrefix: 'travel-concept-',
    },
  ],
  content: [
    {
      folder: 'guides',
      type: 'travelGuide',
      idPrefix: 'travel-guide-',
      intent,
      fields: {
        country: 'text',
        region: 'text',
        bestSeason: 'text',
        location: 'place',
        relatedGuides: {references: 'travel-guide-'},
      },
    },
    {
      folder: 'stories',
      type: 'travelStory',
      idPrefix: 'travel-story-',
      intent,
      fields: {author: 'text', publishedOn: 'date', guides: {references: 'travel-guide-'}},
    },
  ],
}
