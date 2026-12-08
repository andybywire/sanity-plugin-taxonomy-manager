import {act, screen, within} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {beforeEach, describe, expect, it, vi} from 'vitest'

import {TaxonomyPortProvider} from '../../seams/TaxonomyPortContext'
import {createFakeDataPort} from '../../test/FakeDataPort'
import {fakeSchemeClient, filterFor, referenceFieldProps} from '../../test/inputHarness'
import {renderWithUi} from '../../test/renderWithUi'

import {ReferenceHierarchyInput} from './ReferenceHierarchyInput'

// jsdom has no Studio runtime, so the Studio hooks the input pulls from `sanity`
// are replaced with controllable fakes, and the harness's `renderDefault` stands
// in for Studio's own field. The data seam goes through an injected FakeDataPort,
// so the real recommendations hook (which also reads the client) is never
// reached. isDraftId/isVersionId stay real.
const mocks = vi.hoisted(() => ({
  useClient: vi.fn(),
  useFormValue: vi.fn(),
  usePerspective: vi.fn(),
}))

vi.mock('sanity', async (importOriginal) => {
  const actual = await importOriginal<typeof import('sanity')>()
  return {
    ...actual,
    useClient: mocks.useClient,
    useFormValue: mocks.useFormValue,
    usePerspective: mocks.usePerspective,
  }
})

function renderInput(props = referenceFieldProps(), port = createFakeDataPort()) {
  return renderWithUi(
    <TaxonomyPortProvider port={port}>
      <ReferenceHierarchyInput {...props} />
    </TaxonomyPortProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.useClient.mockReturnValue(fakeSchemeClient())
  mocks.useFormValue.mockReturnValue('doc-1')
  mocks.usePerspective.mockReturnValue({selectedPerspectiveName: undefined})
})

