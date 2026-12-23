import {render, screen} from '@testing-library/react'
import {describe, expect, it, vi} from 'vitest'

import {withFilterOptions} from '../../core/autoTag/fieldOptions'
import {TaxonomyPortProvider} from '../../seams/TaxonomyPortContext'
import {createFakeDataPort} from '../../test/FakeDataPort'
import {arrayFieldProps, fakeSchemeClient, filterFor} from '../../test/inputHarness'
import {UiProviders} from '../../test/renderWithUi'
import {DocumentMatchProvider} from '../DocumentMatchProvider'

vi.mock('sanity', () => {
  // One client, made on first use: the factory runs before the imports.
  let client: ReturnType<typeof fakeSchemeClient> | undefined
  return {
    useClient: () => (client ??= fakeSchemeClient()),
    usePerspective: () => ({selectedPerspectiveName: undefined}),
  }
})
vi.mock('../autoTag/DocumentWatch', () => ({
  DocumentWatch: (props: {scheme: string; schemeId: string}) => (
    <div data-testid="watch">{`${props.scheme} ${props.schemeId}`}</div>
  ),
}))

import {ArrayHierarchyInput} from './ArrayHierarchyInput'

function renderField({on, plugin}: {on: boolean; plugin: boolean}) {
  const filter = withFilterOptions(filterFor({schemeId: 'sch1'}), {
    schemeId: 'sch1',
    branchId: null,
    autoTag: on ? {contentFields: ['title', 'body']} : null,
  })
  const props = arrayFieldProps({schemaType: {jsonType: 'array', of: [{options: {filter}}]}})
  const input = <ArrayHierarchyInput {...props} />
  render(
    <UiProviders>
      <TaxonomyPortProvider port={createFakeDataPort({})}>
        {plugin ? <DocumentMatchProvider>{input}</DocumentMatchProvider> : input}
      </TaxonomyPortProvider>
    </UiProviders>,
  )
  return screen.findByText('Browse taxonomy tree')
}

// D96: an edit is noticed by the field, since the tree's dialog covers the form.
describe('HierarchyInput with AutoTag', () => {
  it('watches the document where AutoTag is on for the plugin and the field', async () => {
    await renderField({on: true, plugin: true})
    expect(screen.getByTestId('watch')).toHaveTextContent('scheme-x sch1')
  })

  it('watches nothing where either is off', async () => {
    await renderField({on: false, plugin: true})
    expect(screen.queryByTestId('watch')).toBeNull()
  })

  it('watches nothing in a Studio without AutoTag', async () => {
    await renderField({on: true, plugin: false})
    expect(screen.queryByTestId('watch')).toBeNull()
  })
})
