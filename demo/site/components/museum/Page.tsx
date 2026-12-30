import Link from 'next/link'
import type {ReactNode} from 'react'

import {getBothMuseums, getEditing, getMuseum, settings} from '../../app/museum-data.ts'
import {branches} from '../../lib/branch.ts'
import {planOf} from '../../lib/building.ts'
import type {JsonLd} from '../../lib/jsonld.ts'
import {compareThemes} from '../../lib/museum.ts'
import {viewHref, viewParams, type View} from '../../lib/view.ts'
import type {Concept, Vocabulary} from '../../lib/vocabulary.ts'
import {FindBox} from '../FindBox.tsx'
import {WhyBar, WhySwitch, type Here} from '../ViewControls.tsx'
import {JsonLdScript, JsonText, Tree} from '../Why.tsx'
import {COLLECTION_PATH, EXHIBITIONS_PATH, PLAN_PATH, roomPath} from './links.ts'
import {SmallPlan} from './Plan.tsx'

/** #### Page: what every page has: the notice, the way home, a place to type, and the switch. */
export async function Page({
  view,
  here,
  data,
  at = [],
  typed = '',
  children,
}: {
  view: View
  here: Here
  data?: JsonLd
  /** The rooms to mark on the small plan. */
  at?: readonly Concept[]
  /** On the plan's own page, what's in the box. */
  typed?: string
  children: ReactNode
}) {
  const editing = await getEditing()
  const {reviewed, autotag} = await getBothMuseums()
  const isPlan = here.path === PLAN_PATH
  const isHome = here.path === '/'
  const judged = reviewed.works.filter(({themes}) => themes.length > 0)
  const exact = judged.filter((work) => {
    const {added, removed} = compareThemes(work, autotag.work(work.slug)!)
    return added.length + removed.length === 0
  }).length
  return (
    <>
      <a className="skip" href="#content">
        Skip to content
      </a>
      <section className="topbar" aria-label="Notice and settings">
        <p>{settings.notice}</p>
        <WhySwitch here={here} view={view} />
      </section>
      <WhyBar here={here} view={view}>
        <strong>Yellow says why.</strong> Each label gives the reason a thing is on the page. The
        vocabulary and the page’s data are at the end.
        {view.judge &&
          ` AutoTag gave exactly the reviewed themes to ${exact} of the ${judged.length} works that have any.`}
      </WhyBar>
      <header className="masthead">
        {isHome ? (
          <h1 className="site-name">{settings.name}</h1>
        ) : (
          <Link className="site-name" href={viewHref('/', view)}>
            {settings.name}
          </Link>
        )}
        <nav aria-label="Site">
          {(
            [
              [COLLECTION_PATH, 'Collection'],
              [EXHIBITIONS_PATH, 'Exhibitions'],
              ...(isHome || isPlan ? [[PLAN_PATH, 'Floor plan']] : []),
            ] as const
          ).map(([path, name]) => (
            <Link
              key={path}
              href={viewHref(path, view)}
              aria-current={here.path === path ? 'page' : undefined}
            >
              {name}
            </Link>
          ))}
        </nav>
        {!isHome && <Find view={view} typed={typed} live={isPlan} />}
        {!isPlan && !isHome && (
          <SmallPlan plan={planOf(await getMuseum(view))} view={view} here={at} />
        )}
      </header>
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
            Sizes are about right, and not exact. They come from the museum’s own measurements, and
            a rule found the edges of each work in its photograph.
          </p>
          {editing.on && (
            <p>
              {editing.drafts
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

/** #### Find: the word box. What a word finds is on the plan, where it lights up its rooms. */
export const Find = ({
  view,
  typed = '',
  live = false,
}: {
  view: View
  typed?: string
  live?: boolean
}) => (
  <FindBox
    value={typed}
    keep={viewParams(view)}
    label="Find a theme, place, artist or work"
    placeholder={settings.trySearches[0]}
    live={live}
    action={PLAN_PATH}
  />
)

/** Who made the exhibitions, wherever one is shown. The words are Andy's. */
export const GENERATED = 'Exhibition inclusion lists and descriptions are LLM generated.'

/** Where the themes came from, beside wherever they're shown. The words are Andy's choice. */
export const ChosenBy = async ({view}: {view: View}) => (
  <p className="chosen-by">
    {view.tags === 'autotag'
      ? 'Themes given by AutoTag, from each work’s text. Nobody has checked them.'
      : `From a taxonomy of ${(await getMuseum(view)).vocabulary.concepts.length} themes. An LLM matched them to the works, and no curator has checked them.`}
  </p>
)

/** #### Behind: the "why" view's last part: where the page's themes sit, and the page's data. */
export function Behind({
  view,
  vocabulary,
  themes,
  data,
}: {
  view: View
  vocabulary: Vocabulary
  /** The ones this page is about. */
  themes: readonly Concept[]
  data: JsonLd
}) {
  if (!view.why) return null
  return (
    <section className="behind" aria-label="Behind this page">
      {themes.length > 0 && (
        <div className="behind-tree">
          <h2>Where {themes.length === 1 ? 'it sits' : 'they sit'} in the vocabulary</h2>
          <Tree
            branches={branches(vocabulary, themes)}
            view={view}
            path={(slug) => roomPath({slug})}
          />
          <p>
            One list of {vocabulary.concepts.length} themes, in three levels. A theme can have more
            than one above it.
          </p>
        </div>
      )}
      <div className="behind-data">
        <h2>How other systems read this page</h2>
        <p>
          This data travels with the page, as JSON-LD. It names themes by identifiers that stay the
          same if the wording changes, so another system can tell when two pages mean the same
          thing. What a work is made of, and which museum it belongs to, are kept apart from them,
          as facts.
        </p>
        <JsonText data={data} />
      </div>
    </section>
  )
}
