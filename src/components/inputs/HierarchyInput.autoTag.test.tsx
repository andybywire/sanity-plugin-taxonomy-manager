import {fireEvent, render, screen} from '@testing-library/react'
import type {ReactNode} from 'react'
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
vi.mock('../autoTag/DocumentSearch', () => ({
  DocumentSearch: (props: {
    scheme: string
    schemeId: string
    field: string
    children: ReactNode
  }) => (
    <div data-testid="search" title={`${props.scheme} ${props.schemeId} ${props.field}`}>
      {props.children}
    </div>
  ),
}))
vi.mock('../autoTag/DocumentSearchFooter', () => ({
  DocumentSearchFooter: () => <div data-testid="footer" />,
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

  // D98: it reads the scheme as it mounts, so it's in the open dialog, not the field.
  it('puts the search at the foot of the open dialog, outside the part that scrolls', async () => {
    const browse = await renderField({on: true, plugin: true})
    expect(screen.queryByTestId('search')).toBeNull()
    fireEvent.click(browse)
    expect(screen.getByTestId('search')).toHaveAttribute('title', 'scheme-x sch1 topics')
    const footer = screen.getByTestId('footer')
    expect(footer.closest('[data-ui="DialogFooter"]')).not.toBeNull()
    expect(footer.closest('[data-ui="DialogContent"]')).toBeNull()
  })

  it('leaves the dialog without a footer where AutoTag is off', async () => {
    fireEvent.click(await renderField({on: false, plugin: true}))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(document.querySelector('[data-ui="DialogFooter"]')).toBeNull()
    expect(screen.queryByTestId('search')).toBeNull()
  })
})