describe('ReferenceHierarchyInput', () => {
  it('warns when the field is configured without a filter', () => {
    renderInput(referenceFieldProps({schemaType: {options: {}}}))

    expect(screen.getByText(/must be used with an accompanying/i)).toBeInTheDocument()
  })

  it('disables the browse button on the published perspective', async () => {
    mocks.usePerspective.mockReturnValue({selectedPerspectiveName: 'published'})
    renderInput()

    expect(await screen.findByRole('button', {name: /browse taxonomy tree/i})).toBeDisabled()
  })

  it('disables the browse button when the field is read-only', async () => {
    renderInput(referenceFieldProps({inputProps: {onChange: vi.fn(), readOnly: true}}))

    expect(await screen.findByRole('button', {name: /browse taxonomy tree/i})).toBeDisabled()
  })

  it('enables the browse button off the published perspective', async () => {
    renderInput()

    expect(await screen.findByRole('button', {name: /browse taxonomy tree/i})).toBeEnabled()
  })

  // Studio draws the empty field, with an empty preview where the default input
  // would be. Studio's field is what its Validation panel scrolls to and
  // highlights, so a required browse-only field's error has somewhere to land.
  it('suppresses the default input in browse-only mode, showing an empty preview', async () => {
    renderInput(
      referenceFieldProps({
        schemaType: {options: {filter: filterFor({schemeId: 'scheme-x'}, {browseOnly: true})}},
      }),
    )

    const field = await screen.findByTestId('default-field')
    expect(within(field).getByText('Subject')).toBeInTheDocument()
    expect(within(field).getByText('No items')).toBeInTheDocument()
    expect(screen.queryByTestId('default-input')).not.toBeInTheDocument()
  })

  // Studio scrolls to a field by focusing the element its input spreads
  // `elementProps` on. The empty preview stands in for the input, so it takes
  // them, and takes focus without joining the Tab order (#226).
  it('lets Studio focus the empty browse-only preview, so a validation click reaches it', async () => {
    const props = referenceFieldProps({
      schemaType: {options: {filter: filterFor({schemeId: 'scheme-x'}, {browseOnly: true})}},
    })
    renderInput(props)

    const field = await screen.findByTestId('default-field')
    const target = props.inputProps.elementProps.ref.current as HTMLElement | null
    expect(target).not.toBeNull()
    expect(field).toContainElement(target)
    expect(target).toHaveTextContent('No items')
    expect(target).toHaveAttribute('tabindex', '-1')

    act(() => target!.focus())
    expect(target).toHaveFocus()
    expect(props.inputProps.elementProps.onFocus).toHaveBeenCalled()
  })

  it('renders the default input when not browse-only', async () => {
    renderInput()

    expect(await screen.findByTestId('default-input')).toBeInTheDocument()
  })

  it('looks the scheme up in the published perspective in the default view', async () => {
    const client = fakeSchemeClient()
    mocks.useClient.mockReturnValue(client)
    renderInput()

    await screen.findByRole('button', {name: /browse taxonomy tree/i})
    expect(client.fetch).toHaveBeenCalledWith(
      expect.stringContaining('skosConceptScheme'),
      {schemeId: 'scheme-x'},
      {perspective: ['published']},
    )
  })

  it('looks the scheme up in the release when one is selected', async () => {
    const client = fakeSchemeClient()
    mocks.useClient.mockReturnValue(client)
    mocks.usePerspective.mockReturnValue({selectedPerspectiveName: 'rSpring'})
    renderInput()

    await screen.findByRole('button', {name: /browse taxonomy tree/i})
    expect(client.fetch).toHaveBeenCalledWith(
      expect.stringContaining('skosConceptScheme'),
      {schemeId: 'scheme-x'},
      {perspective: ['rSpring']},
    )
  })

  it('offers the tree from published terms in the default view', async () => {
    const port = createFakeDataPort({tree: {topConcepts: [], concepts: []}})
    renderInput(referenceFieldProps(), port)

    await userEvent
      .setup()
      .click(await screen.findByRole('button', {name: /browse taxonomy tree/i}))
    expect(port.lastWatchParams?.perspective).toBe('published')
  })

  it("offers the tree from the release's terms when a release is selected", async () => {
    mocks.usePerspective.mockReturnValue({selectedPerspectiveName: 'rSpring'})
    const port = createFakeDataPort({tree: {topConcepts: [], concepts: []}})
    renderInput(referenceFieldProps(), port)

    await userEvent
      .setup()
      .click(await screen.findByRole('button', {name: /browse taxonomy tree/i}))
    expect(port.lastWatchParams?.perspective).toBe('rSpring')
  })

  // Under `published`, a scheme still in draft is the ordinary case, not an
  // edge — and the field used to sit on its spinner forever when the lookup
  // came back empty.
  it('says the scheme is not published, instead of loading forever', async () => {
    mocks.useClient.mockReturnValue(fakeSchemeClient(null))
    renderInput()

    expect(await screen.findByText(/no published concept scheme/i)).toBeInTheDocument()
    expect(screen.getByTestId('default-input')).toBeInTheDocument()
    expect(screen.queryByRole('button', {name: /browse taxonomy tree/i})).not.toBeInTheDocument()
  })

  it('names the release when the scheme is in neither it nor published', async () => {
    mocks.useClient.mockReturnValue(fakeSchemeClient(null))
    mocks.usePerspective.mockReturnValue({selectedPerspectiveName: 'rSpring'})
    renderInput()

    expect(await screen.findByText(/in this release or published/i)).toBeInTheDocument()
  })

  it('saves a selected term through the form and closes the dialog at once', async () => {
    const client = fakeSchemeClient()
    mocks.useClient.mockReturnValue(client)
    const port = createFakeDataPort({
      tree: {
        topConcepts: [{id: 'concept-1', prefLabel: 'Biology', _originalId: 'concept-1'}],
        concepts: [],
      },
    })
    const props = referenceFieldProps()
    renderInput(props, port)

    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', {name: /browse taxonomy tree/i}))
    await user.click(await screen.findByRole('button', {name: /Biology/}))

    expect(props.inputProps.onChange).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'set',
        path: [],
        value: {_type: 'reference', _ref: 'concept-1'},
      }),
    )
    // Nothing goes to the Content Lake directly: the form owns the write, the
    // draft and the round trip.
    expect(client.patch).not.toHaveBeenCalled()
    expect(client.create).not.toHaveBeenCalled()
    // The dialog closes on the click, without waiting on a commit, and the
    // toast stands in for the tree the editor can no longer see.
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    const toast = (await screen.findByText('Added "Biology"')).closest('[data-ui="Toast"]')
    // Studio's tone for a completed action — removals included.
    expect(toast).toHaveAttribute('data-tone', 'positive')
  })

  it('saves a weak reference to a term that exists only as a draft', async () => {
    const port = createFakeDataPort({
      tree: {
        topConcepts: [{id: 'concept-1', prefLabel: 'Biology', _originalId: 'drafts.concept-1'}],
        concepts: [],
      },
    })
    const props = referenceFieldProps()
    renderInput(props, port)

    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', {name: /browse taxonomy tree/i}))
    await user.click(await screen.findByRole('button', {name: /Biology/}))

    expect(props.inputProps.onChange).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'set',
        value: expect.objectContaining({_ref: 'concept-1', _weak: true}),
      }),
    )
  })

  describe('with a term already in the field', () => {
    const tree = {
      topConcepts: [
        {id: 'concept-1', prefLabel: 'Biology', _originalId: 'concept-1'},
        {id: 'concept-2', prefLabel: 'Chemistry', _originalId: 'concept-2'},
      ],
      concepts: [],
    }
    const held = (ref: string) => referenceFieldProps({value: {_type: 'reference', _ref: ref}})

    async function openTree(props: ReturnType<typeof referenceFieldProps>) {
      renderInput(props, createFakeDataPort({tree}))
      const user = userEvent.setup()
      await user.click(await screen.findByRole('button', {name: /browse taxonomy tree/i}))
      return user
    }

    it('draws the held term as selected, and only that one', async () => {
      await openTree(held('concept-1'))

      expect(await screen.findByRole('button', {name: /Biology/, pressed: true})).toBeVisible()
      expect(screen.getByRole('button', {name: /Chemistry/, pressed: false})).toBeVisible()
    })

    it('replaces it with another term, announcing the removal and then the addition', async () => {
      const props = held('concept-1')
      const user = await openTree(props)
      await user.click(await screen.findByRole('button', {name: /Chemistry/}))

      expect(props.inputProps.onChange).toHaveBeenCalledWith(
        expect.objectContaining({type: 'set', value: {_type: 'reference', _ref: 'concept-2'}}),
      )
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      const removed = await screen.findByText('Removed "Biology"')
      const added = await screen.findByText('Added "Chemistry"')
      // Pushed removal first, so it is first in the toast stack's DOM. (Whether
      // the stack reads top-down is the theme's to say — an eyeball check.)
      expect(removed.compareDocumentPosition(added)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
      expect(screen.getAllByText('from Subject')).toHaveLength(1)
      expect(screen.getAllByText('to Subject')).toHaveLength(1)
    })

    it('removes it on a second click, and closes', async () => {
      const props = held('concept-1')
      const user = await openTree(props)
      await user.click(await screen.findByRole('button', {name: /Biology/}))

      expect(props.inputProps.onChange).toHaveBeenCalledWith(
        expect.objectContaining({type: 'unset', path: []}),
      )
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      const toast = (await screen.findByText('Removed "Biology"')).closest('[data-ui="Toast"]')
      expect(toast).toHaveAttribute('data-tone', 'positive')
      expect(screen.queryByText(/^Added/)).not.toBeInTheDocument()
    })

    it('names a replaced term the tree does not hold generically', async () => {
      const user = await openTree(held('concept-elsewhere'))
      await user.click(await screen.findByRole('button', {name: /Biology/}))

      expect(await screen.findByText('Removed the previous term')).toBeInTheDocument()
      expect(await screen.findByText('Added "Biology"')).toBeInTheDocument()
    })
  })

  // Input trees start collapsed, which would hide the very term the field
  // holds. Its branch opens on load, the way a recommendation's does.
  it("opens the held term's branch, and only that one, in a collapsed tree", async () => {
    const tree = {
      topConcepts: [
        {
          id: 'sciences',
          prefLabel: 'Sciences',
          childConcepts: [
            {
              id: 'biology',
              prefLabel: 'Biology',
              level: 1,
              childConcepts: [{id: 'botany', prefLabel: 'Botany', level: 2}],
            },
          ],
        },
        {
          id: 'arts',
          prefLabel: 'Arts',
          childConcepts: [{id: 'music', prefLabel: 'Music', level: 1}],
        },
      ],
      concepts: [],
    }
    renderInput(
      referenceFieldProps({value: {_type: 'reference', _ref: 'botany'}}),
      createFakeDataPort({tree}),
    )

    await userEvent
      .setup()
      .click(await screen.findByRole('button', {name: /browse taxonomy tree/i}))

    expect(await screen.findByRole('button', {name: /Botany/, pressed: true})).toBeVisible()
    expect(screen.getByRole('button', {name: /Biology/})).toBeVisible()
    expect(screen.getByRole('button', {name: /Music/, hidden: true})).not.toBeVisible()
  })

  it('runs a scheme-scoped search on browse and badges recommended concepts', async () => {
    const port = createFakeDataPort({
      tree: {
        topConcepts: [{id: 'concept-1', prefLabel: 'Biology', _originalId: 'concept-1'}],
        concepts: [],
      },
      recommendations: [{conceptId: 'concept-1', score: 0.9}],
    })
    renderInput(referenceFieldProps(), port)

    await userEvent
      .setup()
      .click(await screen.findByRole('button', {name: /browse taxonomy tree/i}))

    // The search is triggered scoped to the field's resolved scheme...
    expect(port.lastSearchSchemeId).toBe('scheme-x')
    // ...and the recommended concept is badged in the opened tree.
    expect(await screen.findByText('Biology')).toBeInTheDocument()
    expect(await screen.findByText('recommended')).toBeInTheDocument()
  })
})
