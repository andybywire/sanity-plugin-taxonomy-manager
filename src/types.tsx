import type {defineField, DocumentActionProps, ReferenceInputProps, useSchema} from 'sanity'

import type {HierarchyFieldKind} from './core/hierarchyField'

/*
 * Studio's own types, taken from `sanity` rather than from `@sanity/types`.
 *
 * `sanity` pins its own `@sanity/types`, and a copy the plugin asked for could
 * be another version: with the peer range spanning Studio 6 and 7, npm installed
 * 7.0.0 for the plugin beside a Studio 6's own, and a user's `defineField`
 * output stopped matching the plugin's options (#216). Taken from `sanity`, each
 * is the user's Studio's own, whatever installed it. Studio 7's `sanity` no
 * longer re-exports `@sanity/types`, so each is reached through an export both
 * majors publish.
 */

/** A schema field, as `defineField` makes one. */
export type FieldDefinition = ReturnType<typeof defineField>

/** A reference, as a reference field stores it. */
export type Reference = NonNullable<ReferenceInputProps['value']>

/** A stored document. */
export type SanityDocument = NonNullable<DocumentActionProps['published']>

/** A compiled schema type, as the Studio's schema holds it. */
export type SchemaType = NonNullable<ReturnType<ReturnType<typeof useSchema>['get']>>

export interface Options {
  baseUri?: string
  customConceptFields?: FieldDefinition[]
  customSchemeFields?: FieldDefinition[]
  /**
   * Built-in fields that not everyone needs. Each is hidden until it's turned
   * on here, or until it holds a value.
   */
  optionalFields?: {
    /** SKOS's five mapping properties, for links to other vocabularies. */
    mapping?: boolean
  }
  ident?: {
    pattern?: string
    length?: number
    prefix?: string
    regenUi?: boolean
  }
}

export interface ChildConceptTerm {
  prefLabel: string
  id: string
  _originalId?: string
  /**
   * When the version on screen was created and last written: the draft's when
   * the tree is read under drafts and one exists, the published document's
   * otherwise. Dates the Tree View's version tooltip.
   */
  _createdAt?: string
  _updatedAt?: string
  level?: number
  isOrphan?: boolean
  /**
   * True for a concept the scheme references that doesn't exist yet, drawn as
   * a `[new concept]` row that reopens it on `template`.
   */
  pending?: boolean
  template?: PendingConcept['template']
  /** True when this concept is among the current semantic recommendations. */
  recommended?: boolean
  /**
   * True when a descendant is recommended, or held by the field an input tree
   * is choosing for: the row opens on load to show it, in a tree that starts
   * collapsed. See `annotateRecommendations` and `revealSelected`.
   */
  hasMatchingDescendant?: boolean
  childConcepts?: ChildConceptTerm[]
}

export interface TopConceptTerm {
  prefLabel: string
  id: string
  _originalId?: string
  /**
   * When the version on screen was created and last written: the draft's when
   * the tree is read under drafts and one exists, the published document's
   * otherwise. Dates the Tree View's version tooltip.
   */
  _createdAt?: string
  _updatedAt?: string
  /**
   * True for a concept the scheme references that doesn't exist yet, drawn as
   * a `[new concept]` row that reopens it on `template`.
   */
  pending?: boolean
  template?: PendingConcept['template']
  /** True when this concept is among the current semantic recommendations. */
  recommended?: boolean
  /**
   * True when a descendant is recommended, or held by the field an input tree
   * is choosing for: the row opens on load to show it, in a tree that starts
   * collapsed. See `annotateRecommendations` and `revealSelected`.
   */
  hasMatchingDescendant?: boolean
  childConcepts?: ChildConceptTerm[]
}

/**
 * A concept the scheme references that doesn't exist yet: opened from the Tree
 * View and not edited, so Studio hasn't created it. Named by the template its
 * reference carries, which says where it belongs and how to reopen it. An
 * older plugin's reference carries none.
 */
export interface PendingConcept {
  id: string
  template: {id: string; params?: Record<string, string | number | boolean>} | null
}

