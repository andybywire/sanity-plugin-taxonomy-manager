import {describe, expect, it} from 'vitest'

import * as publicApi from './index'

// The consumer contract: exactly these names are exported, and the plugin
// registers exactly these two schema types. Renaming or removing any is a
// breaking change — pin them so it can't happen by accident before 5.0.0.

describe('public export surface', () => {
  it('exports exactly the six documented members', () => {
    expect(Object.keys(publicApi).sort()).toEqual(
      [
        'ArrayHierarchyInput',
        'ReferenceHierarchyInput',
        'TreeView',
        'branchFilter',
        'schemeFilter',
        'taxonomyManager',
      ].sort(),
    )
  })

  it('registers the plugin under its documented name with both schema types', () => {
    const plugin = publicApi.taxonomyManager({})
    expect(plugin.name).toBe('taxonomyManager')

    const types = plugin.schema?.types
    const typeNames = Array.isArray(types) ? types.map((type) => type.name).sort() : []
    expect(typeNames).toEqual(['skosConcept', 'skosConceptScheme'])
  })

  // Auto Tag's records are written as documents of types the schema doesn't
  // know, so they stay out of every Studio's structure, search and create
  // menus (D17). Turning Auto Tag on registers nothing.
  // A scheme run is held above the panel, around the Studio's layout, so moving
  // around Studio doesn't cancel it (D25). Off, the plugin adds nothing there.
  it('mounts the scheme run holder around the Studio only when Auto Tag is on', () => {
    expect(publicApi.taxonomyManager({autoTag: true}).studio?.components?.layout).toBeTypeOf(
      'function',
    )
    expect(publicApi.taxonomyManager({}).studio?.components?.layout).toBeUndefined()
  })

  it('registers no extra schema type when Auto Tag is on', () => {
    const plugin = publicApi.taxonomyManager({autoTag: true})
    const types = plugin.schema?.types
    const typeNames = Array.isArray(types) ? types.map((type) => type.name).sort() : []
    expect(typeNames).toEqual(['skosConcept', 'skosConceptScheme'])
  })

  it('refuses Auto Tag rules with problems when the plugin is set up', () => {
    expect(() => publicApi.taxonomyManager({autoTag: {rules: {shortlistSize: 0}}})).toThrow(
      /shortlist-size/,
    )
  })
})
