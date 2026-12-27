import type {Kind} from '../../settings.ts'

/**
 * #### Search and Expert Queries
 * What a reader should get from fifteen searches and ten looks for an expert, written before
 * either was built and not changed to suit them. They come from reading the package's files and
 * the vocabulary's names, not from running anything.
 *
 * Where a result falls short of its list, the list stays and the report says so.
 */
export type CatalogSearchCheck = {
  query: string
  /** The filter by type, when one is on. */
  kind?: Kind
  /** What the query tests. */
  tests: string
  /** Everything the vocabulary's column should have, as `<kind>/<slug>`. It may have more. */
  finds: readonly string[]
  /** What neither column may have. */
  never?: readonly string[]
  /**
   * Whether the vocabulary should find what plain search can't. With `false`, the two columns have
   * to be the same.
   */
  vocabularyHelps: boolean
}

const WATER = [
  'program/inland-waters',
  'program/earth-beneath-us',
  'program/civil-and-environmental-engineering',
  'program/doctoral-study-in-environment',
  'course/buried-valleys',
  'course/where-the-water-goes',
  'course/putting-rivers-back',
  'person/rosalind-achebe-stone',
  'person/theodora-lindqvist',
  'person/oluwaseun-brandt',
]

export const searchChecks: readonly CatalogSearchCheck[] = [
  {
    query: 'hydrology',
    tests: 'the story of the site: a subject its courses and people mostly do not name',
    finds: WATER,
    vocabularyHelps: true,
  },
  {
    query: 'water science',
    tests: 'another name for the same subject. It should find the same things',
    finds: WATER,
    vocabularyHelps: true,
  },
  {
    query: 'AI',
    tests: 'a short form that is not in the vocabulary yet. It must not match inside "claim"',
    finds: ['course/teaching-machines-to-see-patterns', 'person/viktor-amundsen-cole'],
    never: ['course/hard-cases', 'program/history'],
    vocabularyHelps: true,
  },
  {
    query: 'artificial intelligence',
    tests: 'another name, across all three types',
    finds: [
      'course/teaching-machines-to-see-patterns',
      'course/machines-that-decide',
      'program/applied-data-science',
      'program/computer-science',
      'person/viktor-amundsen-cole',
    ],
    vocabularyHelps: true,
  },
  {
    query: 'PT',
    tests: 'a short form no page uses. It must not match inside "adapted" or "script"',
    finds: [
      'program/doctor-of-physical-therapy',
      'course/clinical-skills-in-physical-therapy',
      'person/yuki-tanabe-morris',
    ],
    never: ['course/everyday-tasks-adapted', 'program/writing'],
    vocabularyHelps: true,
  },
  {
    query: 'archeology',
    tests: 'a spelling no page uses, for a hidden label',
    finds: [
      'course/digging-harrow-lake',
      'program/people-and-their-pasts',
      'person/fiona-macallery',
    ],
    vocabularyHelps: true,
  },
  {
    query: 'UX design',
    kind: 'course',
    tests: 'another name, with the filter on. Only courses may show',
    finds: ['course/screens-and-habits', 'course/watching-people-get-stuck'],
    never: ['program/human-centered-technology', 'person/saoirse-nakagawa'],
    vocabularyHelps: true,
  },
  {
    query: 'polling',
    tests: 'a research method by another name. People who use it, from any department',
    finds: [
      'course/asking-good-questions',
      'program/sociology',
      'person/beatriz-novak-allen',
      'person/dashiell-okafor',
      'person/marisol-quintanar',
      'person/joaquin-ferrante',
    ],
    vocabularyHelps: true,
  },
  {
    query: 'psychology',
    tests: 'a broad subject with its narrower ones',
    finds: [
      'program/psychology',
      'program/clinical-psychology',
      'program/early-learning',
      'course/introduction-to-psychology',
      'course/birth-to-twelve',
      'course/what-counts-as-a-disorder',
      'course/play-is-the-lesson',
      'course/late-talkers',
      'person/samuel-ibekwe',
      'person/nadia-kowalczuk',
      'person/leonor-baptista',
    ],
    vocabularyHelps: true,
  },
  {
    query: 'ecology field sampling',
    tests: 'a subject and a method together. Both have to hold',
    finds: [
      'program/ecology-and-field-biology',
      'program/inland-waters',
      'course/field-methods-for-ecologists',
      'course/a-year-in-the-woods',
      'person/elias-thornbury',
      'person/theodora-lindqvist',
      'person/wen-li-castellanos',
    ],
    never: ['person/priya-raghunathan', 'person/rafael-montoya-birch'],
    vocabularyHelps: true,
  },
  {
    query: 'climate change',
    tests: 'a phrase no page uses, for a subject several pages have',
    finds: [
      'course/climate-past-and-future',
      'course/modeling-a-warming-region',
      'program/climate-and-society',
      'program/doctoral-study-in-environment',
      'person/oluwaseun-brandt',
      'person/elias-thornbury',
    ],
    vocabularyHelps: true,
  },
  {
    query: 'museum studies',
    tests: 'another name for a subject whose course titles hide it',
    finds: [
      'course/whose-museum',
      'course/listening-to-the-past',
      'program/museums-archives-and-memory',
      'person/celeste-wainwright-oda',
      'person/fiona-macallery',
    ],
    vocabularyHelps: true,
  },
  {
    query: 'GEOL 340',
    tests:
      'a course code. Both columns should find the one course, and the vocabulary should not help',
    finds: ['course/buried-valleys'],
    never: ['course/reading-rocks'],
    vocabularyHelps: false,
  },
  {
    query: 'bees',
    tests: 'a word no subject has: the vocabulary should not help',
    finds: ['course/growing-without-depleting'],
    vocabularyHelps: false,
  },
  {
    query: 'soccer field',
    tests: 'words in passing. "Field" must not bring in Field Sampling',
    finds: ['course/buried-valleys'],
    never: ['person/priya-raghunathan', 'program/inland-waters'],
    vocabularyHelps: false,
  },
]

