import type {Comparison} from '../lib/library.ts'
import type {View} from '../lib/view.ts'
import type {Concept} from '../lib/vocabulary.ts'
import {TopicSign} from './Sign.tsx'

/** #### Judging: AutoTag's tags on one article, against the reviewed ones. */
export function Judging({kept, added, removed, view}: Comparison & {view: View}) {
  const groups: [string, string, Concept[]][] = [
    ['AutoTag gave, and the review kept', 'None', kept],
    ['The review added', 'Nothing', added],
    ['The review removed', 'Nothing', removed],
  ]
  return (
    <section className="judging" aria-labelledby="judging">
      <h2 id="judging">AutoTag and the review</h2>
      <dl>
        {groups.map(([title, none, concepts]) => (
          <div key={title}>
            <dt>{title}</dt>
            {concepts.length === 0 && <dd className="judging-none">{none}</dd>}
            {concepts.map((concept) => (
              <dd key={concept.id}>
                <TopicSign concept={concept} view={view} look="plain" />
              </dd>
            ))}
          </div>
        ))}
      </dl>
    </section>
  )
}
