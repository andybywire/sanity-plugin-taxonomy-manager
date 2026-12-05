import type {TaxonomyPerspective} from './ports'

/**
 * #### Perspective Option
 * A {@link TaxonomyPerspective} as the `perspective` option a Sanity query
 * takes: `'drafts'` for the default view, otherwise a single-layer stack
 * naming the selected release or `'published'`.
 *
 * Trivial, and deliberately named anyway. Every query this plugin runs has to
 * ask its question in the perspective the tree is rendering — ADR 0005 records
 * what it cost when the insert picker did not ([#128](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/128)),
 * and the governance rollup and `views/ConceptUseView` answer the same
 * question at two scales, so a difference between them would show up as two
 * numbers that disagree. Writing the mapping once means a call site can get
 * the perspective wrong only by passing the wrong perspective, never by
 * spelling the mapping differently.
 *
 * Pure: reads its argument and returns the option.
 */
export function perspectiveOption(perspective: TaxonomyPerspective): 'drafts' | [string] {
  return perspective === undefined ? 'drafts' : [perspective]
}

/**
 * #### Input Tree Perspective
 * Where an input tree takes the terms it offers from: the selected release, or
 * published.
 *
 * Not the editor's own perspective. The default view is drafts, which overlays
 * drafts on published and so offers concepts nobody has published yet — pick
 * one and the field holds a weak reference until somebody does, which lets
 * content be tagged with a term that may never ship. A release is already
 * right: `perspectiveOption` makes it a single-layer stack over published,
 * which never shows drafts, so a term found there is either established or
 * shipping with the content that uses it. Only the default view moves.
 *
 * The field input's rule, not the tree's. The input provides this as the
 * tree's perspective and runs its scheme lookup under it, so the field can
 * never offer terms from a different world than the scheme it found. The Tree
 * View's move picker renders the same tree under the pane's own perspective,
 * so it keeps showing drafts in the drafts view.
 *
 * Pure: reads its argument and returns the perspective.
 */
export function inputTreePerspective(selected: TaxonomyPerspective): TaxonomyPerspective {
  return selected === undefined ? 'published' : selected
}
