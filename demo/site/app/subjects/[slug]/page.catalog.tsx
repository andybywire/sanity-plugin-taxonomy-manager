import type {Metadata} from 'next'
import Link from 'next/link'
import {notFound} from 'next/navigation'
import type {CSSProperties} from 'react'

import {itemPath, mapPath, subjectPath} from '../../../components/catalog/links.ts'
import {Behind, Page} from '../../../components/catalog/Page.tsx'
import {Entries, Row} from '../../../components/catalog/Rows.tsx'
import {WhyLabel} from '../../../components/Why.tsx'
import {branches} from '../../../lib/branch.ts'
import {ofKind, type Catalog, type Item} from '../../../lib/catalog.ts'
import {subjectJsonLd} from '../../../lib/catalog-jsonld.ts'
import {editAttribute} from '../../../lib/edit.ts'
import {nearestWithArticles} from '../../../lib/library.ts'
import {PLAIN_VIEW, param, readView, viewHref, type SearchParams} from '../../../lib/view.ts'
import {ancestors, type Concept} from '../../../lib/vocabulary.ts'
import {listed} from '../../../lib/words-for.ts'
import {KINDS, type Kind} from '../../../settings.ts'
import {getCatalog, getEditing} from '../../catalog-data.ts'

type Props = {params: Promise<{slug: string}>; searchParams: Promise<SearchParams>}

const NAMES = {program: 'Programs', course: 'Courses', person: 'People'} as const
/** Past this many of a kind, a list is cut and offers the rest. */
const SHOWN = 8

const findSubject = async (params: Props['params'], {vocabulary}: Catalog) =>
  vocabulary.bySlug.get(decodeURIComponent((await params).slug))

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const concept = await findSubject(params, await getCatalog(PLAIN_VIEW))
  return {title: concept?.label ?? 'No page here', description: concept?.definition}
}

export default async function SubjectPage({params, searchParams}: Props) {
  const search = await searchParams
  const view = readView(search)
  const catalog = await getCatalog(view)
  const concept = await findSubject(params, catalog)
  if (!concept) notFound()

  const path = subjectPath(concept)
  const all = param(search, 'all') === 'on'
  const method = catalog.isMethod(concept)
  const within = catalog.within(concept)
  const direct = new Set(catalog.tagged(concept))
  const kinds: Kind[] = method ? ['person', 'course', 'program'] : [...KINDS]
  const nearby = within.length === 0 ? nearestWithArticles(catalog, concept) : []
  const why = (item: Item) => {
    const tag = item.tags.find((one) => one.concept === concept)
    if (tag) return tag.says
    const under = item.tags.find((one) => ancestors(one.concept).has(concept))
    return under && `${under.says}, narrower than ${concept.label}`
  }

  const data = subjectJsonLd(concept, catalog, path, itemPath)
  const {on: editing} = await getEditing()
  const edit = editAttribute(editing, concept.id, 'skosConcept')
  const longest = Math.max(...concept.label.split(/[\s-]/).map((word) => word.length))

  const steps: [string, string, Concept[], string][] = [
    ['narrower', 'Narrower', concept.narrower, `Placed under ${concept.label} in the vocabulary`],
    [
      'related',
      'Related',
      concept.related,
      'Marked as related in the vocabulary, across its branches',
    ],
  ]

  return (
    <Page view={view} here={{path, ...(all ? {params: {all: 'on'}} : {})}} data={data}>
      <section className="cover">
        {concept.broader.length > 0 && (
          <nav className="cover-broader" aria-label="Broader subjects">
            <ul>
              {concept.broader.map((broader) => (
                <li key={broader.id}>
                  <Link href={viewHref(subjectPath(broader), view)}>{broader.label}</Link>
                </li>
              ))}
            </ul>
            <WhyLabel view={view}>
              {concept.broader.length > 1
                ? `The vocabulary places ${concept.label} under both`
                : `The vocabulary places ${concept.label} under it`}
            </WhyLabel>
          </nav>
        )}
        <h1 style={{'--longest': longest} as CSSProperties} data-sanity={edit('prefLabel')}>
          {concept.label}
        </h1>
        <div className="cover-foot">
          <div>
            {concept.altLabels.length > 0 && (
              <p className="cover-names" data-sanity={edit('altLabel')}>
                Also called {listed(concept.altLabels)}
              </p>
            )}
            {concept.definition && (
              <p className="cover-definition" data-sanity={edit('definition')}>
                {concept.definition}
              </p>
            )}
          </div>
          <Link
            className="button"
            href={viewHref(mapPath({kind: 'subject', slug: concept.slug}), view)}
          >
            Map its connections
          </Link>
        </div>
        {steps.map(
          ([key, name, concepts, reason]) =>
            concepts.length > 0 && (
              <nav className="cover-steps" key={key} aria-labelledby={key}>
                <div>
                  <h2 id={key}>{name}</h2>
                  <WhyLabel view={view}>{reason}</WhyLabel>
                </div>
                <ul>
                  {concepts.map((other) => (
                    <li key={other.id}>
                      <Link href={viewHref(subjectPath(other), view)}>
                        {other.label}{' '}
                        <span className="cover-count">
                          {catalog.within(other).length}
                          <span className="unseen"> entries</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ),
        )}
      </section>

      {within.length === 0 && (
        <Row name="Nothing yet" id="nothing">
          <p>No program, course or person is tagged {concept.label}.</p>
          {nearby.length > 0 && (
            <>
              <p>The nearest subjects that have some:</p>
              <ul className="subject-links">
                {nearby.map(({concept: near}) => (
                  <li key={near.id}>
                    <Link className="subject-link" href={viewHref(subjectPath(near), view)}>
                      {near.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Row>
      )}
      {kinds.map((kind) => {
        const items = ofKind(within, kind).sort(
          (a, b) => Number(direct.has(b)) - Number(direct.has(a)),
        )
        if (items.length === 0) return null
        const shown = all ? items : items.slice(0, SHOWN)
        const name = method && kind === 'person' ? 'People who use it' : NAMES[kind]
        return (
          <Row key={kind} name={name} count={items.length} id={kind}>
            <Entries view={view} entries={shown.map((item) => ({item, why: why(item)}))} />
            {shown.length < items.length && (
              <p className="show-all">
                <Link href={`${viewHref(path, view, {all: 'on'})}#${kind}`}>
                  Show all {items.length} {NAMES[kind].toLowerCase()}
                </Link>
              </p>
            )}
          </Row>
        )
      })}
      <Behind
        view={view}
        treeTitle="Where it sits in the vocabulary"
        tree={branches(catalog.vocabulary, [concept])}
        data={data}
        about={[concept]}
      />
    </Page>
  )
}
