import {openShops} from '../../lib/open.ts'
import {QUESTIONS, sites} from '../../settings.ts'
import {crawl, VIEWS} from '../crawl.ts'

/**
 * Every product, guide, term and collection in three views, the sentence with each blank open,
 * and every link on them. The site has to be running.
 *
 * Sentences link to thousands of others, so one found on the sentence's own page isn't opened
 * here. `sentences.ts` goes through those.
 */
const {
  reviewed: {products, guides, collections, vocabulary},
} = await openShops(sites.shop)
const {documents, concept} = sites.shop.paths
const paths = [
  '/',
  '/?all=on',
  ...QUESTIONS.map((question) => `/?open=${question}`),
  ...products.map(({slug}) => `${documents.product}/${slug}`),
  ...guides.map(({slug}) => `${documents.shopGuide}/${slug}`),
  ...collections.map(({slug}) => `${documents.collection}/${slug}`),
  ...vocabulary.concepts.map(({slug}) => `${concept}/${slug}`),
]
const isSentence = (path: string) => path === '/' || path.startsWith('/?')
await crawl(paths.flatMap(VIEWS), 'For demonstration only.', {
  opens: (link, from) => !isSentence(link) || !isSentence(from),
  // This one is there to show AutoTag's tags, whatever the page is showing.
  keepsSwitch: (link) => !link.startsWith(`/?stand=${sites.shop.scentFree}&why=on`),
})
