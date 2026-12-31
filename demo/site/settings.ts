import {
  branches,
  DEMO_DATASET,
  health,
  museum,
  shop,
  travel,
  university,
  type DemoPackage,
} from '../registry.ts'

/**
 * #### Site Settings
 * Everything about a package its site needs to know: its types, tag fields and scheme, its names,
 * its words and its look. The pages read this and nothing else about a package.
 *
 * There are five kinds of site: a library of articles, a catalog of things linked to each
 * other, a shop, a year of travel guides, and a museum. The next package is another entry here,
 * of whichever kind suits it.
 *
 * Data only. The Studio reads it too, for Presentation (`../presentation.ts`).
 */
type BaseSettings = {
  package: DemoPackage
  /** Where it runs, so that the sites can run at once. */
  port: number
  /** What a concept's `_id` starts with. The rest is its address: `/topics/heart-attack`. */
  conceptPrefix: string
  /** Where each document type's pages are, and the concepts'. */
  paths: {documents: Readonly<Record<string, string>>; concept: string}
  /** The object holding a type's title and slug, where they aren't at its top: `store`. */
  titlesIn?: Readonly<Record<string, string>>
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
  /** Searches to try, on the empty search page. Names the site may show: no hidden labels. */
  trySearches: readonly string[]
}

/** A library's settings: articles, each with its topics. */
export type SiteSettings = BaseSettings & {
  schemeId: string
  article: {
    type: string
    /** The field holding the tags. */
    tags: string
    /** The field holding the one that matters most. Its tag counts even if `tags` leaves it out. */
    primaryTag: string
    audience: string
    sources: string
  }
  /** Articles to start from on the home page, by slug, picked by hand. */
  startHere: readonly string[]
  /** `sign` and `why` are set with white and with dark lettering, so keep their contrast. */
  look: {sign: string; signDeep: string; page: string; text: string; quiet: string; why: string}
}

/** What a catalog's items are. The name each has in its site's addresses is in the settings. */
export const KINDS = ['program', 'course', 'person'] as const
export type Kind = (typeof KINDS)[number]

export type KindSettings = {
  type: string
  /** The first part of its pages' addresses. */
  path: string
  /** One, and several. */
  names: readonly [string, string]
  /** The fields holding tags, in the order that matters, and what a tag in each says of it. */
  tags: readonly {field: string; label: string; says: `${string}{subject}${string}`}[]
  /** Whether the first of those fields holds the one tag that matters most. */
  hasPrimary: boolean
  /** The field listing other items by hand, and what it lists. */
  links?: {field: string; kind: Kind}
  /** Fields with a short fact about it. */
  facts: readonly string[]
}

/** A catalog's settings: programs, courses and people, each with its subjects. */
export type CatalogSettings = BaseSettings & {
  schemeId: string
  kinds: Readonly<Record<Kind, KindSettings>>
  /** The `conceptId` of the top concept whose narrower ones are research methods. */
  methods: string
  /** Looks for an expert to try. */
  tryExperts: readonly string[]
  /** Maps to start from, by address. */
  tryMaps: readonly {kind: Kind | 'subject'; slug: string}[]
}

/** The blanks in the shop's sentence, in its order. Each is filled from a vocabulary of its own. */
export const QUESTIONS = ['help', 'made', 'stand', 'step'] as const
export type Question = (typeof QUESTIONS)[number]

export type Routine = {
  place: string
  /** The concerns it's for, by the last part of each one's address. */
  concerns: readonly string[]
  /** Its steps in order, each with the product types used for it there. */
  steps: readonly {step: string; kinds: readonly string[]}[]
}