export interface DocumentConcepts {
  topConcepts: TopConceptTerm[]
  concepts: ChildConceptTerm[]
  /**
   * References to concepts not yet created, from the trunk query only. The
   * Tree View files them into the tree as `[new concept]` rows
   * (`core/tree/pendingConcepts`); every other tree ignores them.
   */
  pendingTopConcepts?: PendingConcept[]
  pendingConcepts?: PendingConcept[]
}

export interface PrefLabelValue {
  value: string

  renderDefault: (props: PrefLabelValue) => React.ReactElement
}

export interface ConceptDetailLinkProps {
  concept: {
    id: string
    prefLabel: string
    childConcepts?: ChildConceptTerm[]
    level?: number
  }
}

export interface SkosConceptReference {
  _key: string
  _ref: string
  _type: 'reference'
  _strengthenOnPublish?: {
    type: 'skosConcept'
    template?: {id: string; params?: Record<string, string | number | boolean>}
  }
  _weak?: boolean
}

export interface SkosConceptDocument {
  _id: string
  _type: 'skosConcept'
  conceptId: string
  prefLabel: string
  baseIri: string | undefined
  broader: SkosConceptReference[]
  related: SkosConceptReference[]
  // Optional fields from the schema
  definition?: string
  example?: string
  scopeNote?: string
  altLabel?: string[]
  hiddenLabel?: string[]
  historyNote?: string
  editorialNote?: string
  changeNote?: string
}

export interface ConceptSchemeDocument extends SanityDocument {
  displayed: {
    _id: string
    _type: 'skosConceptScheme'
    title?: string
    description?: string
    baseIri?: string
    schemeId?: string
    topConcepts?: Array<{
      _key: string
      _ref: string
      _type: 'reference'
    }>
    concepts?: Array<{
      _key: string
      _ref: string
      _type: 'reference'
    }>
  }
}

/**
 * A semantic match score for a single concept, keyed by its published document id.
 * Produced by the recommendations seam and merged into the hierarchy tree by
 * `annotateRecommendations`. The GROQ `text::semanticSimilarity()` projection owns
 * this shape directly — no wrapper object, no document type.
 */
export interface ConceptRecommendation {
  conceptId: string
  score: number
}

/**
 * Configuration for the input components' semantic term recommendations. When
 * provided, opening the tree browser scores concepts against the dataset's
 * embeddings (via `text::semanticSimilarity()`) using the current values of the
 * referenced fields, and annotates matching terms with a relevance score.
 *
 * Requires [dataset embeddings](https://www.sanity.io/docs/content-lake/dataset-embeddings)
 * to be enabled; without them the tree still renders, just without scores.
 */
export interface SemanticSearchConfig {
  /**
   * Field names on the current document whose values are concatenated into the
   * search query. Every listed field must hold a value when the tree is opened;
   * empty fields surface a message in the tree view instead of scores.
   */
  fieldReferences: string[]
  /** Maximum number of matching terms to return. Defaults to `3`. */
  maxResults?: number
}

/** A concept picked in an input tree, as its row hands it up. */
export interface PickedConcept {
  _ref: string
  _type: 'reference'
  _originalId?: string
  /** The row's label, so the field can name the term it adds or removes. */
  prefLabel?: string
}

/**
 * The field an input tree is choosing terms for: its kind, and the terms it
 * already holds, by published id. Absent wherever the tree is not choosing for
 * a field — the Tree View's move picker.
 */
export interface InputSelection {
  kind: HierarchyFieldKind
  selectedIds: ReadonlySet<string>
}

export interface TreeViewProps {
  document?: ConceptSchemeDocument
  branchId?: string | null
  /**
   * Called with the picked concept and the tree's labels for its concepts, by
   * id — which is how a field names a term it replaces.
   */
  selectConcept?: (picked: PickedConcept, labels: ReadonlyMap<string, string>) => void
  selection?: InputSelection
  inputComponent?: boolean
  expanded?: boolean
  conceptRecs?: ConceptRecommendation[]
  recsError?: string | null
}
