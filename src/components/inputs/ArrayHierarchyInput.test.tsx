import {act, screen, within} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {beforeEach, describe, expect, it, vi} from 'vitest'

import {TaxonomyPortProvider} from '../../seams/TaxonomyPortContext'
import {createFakeDataPort} from '../../test/FakeDataPort'
import {arrayFieldProps, fakeSchemeClient, filterFor} from '../../test/inputHarness'
import {renderWithUi} from '../../test/renderWithUi'

import {ArrayHierarchyInput} from './ArrayHierarchyInput'

// See ReferenceHierarchyInput.test.tsx for the harness rationale: stub the Studio
// hooks from `sanity`, drive the data seam through an injected FakeDataPort.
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

function renderInput(props = arrayFieldProps(), port = createFakeDataPort()) {
  return renderWithUi(
    <TaxonomyPortProvider port={port}>
      <ArrayHierarchyInput {...props} />
    </TaxonomyPortProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.useClient.mockReturnValue(fakeSchemeClient())
  mocks.useFormValue.mockReturnValue('doc-1')
  mocks.usePerspective.mockReturnValue({selectedPerspectiveName: undefined})
})

describe('ArrayHierarchyInput', () => {
  it('warns when the field is configured without a filter', () => {
    renderInput(arrayFieldProps({schemaType: {jsonType: 'array', of: [{options: {}}]}}))

    expect(screen.getByText(/must be used with an accompanying/i)).toBeInTheDocument()
  })

  it('warns and falls back when the array has more than one schema type', () => {
    renderInput(
      arrayFieldProps({
        schemaType: {
          jsonType: 'array',
          of: [{options: {filter: filterFor({schemeId: 'scheme-x'})}}, {options: {}}],
        },
      }),
    )

    expect(screen.getByText(/not supported for multi-schema arrays/i)).toBeInTheDocument()
  })

  it('disables the browse button on the published perspective', async () => {
    mocks.usePerspective.mockReturnValue({selectedPerspectiveName: 'published'})
    renderInput()

    expect(await screen.findByRole('button', {name: /browse taxonomy tree/i})).toBeDisabled()
  })

  it('disables the browse button when the field is read-only', async () => {
    renderInput(arrayFieldProps({inputProps: {onChange: vi.fn(), readOnly: true}}))

    expect(await screen.findByRole('button', {name: /browse taxonomy tree/i})).toBeDisabled()
  })

  it('suppresses the default input in browse-only mode, showing an empty preview', async () => {
    renderInput(
      arrayFieldProps({
        schemaType: {
          jsonType: 'array',
          of: [{options: {filter: filterFor({schemeId: 'scheme-x'}, {browseOnly: true})}}],
        },
      }),
    )

    const field = await screen.findByTestId('default-field')
    expect(within(field).getByText('Topics')).toBeInTheDocument()
    expect(within(field).getByText('No items')).toBeInTheDocument()
    expect(screen.queryByTestId('default-input')).not.toBeInTheDocument()
  })

  // See ReferenceHierarchyInput.test.tsx: the empty preview takes the input's
  // `elementProps`, so Studio can focus it and scroll to it (#226).
  it('lets Studio focus the empty browse-only preview, so a validation click reaches it', async () => {
    const props = arrayFieldProps({
      schemaType: {
        jsonType: 'array',
        of: [{options: {filter: filterFor({schemeId: 'scheme-x'}, {browseOnly: true})}}],
      },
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

  it('appends a selected term through the form, keyed, without writing to the client', async () => {
    const client = fakeSchemeClient()
    mocks.useClient.mockReturnValue(client)
    const port = createFakeDataPort({
      tree: {
        topConcepts: [{id: 'concept-1', prefLabel: 'Biology', _originalId: 'concept-1'}],
        concepts: [],
      },
    })
    const props = arrayFieldProps()
    renderInput(props, port)

    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', {name: /browse taxonomy tree/i}))
    await user.click(await screen.findByRole('button', {name: /Biology/}))

    expect(props.inputProps.onChange).toHaveBeenCalledWith([
      expect.objectContaining({type: 'setIfMissing', path: [], value: []}),
      expect.objectContaining({
        type: 'insert',
        path: [-1],
        position: 'after',
        items: [
          {
            _type: 'reference',
            _ref: 'concept-1',
            _key: expect.stringMatching(/.+/),
          },
        ],
      }),
    ])
    expect(client.patch).not.toHaveBeenCalled()
    expect(client.create).not.toHaveBeenCalled()
  })

  describe('with terms already in the field', () => {
    const tree = {
      topConcepts: [
        {id: 'concept-1', prefLabel: 'Biology', _originalId: 'concept-1'},
        {id: 'concept-2', prefLabel: 'Chemistry', _originalId: 'concept-2'},
        {id: 'concept-3', prefLabel: 'Physics', _originalId: 'concept-3'},
      ],
      concepts: [],
    }
    // Biology twice: an array can pick up a copy from Studio's own input.
    const value = [
      {_key: 'k1', _ref: 'concept-1', _type: 'reference'},
      {_key: 'k2', _ref: 'concept-2', _type: 'reference'},
      {_key: 'k3', _ref: 'concept-1', _type: 'reference'},
    ]

    async function openTree(props: ReturnType<typeof arrayFieldProps>) {
      renderInput(props, createFakeDataPort({tree}))
      const user = userEvent.setup()
      await user.click(await screen.findByRole('button', {name: /browse taxonomy tree/i}))
      return user
    }

    it('draws every held term as selected', async () => {
      await openTree(arrayFieldProps({value}))

      expect(await screen.findByRole('button', {name: /Biology/, pressed: true})).toBeVisible()
      expect(screen.getByRole('button', {name: /Chemistry/, pressed: true})).toBeVisible()
      expect(screen.getByRole('button', {name: /Physics/, pressed: false})).toBeVisible()
    })

    it('removes every copy of a held term, keeping the dialog open and quiet', async () => {
      const props = arrayFieldProps({value})
      const user = await openTree(props)
      await user.click(await screen.findByRole('button', {name: /Biology/}))

      expect(props.inputProps.onChange).toHaveBeenCalledWith([
        expect.objectContaining({type: 'unset', path: [{_key: 'k3'}]}),
        expect.objectContaining({type: 'unset', path: [{_key: 'k1'}]}),
      ])
      expect(screen.getByRole('dialog')).toBeInTheDocument()
      expect(screen.queryByText(/^Removed/)).not.toBeInTheDocument()
    })

    it('adds an unheld term, keeping the dialog open for the next', async () => {
      const props = arrayFieldProps({value})
      const user = await openTree(props)
      await user.click(await screen.findByRole('button', {name: /Physics/}))

      expect(props.inputProps.onChange).toHaveBeenCalledWith([
        expect.objectContaining({type: 'setIfMissing'}),
        expect.objectContaining({
          type: 'insert',
          items: [expect.objectContaining({_ref: 'concept-3'})],
        }),
      ])
      expect(screen.getByRole('dialog')).toBeInTheDocument()
      expect(screen.queryByText(/^Added/)).not.toBeInTheDocument()
      // The retired warning: a held term is removed now, never refused.
      expect(screen.queryByText(/already included/i)).not.toBeInTheDocument()
    })
  })
})
