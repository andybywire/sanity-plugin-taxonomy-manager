/**
 * #### View
 * What the "why" switch and the judging controls are set to. It lives in the address, so a link
 * keeps it, and every link on the site is built with `viewHref`.
 */
export type View = {
  /** The reason for each item, the tree and the page's data. */
  why: boolean
  /** The judging layer: whose tags, and how AutoTag's compare. Only with `why`. */
  judge: boolean
  /** Whose tags the whole site is built on. Only with `judge`. */
  tags: 'reviewed' | 'autotag'
}

export const PLAIN_VIEW: View = {why: false, judge: false, tags: 'reviewed'}

export type SearchParams = Record<string, string | string[] | undefined>

/** One value of a search parameter: the first, if someone repeats it. */
export const param = (params: SearchParams, name: string): string => {
  const value = params[name]
  return (Array.isArray(value) ? value[0] : value) ?? ''
}

export function readView(params: SearchParams): View {
  if (param(params, 'why') !== 'on') return PLAIN_VIEW
  const tags = param(params, 'tags') === 'autotag' ? 'autotag' : 'reviewed'
  return {why: true, judge: tags === 'autotag' || param(params, 'judge') === 'on', tags}
}

/** The settings as address parameters, leaving out those at their defaults. */
export const viewParams = ({why, judge, tags}: View): Record<string, string> =>
  why
    ? {why: 'on', ...(judge ? {judge: 'on'} : {}), ...(judge && tags === 'autotag' ? {tags} : {})}
    : {}

/** #### View Href: an address on the site that keeps the view. */
export function viewHref(path: string, view: View, more: Record<string, string> = {}): string {
  const query = new URLSearchParams({...more, ...viewParams(view)}).toString()
  return query ? `${path}?${query}` : path
}
