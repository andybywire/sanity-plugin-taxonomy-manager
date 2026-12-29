import Link from 'next/link'
import type {ReactNode} from 'react'

import {getBothTravels, getEditing, settings} from '../../app/travel-data.ts'
import type {JsonLd} from '../../lib/jsonld.ts'
import {compareTravelTags, type Travel} from '../../lib/travel.ts'
import {viewHref, viewParams, type View} from '../../lib/view.ts'
import type {Concept} from '../../lib/vocabulary.ts'
import {WAYS} from '../../settings.ts'
import {FindBox} from '../FindBox.tsx'
import {WhyBar, WhySwitch, type Here} from '../ViewControls.tsx'
import {JsonLdScript, JsonText} from '../Why.tsx'
import {PHOTOGRAPHS_PATH, STORIES_PATH, termPath} from './links.ts'

/** #### Page: what every page has: the notice, the way back, a place to type, and the switch. */
export async function Page({
  view,
  here,
  data,
  lead,
  children,
}: {
  view: View
  here: Here
  data?: JsonLd
  /** The year's own masthead, in place of the small one. */
  lead?: ReactNode
  children: ReactNode
}) {
  const editing = await getEditing()
  const {reviewed, autotag} = await getBothTravels()
  const pages = [...reviewed.guides, ...reviewed.stories]
  const exact = pages.filter(({slug, tags}) => {
    const given = autotag.guide(slug) ?? autotag.story(slug)
    if (!given) return false
    const {added, removed} = compareTravelTags({tags}, given)
    return added.length + removed.length === 0
  }).length
  return (
    <>
      <a className="skip" href="#content">
        Skip to content
      </a>
      <section className="topbar" aria-label="Notice and settings">
        <p>{settings.notice}</p>
        <nav aria-label="Site">
          <Link
            href={viewHref(STORIES_PATH, view)}
            aria-current={here.path === STORIES_PATH ? 'page' : undefined}
          >
            Stories
          </Link>
        </nav>
        <WhySwitch here={here} view={view} />
      </section>
      <WhyBar here={here} view={view}>
        <strong>Blue says why.</strong> Each label gives the reason a thing is on the page. The
        vocabularies and the page’s data are at the end.
        {view.judge &&
          ` AutoTag gave exactly the reviewed tags to ${exact} of the ${pages.length} guides and stories.`}
      </WhyBar>
      {lead ?? (
        <header className="masthead">
          <Link className="site-name" href={viewHref('/', view)}>
            {settings.name}
          </Link>
          <FindBox
            value=""
            keep={viewParams(view)}
            label="Find a place, a month or a reason to go"
            placeholder={settings.trySearches[0]}
          />
        </header>
      )}
      <main id="content" tabIndex={-1}>
        {data && <JsonLdScript data={data} />}
        {children}
      </main>
      <footer className="site-footer">
        <h2>About this site</h2>
        <div>
          <p>{settings.about}</p>
          <p>{settings.aboutTags[view.tags]}</p>
          <p>
            <Link href={viewHref(PHOTOGRAPHS_PATH, view)}>
              Every photograph, its author and its license
            </Link>
          </p>
          {editing.on && (
            <p>
              {settings.readsFrom === 'package'
                ? 'Showing the package’s own files beside Studio, so changes made there don’t show yet. '
                : editing.drafts
                  ? 'Showing drafts, for Presentation. '
                  : 'Showing published content beside Studio. Drafts need a token: see demo/site/README.md. '}
              <a href="/api/draft-mode/disable">Leave this mode</a>
            </p>
          )}
        </div>
      </footer>
    </>
  )
}

/** #### Behind: the "why" view's last part: the two vocabularies, and the page's data. */
export function Behind({
  view,
  travel,
  terms,
  data,
}: {
  view: View
  travel: Travel
  /** The ones this page is about. */
  terms: readonly Concept[]
  data: JsonLd
}) {
  if (!view.why) return null
  return (
    <section className="behind" aria-label="Behind this page">
      <div className="behind-terms">
        <h2>The two vocabularies</h2>
        <p>
          Two flat lists, {travel.vocabularies.for.concepts.length} terms and{' '}
          {travel.vocabularies.how.concepts.length}.
          {terms.length > 0 && ' This page’s own are marked.'}
        </p>
        {WAYS.map((way) => {
          const {scheme, concepts} = travel.vocabularies[way]
          return (
            <div key={way}>
              <h3>{scheme.title}</h3>
              <ul>
                {concepts.map((concept) => (
                  <li key={concept.id}>
                    <Link
                      href={viewHref(termPath(concept), view)}
                      className={terms.includes(concept) ? 'is-here' : undefined}
                    >
                      {concept.label}
                      {terms.includes(concept) && <span className="unseen"> (this page)</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </div>
      <div className="behind-data">
        <h2>How other systems read this page</h2>
        <p>
          This data travels with the page, as JSON-LD. It names tags by identifiers that stay the
          same if the wording changes, so another system can tell when two pages mean the same
          thing. Where a place is, and whose a photograph is, are kept apart from them, as facts.
        </p>
        <JsonText data={data} />
      </div>
    </section>
  )
}

/** Why a guide or a story is listed, by whichever set of tags is showing. */
export const taggedBy = (concepts: readonly Concept[], view: View): string =>
  `Tagged ${concepts.map(({label}) => label).join(' and ')}${view.tags === 'autotag' ? ' by AutoTag' : ''}`
