/**
 * #### Rule.max
 * How many tags a field may hold, read from its own validation, so the limit
 * comes from the field and nobody copies it into Auto Tag's settings (D5 in
 * `session-1-decisions.md`).
 *
 * **Measured, 2026-12-07:** a compiled schema keeps a field's `validation` as
 * the function written, `(rule) => rule.max(6)`, not as Rule objects. Sanity
 * normalizes it only when it validates, through functions it doesn't export.
 * So the reader calls the function itself, with a stand-in for the rule that
 * records every call and returns itself, so any chain completes. A `max()` or
 * `length()` given a whole number is a limit. Rule objects that already hold
 * their rules (`_rules`, as Studio's normalized validation does) are read
 * directly.
 *
 * Whatever it can't follow reads as no limit, and the selection rules' cap
 * applies, which the panel says (D5):
 *
 * - a limit given as a field reference (`rule.valueOfField(…)`)
 * - a custom validator
 * - validation that needs its context, so throws without it
 *
 * Pure: the function it calls is the schema author's, and is expected to be.
 */

type Call = {method: string; args: unknown[]}

/** What `rule.valueOfField()` returns here: anything but a number. */
const FIELD_REFERENCE = Object.freeze({fieldReference: true})

/** A rule that records every call made on it, and returns itself so any chain completes. */
function recordingRule(calls: Call[]): unknown {
  const rule: unknown = new Proxy(
    {},
    {
      get(_target, property) {
        // Not a thenable, not a primitive: only named methods are calls.
        if (typeof property === 'symbol' || property === 'then') return undefined
        if (property === 'valueOfField') return () => FIELD_REFERENCE
        return (...args: unknown[]) => {
          calls.push({method: property, args})
          return rule
        }
      },
    },
  )
  return rule
}

const isLimit = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1

/** The limits one piece of validation sets: from a function, an array, or Rule objects. */
function limitsOf(validation: unknown): number[] {
  if (Array.isArray(validation)) return validation.flatMap(limitsOf)
  if (typeof validation === 'function') {
    const calls: Call[] = []
    try {
      ;(validation as (rule: unknown) => unknown)(recordingRule(calls))
    } catch {
      return []
    }
    return calls
      .filter((call) => call.method === 'max' || call.method === 'length')
      .map((call) => call.args[0])
      .filter(isLimit)
  }
  if (validation && typeof validation === 'object') {
    const rules = (validation as {_rules?: unknown})._rules
    if (!Array.isArray(rules)) return []
    return rules
      .filter((spec) => spec?.flag === 'max' || spec?.flag === 'length')
      .map((spec) => spec.constraint)
      .filter(isLimit)
  }
  return []
}

/**
 * #### Read Rule Max
 * The field's limit: the smallest whole number its validation gives `max()` or
 * `length()`, or `null` when it gives none that can be read.
 */
export function readRuleMax(validation: unknown): number | null {
  const limits = limitsOf(validation)
  return limits.length > 0 ? Math.min(...limits) : null
}
