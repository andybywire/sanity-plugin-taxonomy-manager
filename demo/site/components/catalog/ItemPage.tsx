import {PortableText, type PortableTextBlock} from '@portabletext/react'
import type {Metadata} from 'next'
import Link from 'next/link'
import {notFound} from 'next/navigation'
import type {CSSProperties} from 'react'

import {getBody, getBothCatalogs, getCatalog, getEditing, settings} from '../../app/catalog-data.ts'
import {branches} from '../../lib/branch.ts'
import {compareItemTags, ofKind, type Item, type Tag} from '../../lib/catalog.ts'
import {itemJsonLd} from '../../lib/catalog-jsonld.ts'
import {handReason, joinedBySubject, joinedReason} from '../../lib/connections.ts'
import {editAttribute} from '../../lib/edit.ts'
import {PLAIN_VIEW, readView, viewHref, type SearchParams} from '../../lib/view.ts'
import {count} from '../../lib/words-for.ts'
import {KINDS, type Kind} from '../../settings.ts'
import {WhyLabel} from '../Why.tsx'
import {itemPath, mapPath} from './links.ts'
import {Behind, Page} from './Page.tsx'
import {Entries, Row, SubjectLink} from './Rows.tsx'

export type ItemProps = {params: Promise<{slug: string}>; searchParams: Promise<SearchParams>}

/** Items of a kind to show that only subjects connect. The map and the subjects have the rest. */
const JOINED = 3

const KIND_NAMES = {program: 'Program', course: 'Course', person: 'Person'} as const
const JOINED_NAMES = {program: 'Programs', course: 'Courses', person: 'People'} as const

export const itemMetadata =
  (kind: Kind) =>
  async ({params}: ItemProps): Promise<Metadata> => {
    const {slug} = await params
    const item = (await getCatalog(PLAIN_VIEW)).find(kind, decodeURIComponent(slug))
    return {title: item?.title ?? 'No page here', description: item?.description}
  }

const byHandName = (item: Item, kind: Kind) =>
  item.kind === 'course' && kind === 'program'
    ? 'In these programs'
    : kind === 'person'
      ? 'Taught by'
      : item.kind === 'person'
        ? 'Teaches'
        : 'Its courses'

