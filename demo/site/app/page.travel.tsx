import type {Metadata} from 'next'
import Link from 'next/link'
import {redirect} from 'next/navigation'

import {FindBox} from '../components/FindBox.tsx'
import {Choose} from '../components/travel/Choose.tsx'
import {KeepPlace} from '../components/travel/KeepPlace.tsx'
import {guidePath, termPath, yearHref, type Open} from '../components/travel/links.ts'
import {Offers} from '../components/travel/Offers.tsx'
import {Behind, Page, taggedBy} from '../components/travel/Page.tsx'
import {Months, YearRows} from '../components/travel/Year.tsx'
import {WhyLabel} from '../components/Why.tsx'
import {MONTHS} from '../lib/season.ts'
import {findOffers, whyChosen} from '../lib/travel-find.ts'
import {yearJsonLd} from '../lib/travel-jsonld.ts'
import type {Guide} from '../lib/travel.ts'
import {param, PLAIN_VIEW, readView, viewHref, viewParams, type SearchParams} from '../lib/view.ts'
import {count, listed} from '../lib/words-for.ts'
import {
  choiceParams,
  chosen,
  drops,
  fits,
  monthOptions,
  readChoices,
  said as inWords,
  termOptions,
} from '../lib/year.ts'
import {WAYS} from '../settings.ts'
import {getTravel, settings} from './travel-data.ts'

type Props = {searchParams: Promise<SearchParams>}

export async function generateMetadata({searchParams}: Props): Promise<Metadata> {
  const {choices} = readChoices(await searchParams, await getTravel(PLAIN_VIEW))
  return chosen(choices).length > 0 ? {title: `Guides ${inWords(choices)}`} : {}
}

export default async function Year({searchParams}: Props) {
  const params = await searchParams
  const view = readView(params)
  const travel = await getTravel(view)
  const {choices, unknown} = readChoices(params, travel)
  const {countryNames} = settings
  const open = WAYS.find((way): way is Open => way === param(params, 'open'))

  const typed = param(params, 'find').trim().slice(0, 80)
  const offers = typed ? findOffers(travel, typed, {chosen: choices, countryNames}) : undefined
  if (offers && param(params, 'go') === 'on') {
    // Enter, or Find. With one thing it can mean, that's chosen, or opened if it's a guide.
    const {only} = offers
    redirect(
      !only
        ? yearHref(choices, view, {open, find: typed})
        : 'guide' in only
          ? viewHref(guidePath(only.guide), view)
          : yearHref({...choices, ...only.choices}, view, {said: typed}),
    )
  }
  const said = param(params, 'said').trim().slice(0, 80)
  const why = said
    ? whyChosen(findOffers(travel, said, {chosen: {}, countryNames}), said, choices)
    : undefined

  const asked = chosen(choices)
  const isAsked = asked.length > 0
  const found = travel.guides.filter((guide) => fits(guide, choices))
  const rest = isAsked ? travel.guides.filter((guide) => !fits(guide, choices)) : []
  const terms = WAYS.flatMap((way) => choices[way] ?? [])
  const offered = found.length === 0 ? drops(travel, choices) : []

  const reasons = (guide: Guide) =>
    [
      ...(terms.length > 0 ? [taggedBy(terms, view)] : []),
      ...(choices.when === undefined
        ? []
        : [`In season in ${MONTHS[choices.when]}: “${guide.season.text}”`]),
      ...(choices.in ? [`Its country is ${choices.in}`] : []),
    ].join('. ')

  const here = {
    path: '/',
    params: {
      ...choiceParams(choices),
      ...(open ? {open} : {}),
      ...(typed ? {find: typed} : {}),
      ...(why ? {said} : {}),
    },
  }
  const data = yearJsonLd(
    {url: yearHref(choices, PLAIN_VIEW), name: `Guides ${inWords(choices)}`, about: terms},
    travel,
    found,
  )

  return (
    <Page
      view={view}
      here={here}
      data={data}
      lead={
        <header className="masthead is-year">
          <div>
            <h1>{settings.name}</h1>
            <FindBox
              value={typed}
              keep={{...choiceParams(choices), ...(open ? {open} : {}), ...viewParams(view)}}
              label="Find a place or a reason to go"
              placeholder={settings.trySearches[0]}
              live
              filled={why ? said : undefined}
            />
          </div>
          {WAYS.map((way) => (
            <Choose
              key={way}
              way={way}
              options={termOptions(travel, choices, way)}
              choices={choices}
              open={open}
              view={view}
            />
          ))}
        </header>
      }
    >
      <KeepPlace choices={JSON.stringify(choiceParams(choices))} said={why ? said : ''} />
      {offers && <Offers offers={offers} typed={typed} choices={choices} view={view} />}

      <div
        id="year"
        className={choices.when === undefined ? 'year' : 'year has-month'}
        style={{'--month': choices.when} as React.CSSProperties}
      >
        <Months options={monthOptions(travel, choices)} choices={choices} view={view}>
          When can you go?
        </Months>

        {/* Always here, so that a screen reader hears it change. */}
        <div className={isAsked || unknown.length > 0 ? 'found' : 'found is-empty'}>
          <div role="status">
            {(isAsked || unknown.length > 0) && (
              <h2 id="found" tabIndex={-1}>
                {!isAsked
                  ? `All ${travel.guides.length} guides`
                  : found.length === 0
                    ? `No guides ${inWords(choices)}`
                    : `${count(found.length, 'guide')} ${inWords(choices)}`}
              </h2>
            )}
          </div>
          {(isAsked || unknown.length > 0) && (
            <p>
              {why && <span>{why} </span>}
              {unknown.length > 0 && (
                <span>
                  The address asks for {listed(unknown.map((slug) => `“${slug}”`))}, which isn’t
                  here to choose.{' '}
                </span>
              )}
              {terms.length > 0 && (
                <span>
                  More about{' '}
                  {terms.map((term, at) => (
                    <span key={term.id}>
                      {at > 0 && ' and '}
                      <Link href={viewHref(termPath(term), view)}>{term.label}</Link>
                    </span>
                  ))}
                  .{' '}
                </span>
              )}
              {isAsked && (
                <Link href={yearHref({}, view)} scroll={false}>
                  Clear
                </Link>
              )}
            </p>
          )}
          {offered.length > 0 && (
            <ul className="drops" aria-label="With less chosen">
              {offered.map(({drop, choices: left, count: number}) => (
                <li key={drop.join()}>
                  <Link href={yearHref(left, view)} scroll={false}>
                    {count(number, 'guide')} {inWords(left)}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        {!isAsked && view.why && (
          <div className="year-why">
            <WhyLabel view={view}>
              Each strip is a guide’s best season, a fact filled in by hand. The rows run by when
              each season starts
            </WhyLabel>
          </div>
        )}
        {found.length > 0 && (
          <YearRows
            guides={found}
            isWide={isAsked}
            ahead={isAsked ? {wide: 5, phone: 2} : {wide: 7, phone: 4}}
            view={view}
            name={isAsked ? `Guides ${inWords(choices)}` : 'Every guide, by when its season starts'}
            why={isAsked ? reasons : undefined}
          />
        )}
        {rest.length > 0 && (
          <section className="rest" aria-labelledby="rest">
            <h2 id="rest">{found.length > 0 ? `The other ${rest.length}` : 'Every guide'}</h2>
            <YearRows guides={rest} view={view} name="Guides that don’t fit" outline />
          </section>
        )}
      </div>
      <Behind view={view} travel={travel} terms={terms} data={data} />
    </Page>
  )
}
