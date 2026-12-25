/**
 * #### Docs
 * Where the panel's links to AutoTag's own docs go (#309), named for what each
 * is beside. The site is one page that routes by hash, with a section named
 * after `?id=`. `docs.test.ts` holds each to a heading that exists, so renaming
 * one fails there rather than sending a reader to the top of a page.
 *
 * Pure.
 */

const page = (path: string, section?: string) =>
  `https://sanitytaxonomymanager.com/#/${path}${section ? `?id=${section}` : ''}`

export const AUTO_TAG_DOCS = {
  configuration: page('setting-up-autotag'),
  firstRun: page('tagging-with-autotag', 'match'),
  tune: page('tagging-with-autotag', 'tune'),
  tag: page('tagging-with-autotag', 'tag'),
  /** Refreshing, and recalibrating. */
  current: page('tagging-with-autotag', 'keep-matches-current'),
  /** What to check when a concept, or a field, matches poorly or not at all. */
  weak: page('tagging-with-autotag', 'weak-or-missing-matches'),
} as const
