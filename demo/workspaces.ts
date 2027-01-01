import {createElement} from 'react'
import type {FieldDefinition, PluginOptions, SchemaTypeDefinition, WorkspaceOptions} from 'sanity'

import {exactMatchField} from './fields'
import {iconUrl} from './icons'
import {healthTypes} from './packages/health/schema'
import {humanPastTypes} from './packages/human-past/schema'
import {museumTypes} from './packages/museum/schema'
import {shopTypes} from './packages/shop/schema'
import {travelTypes} from './packages/travel/schema'
import {universityTypes} from './packages/university/schema'
import {
  DEMO_DATASET,
  health,
  humanPast,
  museum,
  shop,
  travel,
  university,
  type DemoPackage,
} from './registry'

const packages: [DemoPackage, SchemaTypeDefinition[]][] = [
  [humanPast, humanPastTypes],
  [travel, travelTypes],
  [shop, shopTypes],
  [university, universityTypes],
  [health, healthTypes],
  [museum, museumTypes],
]

/** #### Demo Types: a package's document types, as its workspace has them. */
export const demoTypes = (name: string): SchemaTypeDefinition[] =>
  packages.find(([known]) => known.name === name)?.[1] ?? []

/** A package's icon, filling the square Studio gives it, with the corners of that square. */
const workspaceIcon = (name: DemoPackage['name']) => () =>
  createElement('img', {
    src: iconUrl(name),
    alt: '',
    style: {display: 'block', width: '100%', height: '100%', borderRadius: 'inherit'},
  })

/**
 * #### Demo Workspaces
 * One workspace per demo package, at `/demo-<name>`, all on the one `demo` dataset. Each shows
 * only its own document types. The Taxonomy tool lists every package's schemes, since they share
 * the dataset. So all six get the concepts' `exactMatch` field, though only Patient Education
 * and the University fill it: a concept opened from another's workspace would show it as an unknown field.
 *
 * @param plugins - the Studio's plugins, given the base IRI new concepts and schemes take, and
 * the fields concepts have beyond the plugin's own
 */
export const demoWorkspaces = (
  projectId: string,
  plugins: (baseUri: string, conceptFields: FieldDefinition[]) => PluginOptions[],
): WorkspaceOptions[] =>
  packages.map(([{name, title, baseIri}, types]) => ({
    name: `demo-${name}`,
    title: `Demo — ${title}`,
    basePath: `/demo-${name}`,
    icon: workspaceIcon(name),
    projectId,
    dataset: DEMO_DATASET,
    plugins: plugins(baseIri, [exactMatchField]),
    schema: {types},
  }))
