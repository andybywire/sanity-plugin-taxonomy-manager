import {createContext} from 'react'

import type {AutoTagConfig} from './core/autoTag/config'
import type {FieldMarks} from './core/autoTag/marks'
import type {MatchChip} from './core/autoTag/matchChips'
import type {MarkKind} from './core/autoTag/records'
import type {ReleaseSummary} from './core/releases'
import type {ConceptInsert, RootConceptInsert} from './core/tree/insertConcept'
import type {ConceptMove} from './core/tree/moveConcept'
import type {TopConceptChange} from './core/tree/setTopConcept'
import type {ConceptVersions} from './core/versionStatus'
import type {ConceptSchemeDocument, DocumentConcepts, InputSelection, Options} from './types'

type TreeContextType = {
  globalVisibility?: {treeId: string; treeVisibility: 'open' | 'closed'}
  editControls?: boolean
  setEditControls?: (value: boolean) => void
  /**
   * The tree as currently rendered, including any optimistic edits. Rows read it
   * to decide whether a move is legal and to name the concepts involved, rather
   * than running a second query of their own. Only the structure Tree View
   * provides it; input trees never move anything.
   */
  concepts?: DocumentConcepts | null
  /**
   * Tagged-resource counts for the concepts in the tree, keyed by published id,
   * or `null` while the query is in flight. Only the governance view provides
   * it; the Tree View leaves it undefined.
   *
   * Held as a map the row looks itself up in, rather than annotated onto the
   * tree nodes, which is how the version status works and for the same reason:
   * the count is per-row and nothing propagates up the ancestor chain. (The branch
   * rollup that *would* propagate is deferred — see the feature backlog.)
   */
  usage?: ReadonlyMap<string, number> | null
  /**
   * The largest count in the scheme — the value a full-length bar stands for.
   * Taken over every term the query answered for, not the rows on screen, so
   * expanding or collapsing a branch cannot rescale the bars that remain.
   */
  usageMax?: number
}

export const SchemeContext = createContext<ConceptSchemeDocument | null>(null)
export const TreeContext = createContext<TreeContextType>({editControls: false})

/**
 * What the Tree View's markers and tooltip describe: every version of each
 * concept on screen, and the active releases — each `null` until its query
 * lands. Provided by `VersionStatusProvider`, which only the structure Tree
 * View mounts, so anywhere else — input trees, the governance view — it is
 * `undefined`, and that is how a row knows to draw no markers.
 */
export type VersionStatus = {
  /** Each concept's versions, by published id. */
  versions: ReadonlyMap<string, ConceptVersions> | null
  /** The active releases, by name. */
  releases: ReadonlyMap<string, ReleaseSummary> | null
}

export const VersionStatusContext = createContext<VersionStatus | undefined>(undefined)

/**
 * The active perspective name from `usePerspective().selectedPerspectiveName`
 * (provided by TreeView): `undefined` for the default drafts view, otherwise a
 * release name or `'published'`. Drives perspective-aware queries and the gating
 * of edit controls.
 */
export const ReleaseContext = createContext<string | undefined>(undefined)

/**
 * Plugin config the render tree needs at runtime. Provided around the structure
 * Tree View (see `createDefaultDocumentNode`); replaces the old `config.ts`
 * `getPluginConfig` singleton. Defaults to empty so input-component trees (which
 * never create concepts) render correctly without a provider.
 */
export type TaxonomyConfig = {
  ident?: Options['ident']
  /** Whether Auto Tag is on, and the project's rules. Absent means off. */
  autoTag?: AutoTagConfig
}
export const TaxonomyConfigContext = createContext<TaxonomyConfig>({})

/**
 * Connects the deep edit actions to Hierarchy's optimistic layer: removing a
 * concept marks its id so the tree prunes it instantly, and moving one records
 * the edge so the tree re-parents it instantly, both ahead of the live listener
 * catching up (see Hierarchy, core/tree/pruneConcepts and core/tree/moveConcept).
 * Each mark is paired with an unmark, used to roll the tree back when the
 * mutation fails. Defaults to no-ops, so trees rendered without the provider —
 * the input components, which never edit — behave normally.
 */
