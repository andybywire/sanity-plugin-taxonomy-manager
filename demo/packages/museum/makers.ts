/** Who made a work, or had a part in it, as the museum's record has it. */
export type Maker = {
  name: string
  /** Where they were from, and when they lived: "French, 1841–1919". */
  details?: string
  /** "artist", "publisher" and so on. Some have none. */
  role?: string
  /** How sure it is, or what else ties them to it: "attributed to", "after". */
  qualifier?: string
}

/**
 * #### With Makers
 * A work's `catalog` with its makers after its culture, in the museum's order. Without any, it has
 * no field for them. Each has a key from its place, so that the same makers are always the same.
 */
export function withMakers(
  {makers: _, ...catalog}: Record<string, unknown>,
  makers: readonly Maker[] = [],
): Record<string, unknown> {
  if (makers.length === 0) return catalog
  const list = makers.map((maker, at) => ({_key: `maker-${at + 1}`, _type: 'maker', ...maker}))
  return Object.fromEntries(
    Object.entries(catalog).flatMap(([field, value]) =>
      field === 'culture'
        ? [
            [field, value],
            ['makers', list],
          ]
        : [[field, value]],
    ),
  )
}
