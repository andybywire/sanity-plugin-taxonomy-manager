import Link from 'next/link'

import {getCatalog, settings} from '../../app/catalog-data.ts'
import {ofKind, type Item} from '../../lib/catalog.ts'
import {listJsonLd} from '../../lib/catalog-jsonld.ts'
import {readView, viewHref, type SearchParams} from '../../lib/view.ts'
import type {Kind} from '../../settings.ts'
import {Behind, Page} from './Page.tsx'
import {itemPath} from './links.ts'
import {Entries, Row} from './Rows.tsx'

/** How each kind is grouped here: the way a university files it, not by subject. */
const GROUPS: Record<Kind, {title: string; lead: string; by: (item: Item) => string}> = {
  program: {
    title: 'Programs',
    lead: 'By degree, as the registrar files them.',
    by: ({facts}) => facts.degree ?? 'Other',
  },
  course: {
    title: 'Courses',
    lead: 'By code, as the registrar files them.',
    by: ({facts}) => facts.code?.split(' ')[0] ?? 'Other',
  },
  person: {
    title: 'People',
    lead: 'By department, as the org chart has them.',
    by: ({facts}) => facts.department ?? 'Other',
  },
}

/** #### Index Page: every item of one kind. */
export async function IndexPage({
  kind,
  searchParams,
}: {
  kind: Kind
  searchParams: Promise<SearchParams>
}) {
  const view = readView(await searchParams)
  const catalog = await getCatalog(view)
  const items = ofKind(catalog.articles, kind)
  const {title, lead, by} = GROUPS[kind]
  const {path} = settings.kinds[kind]
  const data = listJsonLd(
    'CollectionPage',
    {name: title, url: path, items, path: itemPath},
    catalog.vocabulary,
  )
  const groups = [...new Set(items.map(by))].sort((a, b) => a.localeCompare(b, 'en'))
  const inCode = (a: Item, b: Item) =>
    (a.facts.code ?? '').localeCompare(b.facts.code ?? '', 'en') ||
    a.title.localeCompare(b.title, 'en')
  return (
    <Page view={view} here={{path}} data={data}>
      <header className="title-block">
        <p className="title-kind">
          <span>{items.length}</span>
        </p>
        <h1>{title}</h1>
        <p className="lead">
          {lead}
          {kind === 'person' && (
            <>
              {' '}
              To find someone by what they know,{' '}
              <Link href={viewHref('/experts', view)}>look for an expert</Link>.
            </>
          )}
        </p>
      </header>
      {groups.map((group) => (
        <Row key={group} name={group} id={group.toLowerCase().replaceAll(/\W+/g, '-')}>
          <Entries
            view={view}
            entries={items
              .filter((item) => by(item) === group)
              .sort(inCode)
              .map((item) => ({
                item,
                why:
                  item.topics.length > 0
                    ? `Tagged ${item.topics.map(({label}) => label).join(', ')}`
                    : 'No subjects',
              }))}
          />
        </Row>
      ))}
      <Behind view={view} treeTitle="" tree={[]} data={data} />
    </Page>
  )
}
