import {demoPackages, type Embedded} from './registry.ts'

const TEXT: Record<NonNullable<Embedded>, string> = {
  standard: '{ title, shortDescription, body }',
  shopify: '{ "title": store.title, shortDescription, body }',
}

/**
 * #### Demo Projection
 * What the `demo` dataset embeds: the concepts' text, and the text of every type the registry
 * marks as embedded. No tag field is in it, so tagging a document doesn't make it look edited.
 *
 * **Changing it can move every package's scores** (D82), so it covers all six from the start.
 */
export function demoProjection(): string {
  const types = demoPackages.flatMap(({types}) =>
    types.flatMap(({name, embedded}) =>
      embedded ? [`_type == "${name}" => ${TEXT[embedded]}`] : [],
    ),
  )
  return `{ ${[
    '_type == "skosConcept" => { prefLabel, definition, scopeNote, example }',
    ...types,
  ].join(', ')} }`
}
