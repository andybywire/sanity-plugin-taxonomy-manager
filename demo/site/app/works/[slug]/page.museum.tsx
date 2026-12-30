import {PortableText, type PortableTextBlock} from '@portabletext/react'
import type {Metadata} from 'next'
import Link from 'next/link'
import {notFound} from 'next/navigation'
import type {CSSProperties} from 'react'

import {exhibitionPath, placePath, workPath} from '../../../components/museum/links.ts'
import {Behind, Page} from '../../../components/museum/Page.tsx'
import {Large} from '../../../components/museum/Picture.tsx'
import {RealSize} from '../../../components/museum/RealSize.tsx'
import {Judging, Themes} from '../../../components/museum/Themes.tsx'
import {Hung} from '../../../components/museum/Wall.tsx'
import {WhyLabel} from '../../../components/Why.tsx'
import {editAttribute} from '../../../lib/edit.ts'
import {workJsonLd} from '../../../lib/museum-jsonld.ts'
import {makerLines} from '../../../lib/makers.ts'
import {compareThemes, elsewhere, exhibitionsWith} from '../../../lib/museum.ts'
import {PLAIN_VIEW, readView, viewHref, type SearchParams} from '../../../lib/view.ts'
import {listed} from '../../../lib/words-for.ts'
import {getBody, getBothMuseums, getEditing, getMuseum, settings} from '../../museum-data.ts'

type Props = {params: Promise<{slug: string}>; searchParams: Promise<SearchParams>}

const slugIn = async (params: Props['params']) => decodeURIComponent((await params).slug)

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const work = (await getMuseum(PLAIN_VIEW)).work(await slugIn(params))
  const title = [work?.title, work?.by].filter(Boolean).join(', ')
  return {title: title || 'No page here', description: work?.description}
}

export default async function WorkPage({params, searchParams}: Props) {
  const view = readView(await searchParams)
  const slug = await slugIn(params)
  const museum = await getMuseum(view)
  const work = museum.work(slug)
  if (!work) notFound()

  const {on: editing} = await getEditing()
  const edit = editAttribute(editing, work.id, settings.types.work)
  const {title, record, picture, place, themes, by, makers} = work
  const shape = picture ? Math.round((picture.width / picture.height) * 100) / 100 : 1
  /** Too long to be made out if all of it is on the page at once. */
  const isScroll = shape > 5
  const shows = exhibitionsWith(museum, work)
  const others = elsewhere(museum, work)
  const data = workJsonLd(work, museum, shows)
  const body = await getBody('work', slug)
  const both = view.judge ? await getBothMuseums() : undefined
  const comparison = both && compareThemes(both.reviewed.work(slug)!, both.autotag.work(slug)!)
  const facts: [string, string | string[]][] = [
    [makers.length > 1 ? 'Makers' : 'Maker', makerLines(makers)],
    ['Date', record.date],
    ['Culture', record.culture],
    ['Type', record.type],
    ['Made of', record.technique],
    ['Department', record.department],
    ['Number', record.number],
    ['Credit', record.credit],
  ]

  return (
    <Page view={view} here={{path: workPath(work)}} data={data} at={themes}>
      <article
        className={`work${shape > 2.2 ? ' is-long' : ''}${isScroll ? ' is-scroll' : ''}${shape < 0.55 ? ' is-tall' : ''}`}
        style={{'--shape': shape} as CSSProperties}
      >
        <div className="work-seen">
          <div
            className="work-picture"
            {...(isScroll
              ? {
                  role: 'region',
                  'aria-label': 'Its picture, which goes on to the right',
                  tabIndex: 0,
                }
              : {})}
          >
            {picture ? (
              <Large
                picture={picture}
                sizes={isScroll ? '3400px' : shape > 2.2 ? '100vw' : '(width < 900px) 100vw, 66vw'}
                alt={title}
              />
            ) : (
              <p>The museum has no picture of this work.</p>
            )}
          </div>
          {isScroll && <p className="scroll-note">Longer than the page. Scroll along it.</p>}
          <RealSize work={work} view={view} />
          {shows.length > 0 && (
            <section className="shown-in" aria-labelledby="shown-in">
              <h2 id="shown-in">In {shows.length === 1 ? 'an exhibition' : 'exhibitions'}</h2>
              <ul>
                {shows.map((exhibition) => (
                  <li key={exhibition.id}>
                    <Link href={viewHref(exhibitionPath(exhibition), view)}>
                      {exhibition.title}
                    </Link>
                  </li>
                ))}
              </ul>
              <WhyLabel view={view}>
                {shows.length === 1 ? 'On its list' : 'On their lists'}, which an LLM generated
              </WhyLabel>
            </section>
          )}
        </div>
        <div className="work-told">
          <div className="work-says">
            <h1
              className={title.length > 90 ? 'is-long-title' : undefined}
              data-sanity={edit('title')}
            >
              {title}
            </h1>
            {by && <p className="work-by">{by}</p>}
            <p className="work-line">{[place, record.date].filter(Boolean).join(', ')}</p>
            <Themes
              themes={themes}
              view={view}
              none={
                view.tags === 'autotag'
                  ? 'AutoTag gave this one none.'
                  : 'None, so it’s in no room.'
              }
              edit={edit(settings.themes)}
            />
            <div className="text" data-sanity={edit('body')}>
              <PortableText value={body as PortableTextBlock[]} />
              <WhyLabel view={view}>The museum’s own text</WhyLabel>
            </div>
          </div>
          <section className="record" aria-labelledby="record">
            <h2 id="record">Record</h2>
            <dl>
              {facts.map(
                ([name, value]) =>
                  value.length > 0 && (
                    <div key={name}>
                      <dt>{name}</dt>
                      {[value].flat().map((one) => (
                        <dd key={one}>{one}</dd>
                      ))}
                    </div>
                  ),
              )}
            </dl>
            <p>
              <a href={record.url}>The Cleveland Museum of Art’s page for this work</a>. Its picture
              and record are CC0.
            </p>
            {place && (
              <p>
                <Link href={viewHref(placePath(place), view)}>More from {place}</Link>
              </p>
            )}
            <WhyLabel view={view}>Facts, from the museum’s own record</WhyLabel>
          </section>
          {comparison && <Judging comparison={comparison} view={view} />}
        </div>
      </article>

      {others.length > 0 && (
        <section className="elsewhere" aria-labelledby="elsewhere">
          <h2 id="elsewhere">The same themes, from somewhere else</h2>
          <WhyLabel view={view}>
            Works from another department and another place that share the most themes with this
            one, found by a rule
          </WhyLabel>
          <ul className="works">
            {others.map(({work: other, shared}) => (
              <Hung key={other.id} work={other} view={view}>
                <p className="shared">
                  Also {listed(shared.map(({label}) => label))}. From {other.record.department}.
                </p>
                <WhyLabel view={view}>
                  {shared.length === 1 ? 'One shared tag' : `${shared.length} shared tags`}
                </WhyLabel>
              </Hung>
            ))}
          </ul>
        </section>
      )}
      <Behind view={view} vocabulary={museum.vocabulary} themes={themes} data={data} />
    </Page>
  )
}
