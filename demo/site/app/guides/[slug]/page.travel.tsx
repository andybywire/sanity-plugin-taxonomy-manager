import {PortableText, type PortableTextBlock} from '@portabletext/react'
import type {Metadata} from 'next'
import Link from 'next/link'
import {notFound} from 'next/navigation'

import {guidePath, yearHref} from '../../../components/travel/links.ts'
import {Behind, Page} from '../../../components/travel/Page.tsx'
import {Credit, NoPicture, Picture} from '../../../components/travel/Picture.tsx'
import {StoryRows} from '../../../components/travel/Stories.tsx'
import {Judging, Tags} from '../../../components/travel/Tags.tsx'
import {Squares} from '../../../components/travel/Year.tsx'
import {WhyLabel} from '../../../components/Why.tsx'
import {editAttribute} from '../../../lib/edit.ts'
import {guideJsonLd} from '../../../lib/travel-jsonld.ts'
import {alike, allTags, compareTravelTags, storiesOf} from '../../../lib/travel.ts'
import {PLAIN_VIEW, readView, viewHref, type SearchParams} from '../../../lib/view.ts'
import {count, listed} from '../../../lib/words-for.ts'
import {fitting, inCountry, monthOptions} from '../../../lib/year.ts'
import {getBody, getBothTravels, getEditing, getTravel, settings} from '../../travel-data.ts'

type Props = {params: Promise<{slug: string}>; searchParams: Promise<SearchParams>}

const slugIn = async (params: Props['params']) => decodeURIComponent((await params).slug)

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const guide = (await getTravel(PLAIN_VIEW)).guide(await slugIn(params))
  return {title: guide?.title ?? 'No page here', description: guide?.description}
}

/** A map of the place, at a scale that shows the country around it. */
const mapOf = ({lat, lng}: {lat: number; lng: number}) =>
  `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=6/${lat}/${lng}`

export default async function GuidePage({params, searchParams}: Props) {
  const view = readView(await searchParams)
  const slug = await slugIn(params)
  const travel = await getTravel(view)
  const guide = travel.guide(slug)
  if (!guide) notFound()

  const {on: editing} = await getEditing()
  const edit = editAttribute(editing, guide.id, settings.types.guide)
  const data = guideJsonLd(guide, travel)
  const body = await getBody('guide', slug)
  const near = alike(travel, guide)
  const stories = storiesOf(travel, guide)
  const {photo, season, location, country, region} = guide
  const others = fitting(travel, {in: country}).length - 1
  const both = view.judge ? await getBothTravels() : undefined
  const comparison =
    both && compareTravelTags(both.reviewed.guide(slug)!, both.autotag.guide(slug)!)

  return (
    <Page view={view} here={{path: guidePath(guide)}} data={data}>
      <article>
        {photo && (
          <figure className="hero" data-sanity={edit('image')}>
            <Picture photo={photo} size={{sizes: '100vw', range: [600, 1920]}} first />
            <figcaption>
              <Credit photo={photo} />
            </figcaption>
          </figure>
        )}
        {/* With no photograph, the title has its place, and is as large as one. */}
        <header className={photo ? 'title' : 'title is-hero'}>
          <h1 data-sanity={edit('title')}>{guide.title}</h1>
          {!photo && (
            <WhyLabel view={view}>
              No photograph in this guide’s own field, so none is shown
            </WhyLabel>
          )}
        </header>

        <section className="season" aria-labelledby="season">
          <div data-sanity={edit('bestSeason')}>
            <h2 id="season">Best season</h2>
            <p>{season.text || 'Not given'}</p>
          </div>
          <Squares guide={guide} options={monthOptions(travel, {})} view={view} />
          <WhyLabel view={view}>
            {season.months.length > 0
              ? 'A fact, filled in by hand as text and read into months'
              : 'This text can’t be read into months, so no square is filled'}
          </WhyLabel>
        </section>

        <div className="guide">
          <div className="text" data-sanity={edit('body')}>
            <p className="lead" data-sanity={edit('shortDescription')}>
              {guide.description}
            </p>
            <PortableText value={body as PortableTextBlock[]} />
          </div>
          <div className="beside">
            <Tags one={guide} view={view} edit={edit} />
            <section aria-labelledby="where" className="where">
              <h2 id="where">Where it is</h2>
              <p data-sanity={edit('region')}>{[region, country].filter(Boolean).join(', ')}</p>
              <ul>
                {location && (
                  <li>
                    <a href={mapOf(location)}>See it on OpenStreetMap</a>
                  </li>
                )}
                {others > 0 && (
                  <li>
                    <Link href={yearHref({in: country}, view)}>
                      {count(others, 'other guide')} {inCountry(country)}
                    </Link>
                  </li>
                )}
              </ul>
              <WhyLabel view={view}>Facts, filled in by hand</WhyLabel>
            </section>
          </div>
        </div>
        {comparison && <Judging comparison={comparison} view={view} />}
      </article>

      {near.length > 0 && (
        <section className="near" aria-labelledby="near">
          <h2 id="near">For the same reasons</h2>
          <WhyLabel view={view}>
            The guides that share the most tags with this one, found by a rule
          </WhyLabel>
          <ul>
            {near.map(({guide: other, shared}) => (
              <li key={other.id}>
                {other.photo ? (
                  <Picture
                    photo={other.photo}
                    size={{sizes: '(width < 1000px) 50vw, 25vw', range: [180, 1000]}}
                  />
                ) : (
                  <NoPicture guide={other} />
                )}
                <h3>
                  <Link href={viewHref(guidePath(other), view)}>{other.title}</Link>
                </h3>
                <p>{listed(shared.map(({label}) => label))}</p>
                <WhyLabel view={view}>
                  {count(shared.length, 'shared tag')}
                  {guide.picked.includes(other) ? '. The guide’s writer picked it too' : ''}
                </WhyLabel>
              </li>
            ))}
          </ul>
        </section>
      )}
      {stories.length > 0 && (
        <section className="stories" aria-labelledby="stories">
          <h2 id="stories">
            {stories.length === 1 ? 'A story that mentions it' : 'Stories that mention it'}
          </h2>
          <StoryRows
            stories={stories}
            view={view}
            why={() => 'Linked by hand: the story mentions this guide'}
          />
        </section>
      )}
      <Behind view={view} travel={travel} terms={allTags(guide)} data={data} />
    </Page>
  )
}
