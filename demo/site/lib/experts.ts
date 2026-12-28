import {ofKind, type Catalog, type Item, type Tag} from './catalog.ts'
import {findWords, readQuery, type FoundTopic, type Part} from './search.ts'
import {descendants, type Concept} from './vocabulary.ts'
import {tellingWords} from './words.ts'

/** Why someone is listed, the closest first. */
export type Evidence =
  /** Tagged with the subject itself. */
  | {step: 'same'; tag: Tag; wanted: Concept}
  | {step: 'narrower'; tag: Tag; wanted: Concept}
  | {step: 'related'; tag: Tag; wanted: Concept}
  /** Not tagged with it, but teaches a course that is. */
  | {step: 'teaches'; course: Item; concept: Concept; wanted: Concept}
  /** A word that isn't a subject's name, in their profile. */
  | {step: 'words'; words: string}

const STEPS = ['same', 'narrower', 'related', 'teaches', 'words'] as const
export type Step = (typeof STEPS)[number]

export type Expert = {
  person: Item
  /** At least one reason for each part of the search. */
  evidence: Evidence[]
  /** The farthest of the steps that met the search, which says how good a match it is. */
  step: Step
}

export type ExpertResults = {parts: Part[]; subjects: FoundTopic[]; experts: Expert[]}

/** Every way a person meets one subject, the closest first, and only the closest kind of step. */
function meet(person: Item, wanted: Concept): Evidence[] {
  const beneath = descendants(wanted)
  const tagged = (step: 'same' | 'narrower' | 'related', test: (concept: Concept) => boolean) =>
    person.tags.filter(({concept}) => test(concept)).map((tag) => ({step, tag, wanted}))
  const steps: Evidence[][] = [
    tagged('same', (concept) => concept === wanted),
    tagged('narrower', (concept) => beneath.has(concept)),
    tagged('related', (concept) => wanted.related.includes(concept)),
    person.listedBy.flatMap((course) => {
      const concept = course.topics.find((topic) => topic === wanted || beneath.has(topic))
      return concept ? [{step: 'teaches' as const, course, concept, wanted}] : []
    }),
  ]
  return steps.find((found) => found.length > 0) ?? []
}

/**
 * #### Find Experts
 * People by what they know, whatever their department. A search is read as it is on the search
 * page: a subject by any of its names, and what's left as words. Someone has to meet every part,
 * so "public health surveys" finds people who know the one and use the other.
 *
 * Those tagged with the subject itself come first, then with a narrower one, then a related one,
 * then people who only teach a course on it.
 */
export function findExperts(catalog: Catalog, query: string): ExpertResults {
  const parts = readQuery(catalog.vocabulary, query)
  const experts = ofKind(catalog.articles, 'person').flatMap((person): Expert[] => {
    const evidence: Evidence[] = []
    let farthest = 0
    for (const {topics, words} of parts) {
      const met: Evidence[] =
        topics.length > 0
          ? topics.flatMap(({concept}) => meet(person, concept))
          : findWords(person, tellingWords(words))
            ? [{step: 'words', words: words.map(({text}) => text).join(' ')}]
            : []
      if (met.length === 0) return []
      evidence.push(...met)
      farthest = Math.max(farthest, Math.min(...met.map(({step}) => STEPS.indexOf(step))))
    }
    return parts.length > 0 ? [{person, evidence, step: STEPS[farthest]}] : []
  })
  const closeness = ({evidence}: Expert) =>
    evidence.reduce((sum, {step}) => sum + STEPS.length - STEPS.indexOf(step), 0)
  return {
    parts,
    subjects: parts.flatMap(({topics}) => topics),
    experts: experts.sort(
      (a, b) =>
        STEPS.indexOf(a.step) - STEPS.indexOf(b.step) ||
        closeness(b) - closeness(a) ||
        a.person.title.localeCompare(b.person.title, 'en'),
    ),
  }
}

/** #### Evidence Reason: why someone is listed, in plain words. */
export function evidenceReason(evidence: Evidence): string {
  switch (evidence.step) {
    case 'same':
      return evidence.tag.says
    case 'narrower':
      return `${evidence.tag.says}, narrower than ${evidence.wanted.label}`
    case 'related':
      return `${evidence.tag.says}, related to ${evidence.wanted.label}`
    case 'teaches':
      return `Teaches ${evidence.course.title}, a course on ${evidence.concept.label}`
    case 'words':
      return `“${evidence.words}” is in their profile`
  }
}
