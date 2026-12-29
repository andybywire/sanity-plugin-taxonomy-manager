import Link from 'next/link'

import {settings} from '../../app/travel-data.ts'
import type {Tagged, TravelComparison} from '../../lib/travel.ts'
import {viewHref, type View} from '../../lib/view.ts'
import type {Concept} from '../../lib/vocabulary.ts'
import {WAYS} from '../../settings.ts'
import {WhyLabel} from '../Why.tsx'
import {termPath} from './links.ts'

type Edit = (path: string) => string | undefined

/** #### Tags: why you'd go, and what's done responsibly, as links. */
export const Tags = ({one, view, edit}: {one: Tagged; view: View; edit: Edit}) => (
  <div className="tags">
    {WAYS.map((way) => (
      <section
        key={way}
        aria-labelledby={`tags-${way}`}
        data-sanity={edit(settings.ways[way].field)}
      >
        <h2 id={`tags-${way}`}>{settings.ways[way].says}</h2>
        {one.tags[way].length === 0 ? (
          <p className="tags-none">Nothing tagged</p>
        ) : (
          <ul>
            {one.tags[way].map((concept) => (
              <li key={concept.id}>
                <Link href={viewHref(termPath(concept), view)}>{concept.label}</Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    ))}
    <WhyLabel view={view}>
      {view.tags === 'autotag' ? 'Tags, given by AutoTag' : 'Tags, from the reviewed set'}
    </WhyLabel>
  </div>
)

/** #### Judging: AutoTag's tags on one page, against the reviewed ones. */
export const Judging = ({
  comparison: {kept, added, removed},
  view,
}: {
  comparison: TravelComparison
  view: View
}) => (
  <section className="judging" aria-labelledby="judging">
    <h2 id="judging">AutoTag and the review</h2>
    <p>
      “The review” is the tags each page was written to have, standing in for a person’s. Nobody has
      reviewed them yet.
    </p>
    <dl>
      {(
        [
          ['AutoTag gave, and the review kept', kept],
          ['The review added', added],
          ['The review removed', removed],
        ] as [string, Concept[]][]
      ).map(([title, concepts]) => (
        <div key={title}>
          <dt>{title}</dt>
          {concepts.length === 0 && <dd>None</dd>}
          {concepts.map((concept) => (
            <dd key={concept.id}>
              <Link href={viewHref(termPath(concept), view)}>{concept.label}</Link>
            </dd>
          ))}
        </div>
      ))}
    </dl>
  </section>
)
