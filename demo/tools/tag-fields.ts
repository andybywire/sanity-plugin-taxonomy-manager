import {createSchema, type SchemaTypeDefinition} from 'sanity'

import {branchMembers} from '../../src/core/autoTag/branch'
import {schemeFields, type SchemaTypeLike} from '../../src/core/autoTag/fields'
import type {RunConcept} from '../../src/core/autoTag/run'
import {runSpecs} from '../../src/core/autoTag/status'
import type {DemoPackage} from '../registry.ts'
import {demoTypes} from '../workspaces'
import type {ImportDocument} from './manifest.ts'
import type {TagField} from './update-plan.ts'

export type PackageTags = {
  /** Each content type's tag fields, as its Studio schema has them. */
  fields: Record<string, readonly TagField[]>
  /** Each concept's document id and identifier, by label. */
  concepts: Map<string, {id: string; conceptId: string}>
  /** Each concept's label, by document id. */
  labels: Map<string, string>
}

/**
 * #### Package Tags
 * Where a package's tags go and what they can be: read from its schema and its files, by the
 * plugin's own rules for fields and branches.
 *
 * @param imported - the package's documents, as its files build them
 */
export function packageTags(target: DemoPackage, imported: readonly ImportDocument[]): PackageTags {
  const schema = createSchema({
    name: 'demo',
    types: [
      ...(demoTypes(target.name) as SchemaTypeDefinition[]),
      // What the tag fields refer to. The plugin's own type brings its interface with it.
      {name: 'skosConcept', type: 'document', fields: [{name: 'prefLabel', type: 'string'}]},
    ],
  })
  const types = schema.getTypeNames().map((type) => schema.get(type) as unknown as SchemaTypeLike)
  const specs = target.schemes.flatMap(({schemeId}) => runSpecs(schemeFields(types, schemeId)))

  const found = imported.filter(({_type}) => _type === 'skosConcept')
  const concepts = new Map(
    found.map(({_id, prefLabel, conceptId}) => [prefLabel as string, {id: _id, conceptId}]),
  )
  const labels = new Map(found.map(({_id, prefLabel}) => [_id, prefLabel as string]))
  const runConcepts = found.map((concept) => {
    const broader = (concept.broader as {_ref: string}[]).map(({_ref}) => _ref)
    return {id: concept._id, conceptId: concept.conceptId, broader, top: broader.length === 0}
  }) as unknown as RunConcept[]
  /** The labels a field filtered to a branch takes. */
  const offersOf = (branchId?: string) =>
    branchId
      ? new Set([...branchMembers(runConcepts, branchId)].map((id) => labels.get(id)!))
      : undefined

  const fields = Object.fromEntries(
    [...Map.groupBy(specs, ({documentType}) => documentType)].map(([type, list]) => [
      type,
      list.map(({field, kind, limit, branchId}): TagField => ({
        name: field,
        max: kind === 'reference' ? 'one' : (limit ?? Infinity),
        offers: offersOf(branchId),
      })),
    ]),
  )
  return {fields, concepts, labels}
}
