import type {SchemaType} from '@sanity/types'
import {screen} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type {ComponentProps} from 'react'
import {beforeEach, describe, expect, it, vi} from 'vitest'

import {renderWithUi} from '../test/renderWithUi'

import {ConceptUseView} from './ConceptUseView'

// The view reads its resources through `useListeningQuery` and draws each with
// the schema and Studio's pane router, none of which jsdom has. The rows'
// preview store is a fake that prepares nothing, so each row shows its own
// title (see ConceptUseRow.test.tsx for the preview itself).
const mocks = vi.hoisted(() => ({
  useListeningQuery: vi.fn(),
  handleEditReference: vi.fn(),
}))

vi.mock('sanity-plugin-utils', async (importOriginal) => ({
  ...(await importOriginal<typeof import('sanity-plugin-utils')>()),
  useListeningQuery: mocks.useListeningQuery,
}))

const article = {name: 'article', title: 'Article'} as unknown as SchemaType

vi.mock('sanity', async (importOriginal) => ({
  ...(await importOriginal<typeof import('sanity')>()),
  usePerspective: () => ({selectedPerspectiveName: undefined, perspectiveStack: []}),
  useSchema: () => ({get: (type: string) => (type === 'article' ? article : undefined)}),
  useDocumentPreviewStore: () => ({
    observeForPreview: () => ({subscribe: () => ({unsubscribe: () => {}})}),
  }),
}))

vi.mock('sanity/structure', () => ({
  usePaneRouter: () => ({
    routerPanesState: [],
    groupIndex: 0,
    handleEditReference: mocks.handleEditReference,
  }),
}))

function renderView() {
  const props = {document: {displayed: {_id: 'concept-1'}}} as unknown as ComponentProps<
    typeof ConceptUseView
  >
  return renderWithUi(<ConceptUseView {...props} />)
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.useListeningQuery.mockReturnValue({
    data: [
      {_id: 'article-1', _type: 'article', title: 'Field guide'},
      {_id: 'post-1', _type: 'post', title: 'Ryegrass'},
    ],
    loading: false,
    error: false,
  })
})

// A resource whose type this Studio's schema doesn't define, such as another
// Studio's in a shared dataset, used to be counted and never listed (#229).
describe('ConceptUseView', () => {
  it('lists every resource it counts, whatever its type', () => {
    renderView()

    expect(screen.getByText('Resource count (all schemes): 2')).toBeInTheDocument()
    expect(screen.getByText('Field guide')).toBeInTheDocument()
    expect(screen.getByText('Ryegrass')).toBeInTheDocument()
  })

  // The same line, in the same muted style, that says an unknown type isn't in
  // this Studio's schema: here, just which type it is.
  it('names the type of a resource this Studio defines', () => {
    renderView()

    expect(screen.getByRole('button', {name: /Field guide/})).toHaveTextContent('Article')
  })

  it('opens a resource of a type this Studio defines', async () => {
    renderView()

    await userEvent.setup().click(screen.getByRole('button', {name: /Field guide/}))
    expect(mocks.handleEditReference).toHaveBeenCalledWith(
      expect.objectContaining({id: 'article-1', type: 'article'}),
    )
  })

  // This Studio can't open a document of a type it doesn't define.
  it('offers no click on a resource of a type it doesn’t define', () => {
    renderView()

    expect(screen.queryByRole('button', {name: /Ryegrass/})).not.toBeInTheDocument()
  })
})
