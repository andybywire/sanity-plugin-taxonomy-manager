import type {FoundTopic} from '../../lib/search.ts'
import type {View} from '../../lib/view.ts'
import type {Concept} from '../../lib/vocabulary.ts'
import {listed} from '../../lib/words-for.ts'
import {SubjectLink} from './Rows.tsx'

/** Subjects to name before saying how many more. */
const NAMED = 4

const some = (concepts: readonly Concept[], what: string) => {
  const names = concepts.map(({label}) => label)
  const rest = names.length - NAMED
  return listed(rest > 1 ? [...names.slice(0, NAMED), `${rest} more ${what} subjects`] : names)
}

/** How a search came to a subject. **A hidden name is never said.** */
function explain({concept, by, name}: FoundTopic): string {
  if (by === 'hidden') return `Showing results for ${concept.label}.`
  if (by === 'other') return `${name} is another name for ${concept.label}.`
  return `${concept.label} is a subject in this catalog.`
}

/** #### Found: the subjects a search named, and what else that brings in. */
export const Found = ({
  subjects,
  view,
  related = false,
}: {
  subjects: readonly FoundTopic[]
  view: View
  /** Whether related subjects count here. */
  related?: boolean
}) => (
  <section className="found" aria-label="Subjects in this search">
    {subjects.map((found) => {
      const {concept, narrower} = found
      const near = related ? concept.related : []
      return (
        <div key={concept.id}>
          <div>
            <p className="found-name">{explain(found)}</p>
            {narrower.length > 0 && <p>Also looking under {some(narrower, 'narrower')}.</p>}
            {near.length > 0 && <p>And beside it, at {some(near, 'related')}.</p>}
          </div>
          <SubjectLink concept={concept} view={view} />
        </div>
      )
    })}
  </section>
)
