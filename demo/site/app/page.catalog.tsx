import Form from 'next/form'
import Link from 'next/link'

import {mapPath, itemPath, subjectPath} from '../components/catalog/links.ts'
import {Behind, Page} from '../components/catalog/Page.tsx'
import {Row} from '../components/catalog/Rows.tsx'
import {WhyLabel} from '../components/Why.tsx'
import {branches} from '../lib/branch.ts'
import {ofKind} from '../lib/catalog.ts'
import {listJsonLd} from '../lib/catalog-jsonld.ts'
import {mapAroundItem} from '../lib/connections.ts'
import {readView, viewHref, viewParams, type SearchParams} from '../lib/view.ts'
import {KINDS} from '../settings.ts'
import {getCatalog, settings} from './catalog-data.ts'

const NAMES = {program: 'Programs', course: 'Courses', person: 'People'} as const

export default async function Home({searchParams}: {searchParams: Promise<SearchParams>}) {
  const view = readView(await searchParams)
  const catalog = await getCatalog(view)
  const {vocabulary} = catalog
  const data = listJsonLd(
    'WebSite',
    {name: settings.name, url: '/', about: vocabulary.tops, path: itemPath},
    vocabulary,
  )
  const maps = settings.tryMaps.flatMap(({kind, slug}) => {
    const item = kind === 'subject' ? undefined : catalog.find(kind, slug)
    return item ? [mapAroundItem(catalog, item)] : []
  })

  return (
    <Page view={view} here={{path: '/'}} data={data}>
      <section className="cover is-home">
        <h1>{settings.name}</h1>
        <p className="cover-lead">{settings.welcome}</p>
      </section>
      <Row
        name="Subject areas"
        id="areas"
        note={
          <WhyLabel view={view}>
            The {vocabulary.tops.length} top subjects of the vocabulary, {vocabulary.scheme.title}.
            Each counts everything tagged with it or anything beneath it
          </WhyLabel>
        }
      >
        <table className="areas">
          <thead>
            <tr>
              <th scope="col">
                <span className="unseen">Subject area</span>
              </th>
              {KINDS.map((kind) => (
                <th scope="col" key={kind}>
                  {NAMES[kind]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {vocabulary.tops.map((concept) => (
              <tr key={concept.id}>
                <th scope="row">
                  <Link href={viewHref(subjectPath(concept), view)}>{concept.label}</Link>
                </th>
                {KINDS.map((kind) => (
                  <td key={kind} data-name={NAMES[kind]}>
                    {ofKind(catalog.within(concept), kind).length}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Row>
      <Row name="The whole catalog" id="everything">
        <ul className="indexes">
          {KINDS.map((kind) => (
            <li key={kind}>
              <Link href={viewHref(settings.kinds[kind].path, view)}>
                <span className="indexes-count">{ofKind(catalog.articles, kind).length}</span>{' '}
                {settings.kinds[kind].names[1]}
              </Link>
            </li>
          ))}
        </ul>
      </Row>
      <Row name="Find an expert" id="expert">
        <Form className="big-search" action="/experts" prefetch={false}>
          <label htmlFor="expert-query">Who here knows about</label>
          <input id="expert-query" type="search" name="q" placeholder="hydrology" />
          {Object.entries(viewParams(view)).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          <button type="submit">Find people</button>
        </Form>
      </Row>
      {maps.length > 0 && (
        <Row name="Connections" id="connections" note="What subjects join that no one linked">
          <ul className="claims">
            {maps.map(({focus, claim}) => (
              <li key={focus.id}>
                <p>{claim}</p>
                <Link href={viewHref(mapPath(focus), view)}>Map around {focus.label}</Link>
              </li>
            ))}
          </ul>
        </Row>
      )}
      <Behind
        view={view}
        treeTitle="The top of the vocabulary"
        tree={branches(vocabulary, vocabulary.tops, {beneath: false})}
        data={data}
      />
    </Page>
  )
}
