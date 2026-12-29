import {chromium, type Browser} from 'playwright-core'

import {siteUrl, sites} from '../settings.ts'

/** Which package's site to check. */
export const checked = (process.env.DEMO_PACKAGE ?? 'health') as keyof typeof sites

/** Where the running site is. The checks don't start it. */
export const site = process.env.SITE_URL ?? siteUrl(sites[checked])

/** The Chrome that's already on the machine, so nothing is downloaded. */
export const openBrowser = (): Promise<Browser> => chromium.launch({channel: 'chrome'})

/** #### In Parallel: runs a job for each item, a few at a time. */
export async function inParallel<Item>(
  items: readonly Item[],
  workers: number,
  job: (item: Item) => Promise<unknown>,
): Promise<void> {
  const queue = [...items]
  await Promise.all(
    Array.from({length: workers}, async () => {
      for (let item = queue.shift(); item !== undefined; item = queue.shift()) await job(item)
    }),
  )
}

/** Each kind of page, and the cases that stretch it. */
const libraryPages: Readonly<Record<string, string>> = {
  home: '/',
  'home-why': '/?why=on',
  topic: '/topics/heart-attack',
  'topic-why': '/topics/heart-attack?why=on',
  'topic-autotag': '/topics/heart-attack?why=on&judge=on&tags=autotag',
  'topic-two-broader': '/topics/stroke',
  'topic-many-narrower': '/topics/infections?why=on',
  'topic-top': '/topics/conditions',
  'topic-long-name': '/topics/anti-inflammatory-pain-relievers',
  'topic-long-word': '/topics/electrocardiogram',
  'topic-no-articles': '/topics/heat-safety?why=on',
  article: '/articles/heart-attack-signs-in-women',
  'article-why': '/articles/heart-attack-signs-in-women?why=on',
  'article-judge': '/articles/heart-attack-signs-in-women?why=on&judge=on',
  'article-no-topics': '/articles/how-we-write-these-articles?why=on',
  search: '/search?q=MI',
  'search-why': '/search?q=heart+disease&why=on',
  'search-hidden-name': '/search?q=tylenol',
  'search-no-results': '/search?q=heat+stroke',
  'search-no-topic': '/search?q=spoon&why=on',
  'search-two-topics': '/search?q=diabetes+and+depression',
  'search-names-like': '/search?q=blood+pressure',
  'search-empty': '/search',
  'not-found': '/topics/nothing-here',
}

const catalogPages: Readonly<Record<string, string>> = {
  home: '/',
  'home-why': '/?why=on',
  subject: '/subjects/hydrology',
  'subject-why': '/subjects/hydrology?why=on',
  'subject-autotag': '/subjects/hydrology?why=on&judge=on&tags=autotag',
  'subject-method': '/subjects/spatial-analysis',
  'subject-top': '/subjects/health-sciences',
  'subject-two-broader': '/subjects/public-health-informatics?why=on',
  'subject-long-word': '/subjects/speech-language-pathology',
  'subject-long-name': '/subjects/environment?why=on',
  program: '/programs/inland-waters',
  'program-long-title': '/programs/nursing-degree-completion-for-working-rns?why=on',
  'program-no-subjects': '/programs/exploratory-studies?why=on',
  course: '/courses/buried-valleys',
  'course-why': '/courses/buried-valleys?why=on',
  person: '/people/rosalind-achebe-stone',
  'person-judge': '/people/rosalind-achebe-stone?why=on&judge=on',
  programs: '/programs',
  courses: '/courses',
  people: '/people?why=on',
  connections: '/connections',
  'map-course': '/connections/course/buried-valleys',
  'map-course-why': '/connections/course/buried-valleys?why=on',
  'map-person': '/connections/person/kwame-delacroix',
  'map-program-why': '/connections/program/master-of-landscape-architecture?why=on',
  'map-subject': '/connections/subject/hydrology',
  'map-subject-why': '/connections/subject/hydrology?why=on',
  'map-method': '/connections/subject/interviews',
  'map-no-subjects': '/connections/program/exploratory-studies',
  experts: '/experts',
  'experts-found': '/experts?q=hydrology',
  'experts-why': '/experts?q=GIS&why=on',
  'experts-two-parts': '/experts?q=public+health+surveys',
  'experts-none': '/experts?q=dentistry',
  search: '/search?q=water+science',
  'search-why': '/search?q=artificial+intelligence&why=on',
  'search-filtered': '/search?q=UX+design&type=course',
  'search-no-subject': '/search?q=bees&why=on',
  'search-names-like': '/search?q=water',
  'search-empty': '/search',
  'not-found': '/subjects/nothing-here',
}