export type ExpertCheck = {
  query: string
  tests: string
  /** Everyone who should be listed, by slug. There may be others. */
  finds: readonly string[]
  never?: readonly string[]
  /** Who has to come before everyone not named here, in any order. */
  first?: readonly string[]
}

export const expertChecks: readonly ExpertCheck[] = [
  {
    query: 'hydrology',
    tests: 'a subject held by people in two departments',
    finds: ['rosalind-achebe-stone', 'theodora-lindqvist', 'oluwaseun-brandt'],
    first: ['rosalind-achebe-stone', 'theodora-lindqvist', 'oluwaseun-brandt'],
    never: ['lucian-marchetti', 'bram-oduya'],
  },
  {
    query: 'GIS',
    tests: 'a research method by another name, across three departments',
    finds: ['elias-thornbury', 'fiona-macallery', 'imogen-varadi', 'rosalind-achebe-stone'],
    first: ['elias-thornbury', 'fiona-macallery', 'imogen-varadi', 'rosalind-achebe-stone'],
    never: ['odalys-fenwick'],
  },
  {
    query: 'mental health',
    tests: 'another name for a subject with one expert',
    finds: ['samuel-ibekwe'],
    first: ['samuel-ibekwe'],
    never: ['henrik-solvang'],
  },
  {
    query: 'psychology',
    tests: 'narrower subjects: people tagged only with developmental psychology belong',
    finds: ['samuel-ibekwe', 'nadia-kowalczuk', 'leonor-baptista'],
    first: ['samuel-ibekwe'],
    never: ['zeynep-harcourt'],
  },
  {
    query: 'ecology',
    tests: 'a subject nobody is tagged with itself. Only its narrower ones have people',
    finds: ['elias-thornbury', 'theodora-lindqvist', 'wen-li-castellanos'],
    never: ['viktor-amundsen-cole', 'celeste-wainwright-oda'],
  },
  {
    query: 'focus groups',
    tests: 'a method by another name that no profile uses',
    finds: [
      'beatriz-novak-allen',
      'celeste-wainwright-oda',
      'dashiell-okafor',
      'kwame-delacroix',
      'margit-halloran',
      'ngozi-adeyemi-holt',
      'saoirse-nakagawa',
      'zeynep-harcourt',
    ],
    never: ['ingrid-vashlievsky', 'oluwaseun-brandt'],
  },
  {
    query: 'public health surveys',
    tests: 'a subject and a method together, met by people outside the School of Public Health',
    finds: ['marisol-quintanar', 'mateus-lindgren-vale'],
    never: ['tobias-wrenfield', 'beatriz-novak-allen'],
  },
  {
    query: 'urban planning',
    tests: 'a subject with no department of its own',
    finds: ['beatriz-novak-allen', 'imogen-varadi'],
    first: ['beatriz-novak-allen', 'imogen-varadi'],
    never: ['rafael-montoya-birch'],
  },
  {
    query: 'archeology',
    tests: 'a spelling no page uses, for a hidden label',
    finds: ['fiona-macallery'],
    first: ['fiona-macallery'],
  },
  {
    query: 'dentistry',
    tests: 'something nobody here does. It should say so, and not guess',
    finds: [],
    never: ['colleen-abernathy', 'yuki-tanabe-morris'],
  },
]