/** A shop's settings: products and guides, each tagged from four small vocabularies. */
export type ShopSettings = BaseSettings & {
  types: {product: string; guide: string; collection: string}
  questions: Readonly<
    Record<
      Question,
      {
        schemeId: string
        /** The field holding its tags, on whichever types have it. */
        field: string
        /** What it asks, over its options. */
        ask: string
        /** What it is, for a screen reader and for lists: "What it helps with". */
        name: string
        /** A word to try, in its box. Another name for a term, and never a hidden one. */
        try: string
      }
    >
  >
  /**
   * The orders products are used in, one for each part of the body. No vocabulary says where a
   * product goes, but its type does, and Shopify has that as a fact. **Two products are in the
   * same routine only when both have a type and step from it, and share one of its concerns.** So
   * a concern also places a type that goes in two: a mask for an oily scalp is for hair.
   */
  routines: readonly Routine[]
  /** The value that a scented ingredient contradicts, by the last part of its address. */
  scentFree: string
  brand: string
  currency: string
}

/** The two questions a travel guide's tags answer: why you'd go, and how it's done responsibly. */
export const WAYS = ['for', 'how'] as const
export type Way = (typeof WAYS)[number]

/** Travel's settings: guides and stories, each tagged from two small vocabularies. */
export type TravelSettings = BaseSettings & {
  types: {guide: string; story: string}
  ways: Readonly<
    Record<
      Way,
      {
        schemeId: string
        /** The field holding its tags. */
        field: string
        /** What it asks, over its terms. */
        ask: string
        /** What it says of a guide or a story, over its tags. */
        says: string
      }
    >
  >
  /** What people type for a country, where it isn't the name the guides use. */
  countryNames: Readonly<Record<string, readonly string[]>>
}

/** A museum's settings: works and exhibitions, each with its themes from one vocabulary. */
export type MuseumSettings = BaseSettings & {
  schemeId: string
  types: {work: string; exhibition: string}
  /** The field holding their themes. */
  themes: string
  /** The museum the works really belong to, and the server its pictures are on. */
  source: {name: string; url: string; pictures: string}
  /**
   * The places the records name in more than one way: the name to show, the ways a record starts
   * with, and what else people type for it. A region can hold countries, with the other ways a
   * record spells each: its works then show their country, and the region's page has them all.
   */
  places: Readonly<Record<string, Place>>
}
export type Place = {
  from?: readonly string[]
  also?: readonly string[]
  holds?: Readonly<Record<string, readonly string[]>>
}