const shopPages: Readonly<Record<string, string>> = {
  home: '/',
  'home-why': '/?why=on',
  'home-all': '/?all=on',
  sentence: '/?help=dry-skin&made=ground-oats&stand=fragrance-free&step=cleanse',
  'sentence-two': '/?help=dry-skin&step=cleanse',
  'sentence-why': '/?help=dry-skin&made=oils-butters&why=on',
  'sentence-no-scent': '/?help=skin-concerns&scent=none&why=on',
  'sentence-longest':
    '/?help=hair-concerns&made=cleansing-bases&stand=small-batch&step=shampoo&open=stand',
  'sentence-nothing': '/?help=dry-skin&made=peppermint&stand=refillable&step=floss',
  'sentence-unknown': '/?help=gremlins',
  'open-help': '/?open=help',
  'open-made': '/?help=dry-skin&open=made',
  'open-step': '/?help=dry-skin&open=step&why=on',
  typed: '/?find=dandruff',
  'typed-open': '/?open=help&find=dry',
  'typed-elsewhere': '/?help=dry-skin&open=help&find=mint',
  'typed-none': '/?find=lavender',
  'typed-type': '/?step=floss&find=shampoo',
  'typed-product': '/?find=oatfield',
  'typed-certification': '/?find=vegan',
  'typed-many': '/?find=shea',
  'typed-filled': '/?help=flaky-scalp&said=dandruff',
  product: '/products/shea-cream-bar',
  'product-why': '/products/shea-cream-bar?why=on',
  'product-judge': '/products/argan-evening-face-oil?why=on&judge=on',
  'product-autotag': '/products/argan-evening-face-oil?why=on&judge=on&tags=autotag',
  'product-thin': '/products/two-stone-face-bar',
  'product-no-step': '/products/cedar-soap-dish?why=on',
  'product-long-title': '/products/steel-toothbrush-with-changing-heads',
  guide: '/guides/clay-masks-without-the-cracking',
  'guide-why': '/guides/clay-masks-without-the-cracking?why=on&judge=on',
  'guide-no-tags': '/guides/cutoff-dates-for-holiday-mail?why=on',
  term: '/terms/dry-skin',
  'term-why': '/terms/shea-butter?why=on',
  'term-top': '/terms/botanicals',
  'term-step': '/terms/exfoliate',
  'term-review-case': '/terms/fragrance-free?why=on',
  'review-case': '/?stand=fragrance-free&why=on&judge=on&tags=autotag',
  collection: '/collections/bar-soaps',
  'collection-why': '/collections/toothpaste-and-tooth-tablets?why=on',
  'not-found': '/terms/nothing-here',
}

const travelPages: Readonly<Record<string, string>> = {
  year: '/',
  'year-why': '/?why=on',
  'year-month': '/?when=october',
  'year-two': '/?when=october&for=hiking',
  'year-three': '/?when=may&for=wildlife-watching&how=ethical-wildlife-viewing&why=on',
  'year-winter': '/?when=january',
  'year-country': '/?in=japan',
  'year-no-photo': '/?in=australia&why=on',
  'year-nothing': '/?when=december&for=cycling&how=trail-care',
  'year-unknown': '/?when=smarch',
  'year-open': '/?open=for',
  'year-open-chosen': '/?for=festivals&open=how',
  'year-autotag': '/?for=hiking&why=on&judge=on&tags=autotag',
  typed: '/?find=walking',
  'typed-hyphen': '/?find=scotland&when=may',
  'typed-instead': '/?find=trekking&for=cycling&when=december',
  'typed-none': '/?find=machu+picchu',
  'typed-chosen': '/?for=hiking&said=trekking',
  guide: '/guides/dark-nights-in-the-namib',
  'guide-why': '/guides/craft-villages-of-kutch?why=on',
  'guide-judge': '/guides/bhutans-valley-festivals?why=on&judge=on',
  'guide-two-seasons': '/guides/dairies-and-vinegar-lofts-of-emilia-romagna',
  'guide-no-interest': '/guides/kamikatsu-the-town-that-sorts-everything?why=on',
  'guide-no-photo': '/guides/uluru-from-the-ground',
  story: '/stories/i-put-the-camera-away',
  'story-why': '/stories/a-wheelchair-in-the-cloud-forest?why=on&judge=on',
  'story-short': '/stories/low-tide',
  'story-no-interest': '/stories/two-hundred-seedlings',
  stories: '/stories',
  'stories-why': '/stories?why=on',
  term: '/terms/stargazing',
  'term-why': '/terms/fair-work?why=on',
  'term-long': '/terms/ethical-wildlife-viewing',
  photographs: '/photographs',
  'not-found': '/guides/nothing-here',
}

export const samplePages = {
  health: libraryPages,
  university: catalogPages,
  shop: shopPages,
  travel: travelPages,
}[checked]
