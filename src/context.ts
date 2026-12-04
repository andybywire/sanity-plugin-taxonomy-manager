import {createContext} from 'react'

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
   * Which drafted concepts in the tree also have a published version, each
   * with when it was last published, or `null` while the query is still in
   * flight. Paired with each node's `_originalId` it gives the row its
   * publication status (see `core/publicationStatus`), and the date is the
   * `Published` line of its tooltip. Watched once for the whole tree rather
   * than per row, and left undefined wherever the markers are gated off —
   * input trees and release perspectives.
   */
  publishedAt?: ReadonlyMap<string, string> | null
  /**
   * Tagged-resource counts for the concepts in the tree, keyed by published id,
   * or `null` while the query is in flight. Only the governance view provides
   * it; the Tree View leaves it undefined.
   *
   * Held as a map the row looks itself up in, rather than annotated onto the
   * tree nodes, which is how `publishedAt` works and for the same reason: the
   * count is per-row and nothing propagates up the ancestor chain. (The branch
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
export type TaxonomyConfig = {ident?: Options['ident']}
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
 * Whether the pane the tree is drawn in is too narrow for its full layout.
 *
 * Provided by each component that owns a pane — the Tree View, the governance
 * view, and the hierarchy browser the inputs open — from `useNarrowPane`, which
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
