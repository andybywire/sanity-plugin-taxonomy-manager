/**
 * #### Error Text
 * What's read of an error to say it on screen.
 *
 * Pure.
 */

/**
 * #### Message Of: an error's own words, or whatever was thrown, as text. AutoTag's
 * own errors open with its name in brackets, for a developer's console: not here.
 */
export const messageOf = (error: unknown): string =>
  (error instanceof Error ? error.message : String(error)).replace(/^\[autoTag\] /, '')

/** #### Sentence Of: its message as a sentence, for more to follow it. */
export function sentenceOf(error: unknown): string {
  const message = messageOf(error).trim()
  return /[.!?…]$/.test(message) ? message : `${message}.`
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

/**
 * #### Is Role Refusal
 * Whether Sanity refused a write because the user's role doesn't allow it, so
 * trying again won't help (#304). It says so by type, in the error's details or
 * on one of its mutations, which is how Studio tells too. Any other 403 isn't
 * taken for one.
 */
export function isRoleRefusal(error: unknown): boolean {
  const details = isRecord(error) ? error.details : null
  if (!isRecord(details)) return false
  const items: unknown[] = Array.isArray(details.items) ? details.items : []
  return [details, ...items.map((item) => (isRecord(item) ? item.error : null))].some(
    (entry) => isRecord(entry) && entry.type === 'insufficientPermissionsError',
  )
}
