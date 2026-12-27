/**
 * #### Search Queries
 * Fifteen searches and the articles a reader should get from each, written before search was
 * built and not changed to suit it. They come from reading the articles and the vocabulary's
 * names, not from running anything. `pnpm check:search` runs them.
 *
 * Where search falls short of a list, the list stays and the report says so.
 */
export type SearchCheck = {
  query: string
  /** What the query tests. */
  tests: string
  /** Every article the vocabulary's column should have, by slug. It may have others. */
  finds: readonly string[]
  /** What neither column may have. */
  never?: readonly string[]
  /**
   * Whether the vocabulary should find articles plain search can't. With `false`, the two columns
   * have to be the same.
   */
  vocabularyHelps: boolean
}

export const searchChecks: readonly SearchCheck[] = [
  {
    query: 'MI',
    tests: 'a short form no article uses. It must not match inside "mild" or "mini"',
    finds: ['heart-attack-signs-in-women', 'chest-pain-what-to-do', 'cardiac-rehab-what-to-expect'],
    never: ['cold-or-flu', 'mini-stroke-warning', 'migraine-more-than-headache', 'eczema-care'],
    vocabularyHelps: true,
  },
  {
    query: 'TIA',
    tests: 'a short form one article does use',
    finds: ['mini-stroke-warning'],
    never: ['anxiety-or-worry', 'early-signs-of-dementia'],
    vocabularyHelps: false,
  },
  {
    query: 'hypertension',
    tests: 'a clinical name the articles never use',
    finds: [
      'high-blood-pressure-basics',
      'checking-blood-pressure-at-home',
      'living-with-blood-pressure-medicine',
      'when-blood-pressure-spikes',
      'preeclampsia-warning-signs',
      'mini-stroke-warning',
      'kidney-disease-early',
    ],
    vocabularyHelps: true,
  },
  {
    query: 'trouble sleeping',
    tests: 'an everyday phrase that is another name for a topic',
    finds: ['insomnia-weeks', 'better-sleep-habits', 'ptsd-after-trauma', 'menopause-changes'],
    vocabularyHelps: true,
  },
  {
    query: 'migrane',
    tests: 'a misspelling',
    finds: ['migraine-more-than-headache'],
    vocabularyHelps: true,
  },
  {
    query: 'alzhiemers',
    tests: 'a misspelling with its apostrophe left out',
    finds: ['alzheimers-at-home'],
    vocabularyHelps: true,
  },
  {
    query: 'Tylenol',
    tests: 'a brand name, which the site must never print as a name',
    finds: ['otc-pain-relievers', 'child-with-fever'],
    vocabularyHelps: true,
  },
  {
    query: 'heart disease',
    tests: 'a broad topic, by another of its names',
    finds: [
      'afib-basics',
      'blood-clot-in-leg',
      'cardiac-rehab-what-to-expect',
      'chest-pain-what-to-do',
      'cholesterol-explained',
      'clot-in-lung',
      'heart-attack-signs-in-women',
      'heart-failure-daily-checks',
      'heart-healthy-plate',
      'high-blood-pressure-basics',
      'is-my-heart-skipping',
      'life-after-stroke',
      'living-with-angina',
      'mini-stroke-warning',
      'stroke-act-fast',
      'taking-a-statin',
      'when-blood-pressure-spikes',
    ],
    vocabularyHelps: true,
  },
  {
    query: 'cancer',
    tests: 'a broad topic by its own name',
    finds: [
      'blood-in-stool',
      'breast-cancer-new-diagnosis',
      'check-your-moles',
      'chemo-first-day',
      'colonoscopy-prep',
      'first-mammogram',
      'hpv-and-cervical-screening',
      'lung-cancer-screening',
      'prostate-choices',
      'radiation-therapy-basics',
    ],
    vocabularyHelps: true,
  },
  {
    query: 'diabetes eye exam',
    tests: 'two topics in one search',
    finds: ['diabetes-eye-check'],
    never: ['fall-proof-home', 'low-blood-sugar'],
    vocabularyHelps: false,
  },
  {
    query: 'asthma at school',
    tests: 'a topic and a word that is in no topic',
    finds: ['childs-asthma-at-school'],
    never: ['living-with-copd', 'teens-and-headaches'],
    vocabularyHelps: false,
  },
  {
    query: 'warning signs of stroke',
    tests: 'a phrase around a topic',
    finds: ['stroke-act-fast', 'mini-stroke-warning'],
    never: ['head-lice'],
    vocabularyHelps: false,
  },
  {
    query: 'heat stroke',
    tests: 'a topic with no article, whose name holds another topic. It must not show Stroke',
    finds: [],
    never: ['stroke-act-fast', 'life-after-stroke', 'mini-stroke-warning'],
    vocabularyHelps: false,
  },
  {
    query: 'spoon',
    tests: 'a word no topic has: the vocabulary should not help',
    finds: ['child-with-fever', 'seizure-first-aid'],
    vocabularyHelps: false,
  },
  {
    query: 'who writes these articles',
    tests: 'a question about the library itself: the vocabulary should not help',
    finds: ['how-we-write-these-articles'],
    vocabularyHelps: false,
  },
]
