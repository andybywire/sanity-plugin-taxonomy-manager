/**
 * #### Optional fields
 * How a field that not everyone needs arrives: always in the schema, hidden
 * until the `optionalFields` option turns it on or until it holds a value, and
 * in place of any custom field of the same name.
 *
 * Pure. The schema modules apply these, and print the message.
 */

function holdsValue(value: unknown): boolean {
  if (Array.isArray(value)) return value.length > 0
  return value !== undefined && value !== null && value !== ''
}

/**
 * #### Hidden until used
 * A `hidden` callback for a field, or for the group that holds several: hidden
 * while it's turned off and none of `names` holds a value in the document. Any
 * value counts, whatever its shape, so stored data is never invisible.
 */
export function hiddenUntilUsed(names: readonly string[], enabled: boolean) {
  return ({document}: {document?: Record<string, unknown> | null}): boolean =>
    !enabled && !names.some((name) => holdsValue(document?.[name]))
}

/**
 * #### Replace custom fields
 * The custom fields without any named like one of ours, and the names left out.
 * Two fields with one name is a schema error, which stops the whole Studio.
 * Only for fields added since 6.6: a custom field named like an older one has
 * always failed.
 */
export function replaceCustomFields<Field extends {name: string}>(
  customFields: readonly Field[],
  builtInNames: readonly string[],
): {kept: Field[]; replaced: string[]} {
  const isOurs = ({name}: Field) => builtInNames.includes(name)
  return {
    kept: customFields.filter((field) => !isOurs(field)),
    replaced: customFields.filter(isOurs).map(({name}) => name),
  }
}

/** What the console says when one of our fields replaces a custom one. */
export function replacedFieldsMessage(
  replaced: readonly string[],
  {definedIn, option}: {definedIn: string; option: string},
): string {
  return (
    `[taxonomyManager] These fields in ${definedIn} are now built in, and the built-in ones are ` +
    `used instead: ${replaced.join(', ')}. Stored values haven't been changed. Delete the fields ` +
    `from ${definedIn}, and set optionalFields: {${option}: true} to show the built-in ones on ` +
    `every concept.`
  )
}
