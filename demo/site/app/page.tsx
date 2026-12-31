import {ArticleList} from '../components/ArticleList.tsx'
import {Frame} from '../components/Frame.tsx'
import {TopicSign} from '../components/Sign.tsx'
import {BehindThePage, JsonLdScript, WhyLabel} from '../components/Why.tsx'
import {branches} from '../lib/branch.ts'
import {homeJsonLd} from '../lib/jsonld.ts'
import {readView, type SearchParams} from '../lib/view.ts'
import {count} from '../lib/words-for.ts'
import {getLibrary, settings} from './data.ts'

export default async function Home({searchParams}: {searchParams: Promise<SearchParams>}) {
  const view = readView(await searchParams)
  const library = await getLibrary(view)
  const {vocabulary} = library
  const start = settings.startHere.flatMap((slug) => library.bySlug.get(slug) ?? [])
  const data = homeJsonLd(settings, vocabulary)

  return (
    <Frame view={view} here={{path: '/'}}>
      <JsonLdScript data={data} />
      <section className="panel directory">
        <div className="panel-face">
          <h1>{settings.name}</h1>
          <p className="panel-lead">{settings.welcome}</p>
          <WhyLabel view={view}>
            The {vocabulary.tops.length} top topics of the vocabulary, {vocabulary.scheme.title}.
            Each counts the articles tagged with it or anything beneath it.
          </WhyLabel>
          <ul className="directory-signs">
            {vocabulary.tops.map((concept) => (
              <li key={concept.id}>
                <TopicSign concept={concept} view={view} library={library} look="plain" />
              </li>
            ))}
          </ul>
        </div>
      </section>
      {start.length > 0 && (
        <section className="block" aria-labelledby="start">
          <h2 id="start">Start here</h2>
          <ArticleList
            view={view}
            items={start.map((article) => ({
              article,
              why: article.primary
                ? `Picked by hand. Its primary topic is ${article.primary.label}`
                : 'Picked by hand',
            }))}
          />
        </section>
      )}
      <BehindThePage
        view={view}
        treeTitle="The top of the vocabulary"
        tree={branches(vocabulary, vocabulary.tops, {beneath: false})}
        data={data}
        about={[]}
      />
      {view.why && (
        <p className="fine">
          {count(library.articles.length, 'article')} and{' '}
          {count(vocabulary.concepts.length, 'topic')} in all.
        </p>
      )}
    </Frame>
  )
}
