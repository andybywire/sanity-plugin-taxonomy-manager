import {TagIcon} from '@sanity/icons/Tag'
import type {SchemaType} from '@sanity/types'
import {screen} from '@testing-library/react'
import {beforeEach, describe, expect, it, vi} from 'vitest'

import {renderWithUi} from '../test/renderWithUi'

import {ConceptUseRow} from './ConceptUseRow'

// The row reads Studio's preview store and perspective, which jsdom has
// neither of. The store is a fake whose preview is whatever a test gives it.
const mocks = vi.hoisted(() => ({
  observeForPreview: vi.fn(),
  usePerspective: vi.fn(),
}))

vi.mock('sanity', async (importOriginal) => ({
  ...(await importOriginal<typeof import('sanity')>()),
  useDocumentPreviewStore: () => ({observeForPreview: mocks.observeForPreview}),
  usePerspective: mocks.usePerspective,
}))

/**
 * A prepared preview, as the store's observable gives it: `snapshot` is sent
 * on subscribe, or nothing is sent at all when it is left out.
 */
function preparedPreview(snapshot?: {title?: string; subtitle?: string}) {
  const unsubscribe = vi.fn()
  mocks.observeForPreview.mockReturnValue({
    subscribe: (next: (prepared: {snapshot: unknown}) => void) => {
      if (snapshot) next({snapshot})
      return {unsubscribe}
    },
  })
  return {unsubscribe}
}

const article = {name: 'article', title: 'Article', icon: TagIcon} as unknown as SchemaType
const tagged = {_id: 'article-1', _type: 'article', title: 'Raw title'}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.usePerspective.mockReturnValue({perspectiveStack: ['drafts']})
})

describe('ConceptUseRow', () => {
  it('shows the title and subtitle the type’s own preview prepares', () => {
    preparedPreview({title: 'Prepared title', subtitle: 'By line'})
    renderWithUi(<ConceptUseRow document={tagged} schemaType={article} />)

    expect(screen.getByText('Prepared title')).toBeInTheDocument()
    expect(screen.getByText('By line')).toBeInTheDocument()
    expect(screen.queryByText('Raw title')).not.toBeInTheDocument()
  })

  it('shows the document’s own title until its preview is prepared', () => {
    preparedPreview()
    renderWithUi(<ConceptUseRow document={tagged} schemaType={article} />)

    expect(screen.getByText('Raw title')).toBeInTheDocument()
  })

  // As `Preview` did: a resource in the open release or in draft is shown as
  // it stands there, not as published.
  it('prepares the preview in the selected perspective', () => {
    preparedPreview()
    renderWithUi(<ConceptUseRow document={tagged} schemaType={article} />)

    expect(mocks.observeForPreview).toHaveBeenCalledWith(
      {_id: 'article-1', _type: 'article'},
      article,
      {perspective: ['drafts']},
    )
  })

  it('stops listening once the row is gone', () => {
    const {unsubscribe} = preparedPreview()
    const {unmount} = renderWithUi(<ConceptUseRow document={tagged} schemaType={article} />)

    unmount()
    expect(unsubscribe).toHaveBeenCalled()
  })

  // No thumbnails: the type's icon stands in for whatever media its preview
  // has, and a type without one gets the document icon (#216).
  it('shows the type’s icon, or the document icon for a type without one', () => {
    preparedPreview()
    const {container, rerender} = renderWithUi(
      <ConceptUseRow document={tagged} schemaType={article} />,
    )
    expect(container.querySelector('[data-sanity-icon="tag"]')).not.toBeNull()

    rerender(
      <ConceptUseRow
        document={tagged}
        schemaType={{...article, icon: undefined} as unknown as SchemaType}
      />,
    )
    expect(container.querySelector('[data-sanity-icon="document"]')).not.toBeNull()
  })
})
