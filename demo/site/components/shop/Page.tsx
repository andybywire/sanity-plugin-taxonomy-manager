import Link from 'next/link'
import type {ReactNode} from 'react'

import {getBothShops, getEditing, settings} from '../../app/shop-data.ts'
import {branches} from '../../lib/branch.ts'
import type {JsonLd} from '../../lib/jsonld.ts'
import {contradictsItsList} from '../../lib/scents.ts'
import type {Shop} from '../../lib/shop.ts'
import {viewHref, viewParams, type View} from '../../lib/view.ts'
import type {Concept} from '../../lib/vocabulary.ts'
import {WhyBar, WhySwitch, type Here} from '../ViewControls.tsx'
import {JsonLdScript, JsonText, Tree} from '../Why.tsx'
import {FindBox} from './FindBox.tsx'
import {collectionPath, termPath} from './links.ts'

/** Where AutoTag's Fragrance-Free tags can be seen beside what each product lists. */
export const REVIEW_CASE = `/?stand=${settings.scentFree}&why=on&judge=on&tags=autotag`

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
  /** The sentence, on the page that has it. It sits in the masthead, on the same orange. */
  lead?: ReactNode
  children: ReactNode
}) {
  const editing = await getEditing()
  const {reviewed, autotag} = await getBothShops()
  const contradicted = autotag.products.filter(contradictsItsList).length
  return (
    <>
      <a className="skip" href="#content">
        Skip to content
      </a>
      <header className={lead ? 'masthead has-sentence' : 'masthead'}>
        <div className="masthead-bar">
          <Link className="site-name" href={viewHref('/', view)}>
            {settings.name}
          </Link>
          <p className="notice">{settings.notice}</p>
          <WhySwitch here={here} view={view} />
        </div>
        {lead ?? (
          <FindBox
            value=""
            keep={viewParams(view)}
            label="Something for"
            placeholder={settings.trySearches[0]}
          />
        )}
      </header>
      <WhyBar here={here} view={view}>
        <strong>Light blue says why.</strong> Each label gives the reason a thing is on the page.
        The vocabularies and the page’s data are at the end.
        {view.judge && (
          <>
            {' '}
            For the best case for reviewing tags, see{' '}
            <Link href={REVIEW_CASE}>
              the {contradicted} things AutoTag called Fragrance-Free that list a scent
            </Link>
            .
          </>
        )}
      </WhyBar>
      <main id="content" tabIndex={-1}>
        {data && <JsonLdScript data={data} />}
        {children}
      </main>
      <footer className="site-footer">
        {/* The sentence's own page has these in full. */}
        {!lead && (
          <>
            <h2 id="shop-by">Look by type</h2>
            <nav aria-labelledby="shop-by">
              <ul>
                {reviewed.collections.map((collection) => (
                  <li key={collection.id}>
                    <Link href={viewHref(collectionPath(collection), view)}>
                      {collection.title}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href={`${viewHref('/', view, {all: 'on'})}#guides`}>
                    All {reviewed.guides.length} guides
                  </Link>
                </li>
              </ul>
            </nav>
          </>
        )}
        <h2>About this site</h2>
        <div>
          <p>{settings.about}</p>
          <p>{settings.aboutTags[view.tags]}</p>
          {editing.on && (
            <p>
              {settings.readFrom === 'files'
                ? 'Reading the package’s files, not the dataset, so an edit in Studio won’t show. See demo/site/README.md. '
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

/** #### Behind: the "why" view's last part: where the page's terms sit, and its data. */
export function Behind({
  view,
  shop,
  terms,
  beneath = false,
  data,
}: {
  view: View
  shop: Shop
  terms: readonly Concept[]
  /** Whether to show what's narrower than each, too. */
  beneath?: boolean
  data: JsonLd
}) {
  if (!view.why) return null
  const tree = branches(shop.vocabulary, terms, {beneath})
  return (
    <section className="behind" aria-label="Behind this page">
      {tree.length > 0 && (
        <div className="behind-tree">
          <h2>Where its terms sit in the vocabularies</h2>
          <Tree branches={tree} view={view} path={(slug) => termPath({slug})} />
        </div>
      )}
      <div className="behind-data">
        <h2>How other systems read this page</h2>
        <p>
          This data travels with the page, as JSON-LD. It names tags by identifiers that stay the
          same if the wording changes, so another system can tell when two pages mean the same
          thing. Prices, ingredients and certifications are kept apart, as facts.
        </p>
        <JsonText data={data} />
      </div>
    </section>
  )
}
