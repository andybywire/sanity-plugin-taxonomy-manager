import type {Metadata} from 'next'
import Form from 'next/form'
import Link from 'next/link'

import {itemPath} from '../../components/catalog/links.ts'
import {Found} from '../../components/catalog/Found.tsx'
import {Behind, Page} from '../../components/catalog/Page.tsx'
import {Entries, Row} from '../../components/catalog/Rows.tsx'
import {branches} from '../../lib/branch.ts'
import {ofKind} from '../../lib/catalog.ts'
import {listJsonLd} from '../../lib/catalog-jsonld.ts'
import {evidenceReason, findExperts, type Evidence, type Step} from '../../lib/experts.ts'
import {topicsNamedLike} from '../../lib/search.ts'
import {param, readView, viewHref, viewParams, type SearchParams} from '../../lib/view.ts'
import type {Concept} from '../../lib/vocabulary.ts'
import {count, listed} from '../../lib/words-for.ts'
import {getCatalog, settings} from '../catalog-data.ts'

type Props = {searchParams: Promise<SearchParams>}

export async function generateMetadata({searchParams}: Props): Promise<Metadata> {
  const query = param(await searchParams, 'q').trim()
  return {title: query ? `Experts: ${query}` : 'Find an expert'}
}

const GROUPS: [Step, string, string][] = [
  ['same', 'Closest', 'Tagged with exactly this'],
  ['narrower', 'Within it', 'Tagged with a narrower subject'],
  ['related', 'Next to it', 'Tagged with a related subject'],
  ['teaches', 'Teaching it', 'Not tagged with it, but teaches a course that is'],
  ['words', 'By their words', 'The words are in their profile'],
]

const sayWhere = (evidence: Evidence, whose: string) =>
  'tag' in evidence
    ? `Tagged in ${evidence.tag.label}, ${whose}`
    : evidence.step === 'teaches'
      ? 'Linked to the course by hand, and the course by its tag'
      : 'Found as text, not by a subject'

export default async function Experts({searchParams}: Props) {
  const params = await searchParams
  const query = param(params, 'q').trim()
  const view = readView(params)
  const catalog = await getCatalog(view)
  const {vocabulary} = catalog
  const {parts, subjects, experts} = findExperts(catalog, query)
  const concepts = subjects.map(({concept}) => concept)
  const alike = concepts.length === 0 ? topicsNamedLike(vocabulary, query).slice(0, 6) : []
  const departments = new Set(experts.flatMap(({person}) => person.facts.department ?? []))
  const whose = view.tags === 'autotag' ? 'given by AutoTag' : 'reviewed'
  const people = (concept: Concept) => ofKind(catalog.within(concept), 'person').length
  const methods = vocabulary.concepts.filter(
    (concept) => catalog.isMethod(concept) && !concept.isTop,
  )
  const areas = vocabulary.tops.filter((concept) => !catalog.isMethod(concept))
  const data = listJsonLd(
    'SearchResultsPage',
    {
      name: query ? `Experts: ${query}` : 'Find an expert',
      url: query ? `/experts?${new URLSearchParams({q: query})}` : '/experts',
      about: concepts,
      items: experts.map(({person}) => person),
      path: itemPath,
    },
    vocabulary,
  )
  const byName = (names: Concept[]) => (
    <ul className="columns-list">
      {names.map((concept) => (
        <li key={concept.id}>
          <Link href={viewHref('/experts', view, {q: concept.label})}>{concept.label}</Link>{' '}
          <span className="quiet">{people(concept)}</span>
        </li>
      ))}
    </ul>
  )

  return (
    <Page view={view} here={{path: '/experts', params: query ? {q: query} : {}}} data={data}>
      <header className="title-block">
        <h1>Find an expert</h1>
        <Form className="big-search" action="/experts" prefetch={false}>
          <label htmlFor="expert-query">Who here knows about</label>
          <input
            key={query}
            id="expert-query"
            type="search"
            name="q"
            defaultValue={query}
            placeholder="A subject or a research method"
          />
          {Object.entries(viewParams(view)).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          <button type="submit">Find people</button>
        </Form>
      </header>
      {!query && (
        <>
          <Row name="Try" id="try">
            <ul className="examples">
              {settings.tryExperts.map((example) => (
                <li key={example}>
                  <Link href={viewHref('/experts', view, {q: example})}>{example}</Link>
                </li>
              ))}
            </ul>
          </Row>
          <Row name="By research method" id="methods" note="With how many people use each">
            {byName(methods)}
          </Row>
          <Row name="By subject area" id="areas" note="With how many people are in each">
            {byName(areas)}
          </Row>
        </>
      )}
      {query && (
        <>
          {subjects.length > 0 && <Found subjects={subjects} view={view} related />}
          <p className="summary">
            {experts.length === 0
              ? `Nobody here is tagged with ${concepts.length > 0 ? listed(concepts.map(({label}) => label)) : 'that'}, or says it in their profile.`
              : `${count(experts.length, 'person', 'people')} in ${count(departments.size, 'department')}.`}
          </p>
          {experts.length === 0 && concepts.length > 1 && (
            <Row name="One at a time" id="each">
              {byName(concepts)}
            </Row>
          )}
          {alike.length > 0 && (
            <Row name="Subjects with these words in a name" id="alike">
              {byName(alike)}
            </Row>
          )}
          {GROUPS.map(([step, name, note]) => {
            const found = experts.filter((expert) => expert.step === step)
            if (found.length === 0) return null
            return (
              <Row key={step} name={name} count={found.length} note={note} id={step}>
                <Entries
                  view={view}
                  entries={found.map(({person, evidence}) => ({
                    item: person,
                    reason: [...new Set(evidence.map(evidenceReason))].join('. '),
                    why: [...new Set(evidence.map((one) => sayWhere(one, whose)))].join('. '),
                  }))}
                />
              </Row>
            )
          })}
          {experts.length === 0 && parts.length > 0 && alike.length === 0 && (
            <Row name="Research methods" id="instead" note="Or look by one of these">
              {byName(methods)}
            </Row>
          )}
        </>
      )}
      <Behind
        view={view}
        treeTitle="Where these subjects sit in the vocabulary"
        tree={branches(vocabulary, concepts)}
        data={data}
        about={concepts}
      />
    </Page>
  )
}
