import {chromium, type Browser} from 'playwright-core'

import {SITE_URL} from '../settings.ts'

/** Where the running site is. The checks don't start it. */
export const site = process.env.SITE_URL ?? SITE_URL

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
export const samplePages: Readonly<Record<string, string>> = {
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