export type OptimisticTreeContextType = {
  markRemoved: (id: string) => void
  unmarkRemoved: (id: string) => void
  markMoved: (move: ConceptMove) => void
  unmarkMoved: (move: ConceptMove) => void
  markTopConcept: (change: TopConceptChange) => void
  unmarkTopConcept: (change: TopConceptChange) => void
  markInserted: (insert: ConceptInsert) => void
  unmarkInserted: (insert: ConceptInsert) => void
  markRootInserted: (insert: RootConceptInsert) => void
  unmarkRootInserted: (insert: RootConceptInsert) => void
}
export const OptimisticTreeContext = createContext<OptimisticTreeContextType>({
  markRemoved: () => undefined,
  unmarkRemoved: () => undefined,
  markMoved: () => undefined,
  unmarkMoved: () => undefined,
  markTopConcept: () => undefined,
  unmarkTopConcept: () => undefined,
  markInserted: () => undefined,
  unmarkInserted: () => undefined,
  markRootInserted: () => undefined,
  unmarkRootInserted: () => undefined,
})

/**
 * Whether the pane a view is drawn in is too narrow for its full layout.
 *
 * Provided by each component that owns a pane — the Tree View, the governance
 * view, AutoTag's panel (D104) and the dialog of a field with AutoTag (D107),
 * those two at thresholds of their own — from `useNarrowPane`, which
 * measures the element rather than the window: a pane is narrow on a phone and
 * it is narrow when an editor drags a column in on a wide screen.
 *
 * Defaults to `false`, so a tree rendered without a provider draws exactly what
 * the plugin drew before any of this existed. That is the right way round for a
 * default to fail: the full layout in a narrow pane is cramped, where the
 * narrow layout in a wide one would hide controls for no reason.
 */
export const NarrowPaneContext = createContext<boolean>(false)

/**
 * The field an input tree is choosing terms for, with the tree's labels for its
 * concepts. Rows read it to draw a held term as selected and to say what a
 * click will do — add, remove, or replace the term a reference field holds.
 *
 * Provided by `InputHierarchy` only when it is choosing for a field. `null`
 * everywhere else, which is how the Tree View's move picker keeps its plain
 * `Select "X"` rows: nothing there is held, and nothing is toggled.
 */
export type InputSelectionContextValue = InputSelection & {labels: ReadonlyMap<string, string>}
export const InputSelectionContext = createContext<InputSelectionContextValue | null>(null)

/**
 * What AutoTag's last search found for the field an input tree is choosing for
 * (D98). A row reads it to draw its concept's chip, and to open when a new set
 * arrives with a match beneath it.
 *
 * Provided by `DocumentSearch`, around the dialog of a field that has AutoTag.
 * `null` everywhere else, the Tree View's move picker included.
 */
export type FieldMatchesContextValue = {
  /** By the concept's published id. Empty before a search. */
  chips: ReadonlyMap<string, MatchChip>
  /** Names the search they came from, or `null` before one: a new value is a new set. */
  arrival: string | null
}
export const FieldMatchesContext = createContext<FieldMatchesContextValue | null>(null)

/**
 * What's pinned and blocked in the field an input tree is choosing for (#306),
 * which a row's button shows and changes. Provided with
 * {@link FieldMatchesContext}, and `null` everywhere it is.
 */
export type FieldMarksContextValue = {
  /** By published id, or `null` until they're read. */
  marks: FieldMarks | null
  /** Set or clear one. `label` names the concept if it can't be saved. */
  mark: (concept: string, label: string, kind: MarkKind, set: boolean) => void
  /** They're set in the drafts view alone: a release's shows them. */
  canMark: boolean
}
export const FieldMarksContext = createContext<FieldMarksContextValue | null>(null)
