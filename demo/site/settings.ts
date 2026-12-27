import {DEMO_DATASET, health, type DemoPackage} from '../registry.ts'

/**
 * #### Site Settings
 * Everything about a package the site needs to know: its types, tag fields and scheme, its names,
 * its words and its look. The pages read this and nothing else about a package, so the next one
 * is another entry here.
 *
 * Data only. The Studio reads it too, for Presentation (`../presentation.ts`).
 */
export type SiteSettings = {
  package: DemoPackage
  schemeId: string
  /** What a concept's `_id` starts with. The rest is its address: `/topics/heart-attack`. */
  conceptPrefix: string
  article: {
    type: string
    /** The field holding the tags. */
    tags: string
    /** The field holding the one that matters most. Its tag counts even if `tags` leaves it out. */
    primaryTag: string
    audience: string
    sources: string
  }
  /** AutoTag's own tags, from the repository's `demo/` folder. */
  autoTagRun: string
  name: string
  /** What the site is for, on the home page. */
  welcome: string
  notice: string
  /** The note about where the content came from, on every page. */
  about: string
  /** Where the tags came from, for whichever set is showing. */
  aboutTags: {reviewed: string; autotag: string}
  /** Articles to start from on the home page, by slug, picked by hand. */
  startHere: readonly string[]
  /** Searches to try, on the empty search page. Names the site may show: no hidden labels. */
  trySearches: readonly string[]
  /** `sign` and `why` are set with white and with dark lettering, so keep their contrast. */
  look: {sign: string; signDeep: string; page: string; text: string; quiet: string; why: string}
}

const patientEducation: SiteSettings = {
  package: health,
  schemeId: health.schemes[0].schemeId,
  conceptPrefix: 'health-concept-',
  article: {
    type: 'healthArticle',
    tags: 'topics',
    primaryTag: 'primaryTopic',
    audience: 'audience',
    sources: 'sources',
  },
  autoTagRun: 'packages/health/results/first-run.json',
  name: 'Patient library',
  welcome: 'Plain-language articles about conditions, care and everyday health.',
  notice: 'Content for demonstration purposes only.',
  about:
    'This site demonstrates a taxonomy at work. Its clinic network is invented, and its articles were written by an AI and checked by another AI, not by a clinician. Don’t use them for medical advice.',
  aboutTags: {
    reviewed:
      'The “reviewed” topics are the ones each article was written to have. They stand in for a person’s review, which hasn’t happened.',
    autotag:
      'The topics on every article now are the ones AutoTag gave it. No one has changed them.',
  },
  startHere: [
    'chest-pain-what-to-do',
    'er-urgent-care-or-clinic',
    'cold-or-flu',
    'type-2-diabetes-first-month',
    'better-sleep-habits',
    'first-therapy-visit',
  ],
  trySearches: ['MI', 'heart disease', 'hypertension', 'trouble sleeping', 'paracetamol'],
  look: {
    sign: '#1B4375',
    signDeep: '#143258',
    page: '#F0F4FA',
    text: '#18222F',
    quiet: '#4E5967',
    why: '#FFD23F',
  },
}

/** One entry per package the site can show. */
export const sites: Readonly<Record<string, SiteSettings>> = {health: patientEducation}

export const PROJECT_ID = 'zw90ihi2'
export const DATASET = DEMO_DATASET
/** Where the site runs. The port is in `package.json` too. */
export const SITE_URL = 'http://localhost:3040'
export const STUDIO_URL = 'http://localhost:3333'

export const topicPath = (slug: string) => `/topics/${slug}`
export const articlePath = (slug: string) => `/articles/${slug}`