/** #### Item Page: a program, a course or a person. */
export async function ItemPage({kind, params, searchParams}: ItemProps & {kind: Kind}) {
  const view = readView(await searchParams)
  const catalog = await getCatalog(view)
  const item = catalog.find(kind, decodeURIComponent((await params).slug))
  if (!item) notFound()

  const body = await getBody(item)
  const path = itemPath(item)
  const {type, tags: fields, links} = settings.kinds[kind]
  const data = itemJsonLd(item, catalog, settings, itemPath)
  const {on: editing} = await getEditing()
  const edit = editAttribute(editing, item.id, type)
  const joined = joinedBySubject(catalog, item)
  const whose = view.tags === 'autotag' ? 'given by AutoTag' : 'reviewed'
  const both = view.judge ? await getBothCatalogs() : undefined
  const comparison =
    both &&
    compareItemTags(
      both.reviewed.find(kind, item.slug)?.tags ?? [],
      both.autotag.find(kind, item.slug)?.tags ?? [],
    )
  const longest = Math.max(...item.title.split(/[\s-]/).map((word) => word.length))
  const facts = settings.kinds[kind].facts.flatMap((name): [string, string][] =>
    name === 'code' || !item.facts[name] ? [] : [[name, item.facts[name]]],
  )
  const factText = (name: string, value: string) =>
    name === 'credits' ? count(Number(value), 'credit') : value

  return (
    <Page view={view} here={{path}} data={data}>
      <article>
        <header className="title-block">
          <p className="title-kind">
            {KIND_NAMES[kind]}
            {item.facts.code && <span data-sanity={edit('code')}>{item.facts.code}</span>}
          </p>
          <h1 style={{'--longest': longest} as CSSProperties} data-sanity={edit('title')}>
            {item.title}
          </h1>
          <p className="lead" data-sanity={edit('shortDescription')}>
            {item.description}
          </p>
          {facts.length > 0 && (
            <ul className="facts">
              {facts.map(([name, value]) => (
                <li key={name} data-sanity={edit(name)}>
                  {factText(name, value)}
                </li>
              ))}
            </ul>
          )}
        </header>
        <Row
          name="Subjects"
          id="subjects"
          note={
            <Link className="map-link" href={viewHref(mapPath(item), view)}>
              Map its connections
            </Link>
          }
        >
          {item.tags.length === 0 && (
            <p>
              {view.tags === 'autotag'
                ? `AutoTag gave this ${settings.kinds[kind].names[0]} no subjects.`
                : `This ${settings.kinds[kind].names[0]} has no subjects, so nothing leads to it from one.`}
            </p>
          )}
          <dl className="subject-fields">
            {fields.map(({field, label}) => {
              const tags = item.tags.filter((tag) => tag.field === field)
              if (tags.length === 0) return null
              const several = tags.length > 1 && label !== 'Expertise' ? `${label}s` : label
              return (
                <div key={field} data-sanity={edit(field)}>
                  <dt className={fields.length === 1 ? 'unseen' : undefined}>{several}</dt>
                  {tags.map(({concept}) => (
                    <dd key={concept.id}>
                      <SubjectLink concept={concept} view={view} />
                    </dd>
                  ))}
                  {view.why && (
                    <dd className="field-why">
                      <WhyLabel view={view}>
                        Tagged in {label}, {whose}
                      </WhyLabel>
                    </dd>
                  )}
                </div>
              )
            })}
          </dl>
          {comparison && (
            <section className="judging" aria-labelledby="judging">
              <h3 id="judging">AutoTag and the review</h3>
              <dl>
                {(
                  [
                    ['AutoTag gave, and the review kept', 'None', comparison.kept],
                    ['The review added', 'Nothing', comparison.added],
                    ['The review removed', 'Nothing', comparison.removed],
                  ] as [string, string, Tag[]][]
                ).map(([title, none, tags]) => (
                  <div key={title}>
                    <dt>{title}</dt>
                    {tags.length === 0 && <dd>{none}</dd>}
                    {tags.map(({concept, field, label}) => (
                      <dd key={field + concept.id}>
                        <SubjectLink concept={concept} view={view} />
                        {fields.length > 1 && <span className="judging-field"> {label}</span>}
                      </dd>
                    ))}
                  </div>
                ))}
              </dl>
            </section>
          )}
        </Row>
        <Row name={kind === 'person' ? 'Profile' : 'Description'} id="about">
          <div className="prose" data-sanity={edit('body')}>
            <PortableText value={(body ?? []) as PortableTextBlock[]} />
          </div>
        </Row>
      </article>

      {([...KINDS].reverse() as Kind[]).map((other) => {
        const items = [...ofKind(item.lists, other), ...ofKind(item.listedBy, other)]
        if (items.length === 0) return null
        return (
          <Row
            key={other}
            name={byHandName(item, other)}
            count={items.length}
            note="Linked by hand"
            id={`by-hand-${other}`}
          >
            <div data-sanity={links?.kind === other ? edit(links.field) : undefined}>
              <Entries
                view={view}
                entries={items.map((one) => ({
                  item: one,
                  why: `${handReason(one, item)}, linked by hand`,
                }))}
              />
            </div>
          </Row>
        )
      })}

      <section className="joined" aria-labelledby="joined">
        <div className="joined-head">
          <h2 id="joined">Joined by subject alone</h2>
          <p>
            {joined.length > 0
              ? 'No list links these, directly or through one other item. They meet only in the vocabulary.'
              : item.topics.length === 0
                ? 'Nothing, because there are no subjects here.'
                : 'Nothing. Whatever shares these subjects is already linked by hand.'}
          </p>
        </div>
        {KINDS.map((other) => {
          const items = joined.filter((one) => one.item.kind === other)
          if (items.length === 0) return null
          return (
            <Row
              key={other}
              name={JOINED_NAMES[other]}
              count={items.length}
              note={
                items.length > JOINED
                  ? `The closest ${JOINED}. The subjects above lead to more`
                  : undefined
              }
              id={`joined-${other}`}
            >
              <Entries
                view={view}
                entries={items.slice(0, JOINED).map((one) => ({
                  item: one.item,
                  reason: joinedReason(one),
                  why:
                    one.kind === 'shared'
                      ? `Meets at ${one.mine.concept.label}, with no link by hand`
                      : `Meets at ${one.mine.concept.label} and ${one.theirs.concept.label}, neighbors in the vocabulary, with no link by hand`,
                }))}
              />
            </Row>
          )
        })}
      </section>
      <Behind
        view={view}
        treeTitle="Where its subjects sit in the vocabulary"
        tree={branches(catalog.vocabulary, item.topics, {beneath: false})}
        data={data}
        about={item.topics}
      />
    </Page>
  )
}
