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

export const samplePages = {health: libraryPages, university: catalogPages}[checked]