const patientEducation: SiteSettings = {
  package: health,
  port: 3040,
  schemeId: health.schemes[0].schemeId,
  conceptPrefix: 'health-concept-',
  paths: {documents: {healthArticle: '/articles'}, concept: '/topics'},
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

const harrowLake: CatalogSettings = {
  package: university,
  port: 3041,
  schemeId: university.schemes[0].schemeId,
  conceptPrefix: 'uni-concept-',
  paths: {
    documents: {uniProgram: '/programs', uniCourse: '/courses', uniResearcher: '/people'},
    concept: '/subjects',
  },
  kinds: {
    program: {
      type: 'uniProgram',
      path: '/programs',
      names: ['program', 'programs'],
      tags: [
        {field: 'primaryField', label: 'Primary field', says: '{subject} is its primary field'},
        {field: 'relatedFields', label: 'Related field', says: '{subject} is a related field'},
      ],
      hasPrimary: true,
      links: {field: 'courses', kind: 'course'},
      facts: ['degree', 'length', 'format'],
    },
    course: {
      type: 'uniCourse',
      path: '/courses',
      names: ['course', 'courses'],
      tags: [{field: 'subjects', label: 'Subject', says: '{subject} is one of its subjects'}],
      hasPrimary: false,
      links: {field: 'instructors', kind: 'person'},
      facts: ['code', 'level', 'credits'],
    },
    person: {
      type: 'uniResearcher',
      path: '/people',
      names: ['person', 'people'],
      tags: [
        {field: 'expertise', label: 'Expertise', says: 'Expert in {subject}'},
        {field: 'methods', label: 'Method', says: 'Uses {subject}'},
      ],
      hasPrimary: false,
      facts: ['role', 'department'],
    },
  },
  methods: branches.uniMethods,
  autoTagRun: 'packages/university/results/first-run.json',
  name: 'Harrow Lake University',
  welcome: 'Programs, courses and people, by subject instead of by department.',
  notice:
    'Content for demonstration purposes only. Harrow Lake University and its people are invented.',
  about:
    'This site demonstrates a taxonomy at work. Harrow Lake University doesn’t exist, and neither do its programs, courses or people. An AI wrote them all.',
  aboutTags: {
    reviewed:
      'The “reviewed” subjects are the ones each page was written to have. They stand in for a person’s review, which hasn’t happened.',
    autotag:
      'The subjects on every page now are the ones AutoTag gave it. No one has changed them.',
  },
  trySearches: ['water science', 'artificial intelligence', 'museum studies', 'GIS', 'GEOL 340'],
  tryExperts: ['hydrology', 'GIS', 'public health surveys', 'urban planning'],
  tryMaps: [
    {kind: 'course', slug: 'buried-valleys'},
    {kind: 'subject', slug: 'hydrology'},
    {kind: 'person', slug: 'kwame-delacroix'},
    {kind: 'program', slug: 'master-of-landscape-architecture'},
  ],
}

const [concerns, ingredients, values, routine] = shop.schemes

const rillAndThistle: ShopSettings = {
  package: shop,
  port: 3042,
  conceptPrefix: 'shop-concept-',
  paths: {
    documents: {product: '/products', shopGuide: '/guides', collection: '/collections'},
    concept: '/terms',
  },
  titlesIn: {product: 'store', collection: 'store'},
  types: {product: 'product', guide: 'shopGuide', collection: 'collection'},
  questions: {
    help: {
      schemeId: concerns.schemeId,
      field: 'concerns',
      ask: 'What do you want help with?',
      name: 'What it helps with',
      try: 'dandruff',
    },
    made: {
      schemeId: ingredients.schemeId,
      field: 'ingredients',
      ask: 'What should it be made with?',
      name: 'What it’s made with',
      try: 'chalk',
    },
    stand: {
      schemeId: values.schemeId,
      field: 'values',
      ask: 'What should it stand for?',
      name: 'What it stands for',
      try: 'unscented',
    },
    step: {
      schemeId: routine.schemeId,
      field: 'routineStep',
      ask: 'Where does it come in your routine?',
      name: 'Where it comes in a routine',
      try: 'face wash',
    },
  },
  routines: [
    {
      place: 'face',
      concerns: ['dry-skin', 'oily-skin', 'sensitive-skin', 'breakouts', 'dull-skin'],
      // No scrub: only one of the shop's is allowed near a face, and its type doesn't say so.
      steps: [
        {step: 'cleanse', kinds: ['Face Cleanser']},
        {step: 'mask', kinds: ['Mask']},
        {step: 'moisturize', kinds: ['Face Oil']},
      ],
    },
    {
      place: 'body',
      // Not rough patches: the shop's are for hands, feet or elbows, and nothing says which.
      concerns: ['dry-skin', 'oily-skin', 'sensitive-skin', 'breakouts', 'dull-skin'],
      // No scrub: the ones for dry skin are oil, and take the place of a lotion.
      steps: [
        {step: 'cleanse', kinds: ['Bar Soap']},
        {step: 'moisturize', kinds: ['Body Moisturizer']},
      ],
    },
    {
      place: 'lips',
      concerns: ['chapped-lips'],
      steps: [
        {step: 'exfoliate', kinds: ['Scrub']},
        {step: 'moisturize', kinds: ['Lip Balm']},
      ],
    },
    {
      place: 'hair',
      concerns: ['flaky-scalp', 'oily-scalp', 'dry-hair', 'frizz', 'limp-hair', 'color-fading'],
      steps: [
        // The scalp mask is used before shampoo, by its own text.
        {step: 'mask', kinds: ['Mask']},
        {step: 'shampoo', kinds: ['Shampoo Bar']},
        {step: 'condition', kinds: ['Conditioner Bar']},
        {step: 'style', kinds: ['Hair Styling']},
      ],
    },
    {
      place: 'teeth',
      concerns: ['plaque', 'bad-breath', 'sensitive-teeth', 'surface-stains'],
      steps: [
        {step: 'floss', kinds: ['Tools and Accessories']},
        {step: 'brush', kinds: ['Toothpaste', 'Tools and Accessories']},
      ],
    },
    {
      place: 'shaving',
      concerns: ['razor-bumps'],
      steps: [
        {step: 'cleanse', kinds: ['Bar Soap']},
        {step: 'shave', kinds: ['Shaving']},
      ],
    },
    {
      place: 'underarms',
      concerns: ['body-odor'],
      steps: [
        {step: 'cleanse', kinds: ['Bar Soap']},
        {step: 'deodorize', kinds: ['Deodorant']},
      ],
    },
  ],
  autoTagRun: 'packages/shop/results/first-run.json',
  name: 'Rill & Thistle',
  welcome: 'Soaps, oils and balms, found by finishing a sentence.',
  notice:
    'For demonstration only. The shop and its products are invented, and the drawings are placeholders.',
  about:
    'This site demonstrates four small taxonomies at work. Rill & Thistle doesn’t exist, and neither do its products, makers or prices. An AI wrote them all. The drawings show a kind of thing, not a product.',
  aboutTags: {
    reviewed:
      'The “reviewed” tags are the ones each page was written to have. They stand in for a person’s review, which hasn’t happened.',
    autotag: 'The tags on every page now are the ones AutoTag gave it. No one has changed them.',
  },
  trySearches: ['shaving', 'dandruff', 'unscented', 'chalk', 'split ends'],
  scentFree: 'fragrance-free',
  brand: 'Rill & Thistle',
  currency: 'USD',
}

const [interests, practices] = travel.schemes

const theLongWay: TravelSettings = {
  package: travel,
  port: 3043,
  conceptPrefix: 'travel-concept-',
  paths: {documents: {travelGuide: '/guides', travelStory: '/stories'}, concept: '/terms'},
  types: {guide: 'travelGuide', story: 'travelStory'},
  ways: {
    for: {
      schemeId: interests.schemeId,
      field: 'interests',
      ask: 'What would you go for?',
      says: 'Why you’d go',
    },
    how: {
      schemeId: practices.schemeId,
      field: 'practices',
      ask: 'What’s done responsibly?',
      says: 'What’s done responsibly',
    },
  },
  countryNames: {
    'United States': ['USA', 'US', 'America'],
    'United Kingdom': ['UK', 'Britain', 'Great Britain'],
  },
  autoTagRun: 'packages/travel/results/first-run.json',
  name: 'The Long Way',
  welcome: 'Guides to real places, by when to go, what for, and how it’s done responsibly.',
  notice:
    'For demonstration only. The Long Way and its writers are invented. The places are real, but check the details before you travel.',
  about:
    'This site demonstrates two small taxonomies at work. The Long Way doesn’t exist, and neither do its writers. An AI wrote the guides and the stories. The places are real, and another AI checked the facts against public sources in December 2026. Prices, rules, paths and timetables change, so check them before anyone travels.',
  aboutTags: {
    reviewed:
      'The “reviewed” tags are the ones each page was written to have. They stand in for a person’s review, which hasn’t happened.',
    autotag: 'The tags on every page now are the ones AutoTag gave it. No one has changed them.',
  },
  trySearches: ['trekking', 'Japan', 'safari', 'plastic free'],
}

const harborMuseum: MuseumSettings = {
  package: museum,
  port: 3044,
  schemeId: museum.schemes[0].schemeId,
  conceptPrefix: 'museum-concept-',
  paths: {
    documents: {museumObject: '/works', museumExhibition: '/exhibitions'},
    concept: '/rooms',
  },
  types: {work: 'museumObject', exhibition: 'museumExhibition'},
  themes: 'themes',
  source: {
    name: 'The Cleveland Museum of Art',
    url: 'https://www.clevelandart.org',
    pictures: 'openaccess-cdn.clevelandart.org',
  },
  places: {
    'United States': {from: ['America'], also: ['USA', 'US', 'American']},
    India: {
      from: [
        'Mughal India',
        'Northern India',
        'North India',
        'Northwestern India',
        'South India',
        'Southern India',
        'Eastern India',
        'Western India',
        'Central India',
      ],
      also: ['Indian'],
    },
    China: {from: ['South China', 'Southeast China', 'Northeast China'], also: ['Chinese']},
    Greece: {from: ['Greek', 'Greek/South Italian'], also: ['Greek']},
    Italy: {
      from: ['South Italian', 'Roman', 'Etruscan', 'Northern Italy'],
      also: ['Italian', 'Rome'],
    },
    Iran: {from: ['Seljuk Iran', 'Northern Iran', 'Sasanian'], also: ['Persia', 'Persian']},
    Turkey: {
      from: ['Ottoman Turkey', 'Anatolia', 'Eastern Anatolia', 'Western Anatolia'],
      also: ['Turkish', 'Ottoman'],
    },
    Mexico: {from: ['Central Mexico'], also: ['Mexican', 'Aztec', 'Maya']},
    Byzantium: {from: ['Byzantine Empire'], also: ['Byzantine']},
    England: {from: ['Britain'], also: ['UK', 'British', 'English']},
    Flanders: {from: ['Flemish'], also: ['Flemish']},
    Germany: {from: ['Southern Germany', 'Rhenish'], also: ['German']},
    Syria: {from: ['probably Syria']},
    Tibet: {from: ['Central Tibet'], also: ['Tibetan']},
    Vietnam: {from: ['Central Vietnam'], also: ['Vietnamese']},
    Honduras: {from: ['Northwest Honduras']},
    'Native North America': {from: ['Native North American'], also: ['Native American']},
    Africa: {
      from: ['Central Africa', 'North Africa'],
      also: ['African'],
      // Every country its records name, so that one naming two is seen to.
      holds: {
        Angola: [],
        Cameroon: [],
        'Central African Republic': [],
        'Côte d’Ivoire': [],
        'Democratic Republic of the Congo': ['Democratic Republic of Congo'],
        Egypt: [],
        Eswatini: [],
        Ethiopia: [],
        Ghana: [],
        Guinea: [],
        Kenya: [],
        Lesotho: [],
        Madagascar: [],
        Nigeria: [],
        'Republic of the Congo': ['Republic of Congo'],
        'South Africa': [],
        Sudan: [],
        Uganda: [],
      },
    },
    Egypt: {also: ['Egyptian']},
    France: {also: ['French']},
    Japan: {also: ['Japanese']},
    Korea: {also: ['Korean']},
    Netherlands: {from: ['Rembrandt'], also: ['Dutch', 'Holland']},
    Russia: {also: ['Russian']},
    Spain: {also: ['Spanish']},
    Ireland: {also: ['Irish']},
    Peru: {also: ['Peruvian']},
  },
  autoTagRun: 'packages/museum/results/first-run.json',
  name: 'Harbor Museum',
  welcome: 'Works of art by what they show and what they were for.',
  notice:
    'For demonstration only. Harbor Museum is invented. The works are real, from the Cleveland Museum of Art.',
  about:
    'This site demonstrates a taxonomy at work. Harbor Museum doesn’t exist, and an LLM generated its exhibitions. The works, their pictures and their records are the Cleveland Museum of Art’s, released under CC0. It had no part in this site.',
  aboutTags: {
    reviewed:
      'The themes are from a taxonomy, matched using LLM assistance. Nobody at the Cleveland Museum of Art had any part in it.',
    autotag:
      'The themes now are the ones AutoTag gave each work from its text alone. No one has changed them, and nobody at the Cleveland Museum of Art had any part in it.',
  },
  trySearches: ['crowns', 'Madonna', 'Korea', 'teapots'],
}

/** One entry per package that has a site. */
export const sites = {
  health: patientEducation,
  university: harrowLake,
  shop: rillAndThistle,
  travel: theLongWay,
  museum: harborMuseum,
} as const

export const PROJECT_ID = 'zw90ihi2'
export const DATASET = DEMO_DATASET
export const siteUrl = ({port}: {port: number}) => `http://localhost:${port}`
export const STUDIO_URL = 'http://localhost:3333'

export const topicPath = (slug: string) => `${patientEducation.paths.concept}/${slug}`
export const articlePath = (slug: string) =>
  `${patientEducation.paths.documents.healthArticle}/${slug}`
