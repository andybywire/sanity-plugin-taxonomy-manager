import {createSchema} from 'sanity'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'

import {taxonomyManager} from './index'
import skosConcept from './skosConcept'
import type {FieldDefinition, Options} from './types'

const MAPPING = ['exactMatch', 'closeMatch', 'broadMatch', 'narrowMatch', 'relatedMatch']

/** The concept type, compiled as the Studio compiles it, with any problems found. */
function compile(customFields?: FieldDefinition[], optionalFields?: Options['optionalFields']) {
  const schema = createSchema({
    name: 'test',
    types: [skosConcept(undefined, customFields, undefined, optionalFields)],
  })
  const problems = (schema._validation ?? []).flatMap((group) =>
    group.problems.filter(({severity}) => severity === 'error'),
  )
  return {type: schema.get('skosConcept') as any, problems}
}

const field = (type: any, name: string) => type.fields.find((f: any) => f.name === name)

describe('the mapping fields', () => {
  let warn: ReturnType<typeof vi.spyOn>
  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => warn.mockRestore())

  it('are always in the schema, each a list of URLs', () => {
    const {type, problems} = compile()

    expect(problems).toEqual([])
    for (const name of MAPPING) {
      expect(field(type, name).type.jsonType).toBe('array')
      expect(field(type, name).type.of.map((member: any) => member.name)).toEqual(['url'])
    }
  })

  it('sit in one collapsed group', () => {
    const fieldset = compile().type.fieldsets.find((set: any) => set.name === 'mapping')

    expect(fieldset.options).toEqual({collapsible: true, collapsed: true})
    expect(fieldset.fields.map((f: any) => f.name)).toEqual(MAPPING)
  })

  // An empty group would still draw its heading, so it hides with its fields.
  it('are hidden, group and all, until turned on or until they hold a value', () => {
    const hiddenOn = (type: any, document: Record<string, unknown>) => ({
      group: type.fieldsets.find((set: any) => set.name === 'mapping').hidden({document}),
      exactMatch: field(type, 'exactMatch').type.hidden({document}),
      broadMatch: field(type, 'broadMatch').type.hidden({document}),
    })

    const off = compile().type
    expect(hiddenOn(off, {})).toEqual({group: true, exactMatch: true, broadMatch: true})
    expect(hiddenOn(off, {exactMatch: ['http://example.org/a']})).toEqual({
      group: false,
      exactMatch: false,
      broadMatch: true,
    })

    const on = compile([], {mapping: true}).type
    expect(hiddenOn(on, {})).toEqual({group: false, exactMatch: false, broadMatch: false})
  })

  it('say which way round the broader and narrower ones go', () => {
    const {type} = compile()

    expect(field(type, 'broadMatch').type.description).toMatch(/outside concept is broader/i)
    expect(field(type, 'narrowMatch').type.description).toMatch(/outside concept is narrower/i)
  })

  describe('beside a custom field of the same name', () => {
    const custom = [
      {name: 'exactMatch', title: 'Mine', type: 'array', of: [{type: 'url'}]},
      {name: 'warrant', type: 'text'},
    ] as FieldDefinition[]

    // Two fields with one name is a schema error, which stops the whole Studio.
    it('replace it, so the Studio still starts', () => {
      const {type, problems} = compile(custom)

      expect(problems).toEqual([])
      expect(type.fields.filter((f: any) => f.name === 'exactMatch')).toHaveLength(1)
      expect(field(type, 'exactMatch').type.title).not.toBe('Mine')
      expect(field(type, 'warrant')).toBeDefined()
    })

    it('say so once in the console, and only then', () => {
      compile([custom[1]])
      expect(warn).not.toHaveBeenCalled()

      compile(custom)
      expect(warn).toHaveBeenCalledTimes(1)
      expect(warn.mock.calls[0][0]).toContain('exactMatch')
    })
  })

  it('are turned on by the plugin option', () => {
    const plugin = taxonomyManager({optionalFields: {mapping: true}})
    const types = plugin.schema?.types as any[]
    const concept = types.find(({name}) => name === 'skosConcept')

    expect(field(concept, 'closeMatch').hidden({document: {}})).toBe(false)
  })
})

describe('the mapping checks', () => {
  const A = 'http://example.org/a'
  type Check = (document: unknown, context: unknown) => unknown

  /** The concept type's document rules, by the level each reports at. */
  function checks() {
    const found: {check: Check; level: string}[] = []
    const rule = {
      custom: (check: Check) => ({
        error: () => found.push({check, level: 'error'}),
        warning: () => found.push({check, level: 'warning'}),
      }),
    }
    ;(skosConcept().validation as unknown as (r: typeof rule) => unknown)(rule)
    return found
  }

  /** Every problem the rules report for `document`, with its level. */
  async function problemsWith(document: Record<string, unknown>, fetch: () => Promise<unknown>) {
    const query = vi.fn(fetch)
    const context = {getClient: () => ({withConfig: () => ({fetch: query})}), document}
    const problems = []
    for (const {check, level} of checks()) {
      const result = await check(document, context)
      if (Array.isArray(result)) problems.push(...result.map((found) => ({...found, level})))
      else expect(result).toBe(true)
    }
    return {problems, query}
  }

  const nothing = async () => []

  it('ask nothing of the dataset for a concept with no mappings', async () => {
    const {problems, query} = await problemsWith({_id: 'drafts.c1', prefLabel: 'Birds'}, nothing)

    expect(problems).toEqual([])
    expect(query).not.toHaveBeenCalled()
  })

  it('report a contradiction as an error, and a doubtful pair as a warning', async () => {
    const levels = async (document: Record<string, unknown>) =>
      (await problemsWith({_id: 'c1', ...document}, nothing)).problems.map(({level}) => level)

    expect(await levels({exactMatch: [A], broadMatch: [A]})).toEqual(['error', 'error'])
    expect(await levels({exactMatch: [A], closeMatch: [A]})).toEqual(['warning', 'warning'])
  })

  it('warn about a concept in the same scheme, with one query for all five lists', async () => {
    const {problems, query} = await problemsWith(
      {_id: 'drafts.c1', exactMatch: [A], relatedMatch: ['http://example.org/b']},
      async () => [{uri: A, prefLabel: 'Birds'}],
    )

    expect(problems).toEqual([expect.objectContaining({path: ['exactMatch', 0], level: 'warning'})])
    expect(query).toHaveBeenCalledTimes(1)
    expect(query).toHaveBeenCalledWith(expect.any(String), {
      self: 'c1',
      uris: [A, 'http://example.org/b'],
    })
  })

  // Studio reports a check that throws as an error, which blocks publishing.
  it('never block publishing because the same-scheme lookup failed', async () => {
    const {problems} = await problemsWith({_id: 'c1', exactMatch: [A]}, async () => {
      throw new Error('offline')
    })

    expect(problems).toEqual([])
  })
})
