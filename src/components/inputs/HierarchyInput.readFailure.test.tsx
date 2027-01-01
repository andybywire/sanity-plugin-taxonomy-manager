import {act, fireEvent, screen, waitFor} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type {ReactNode} from 'react'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'

import {TaxonomyPortProvider} from '../../seams/TaxonomyPortContext'
import {createFakeDataPort} from '../../test/FakeDataPort'
import {
  arrayFieldProps,
  fakeSchemeClient,
  filterFor,
  referenceFieldProps,
} from '../../test/inputHarness'
import {renderWithUi} from '../../test/renderWithUi'

import {ArrayHierarchyInput} from './ArrayHierarchyInput'
import {ReferenceHierarchyInput} from './ReferenceHierarchyInput'

// What a field does when a read it needs fails: its filter's own query, or the
// lookup of its scheme. Either used to leave it on its spinner for good. See
// ReferenceHierarchyInput.test.tsx for the harness rationale.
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

const resolved = {filter: 'scheme-filter', params: {schemeId: 'scheme-x'}}
const found = {displayed: {_id: 'scheme-x', _type: 'skosConceptScheme', title: 'Test Scheme'}}
const dropped = () => new Error('Failed to fetch')

/** A spy as a field's filter, with the one argument a resolved filter takes. */
const asFilter = (read: () => Promise<unknown>) => (_opts: unknown) => read()

/** A client whose scheme lookup is the given spy. */
function clientWith(fetch: ReturnType<typeof vi.fn>) {
  const client = fakeSchemeClient()
  ;(client as unknown as {fetch: unknown}).fetch = fetch
  mocks.useClient.mockReturnValue(client)
}

const reference = (filter: unknown, overrides: Record<string, unknown> = {}) => (
  <ReferenceHierarchyInput
    {...referenceFieldProps({schemaType: {jsonType: 'object', options: {filter}}, ...overrides})}
  />
)
const array = (filter: unknown) => (
  <ArrayHierarchyInput
    {...arrayFieldProps({schemaType: {jsonType: 'array', of: [{options: {filter}}]}})}
  />
)

const inPort = (input: ReactNode) => (
  <TaxonomyPortProvider port={createFakeDataPort()}>{input}</TaxonomyPortProvider>
)
const renderInput = (input: ReactNode) => renderWithUi(inPort(input))

const notice = () => screen.findByText(/taxonomy for this field couldn't be loaded/i)
const queryNotice = () => screen.queryByText(/taxonomy for this field couldn't be loaded/i)
const tryAgain = () => screen.getByRole('button', {name: /try again/i})
const browse = () => screen.findByRole('button', {name: /browse taxonomy tree/i})
const queryBrowse = () => screen.queryByRole('button', {name: /browse taxonomy tree/i})
const querySpinner = () => screen.queryByText(/loading input component/i)

beforeEach(() => {
  vi.clearAllMocks()
  mocks.useClient.mockReturnValue(fakeSchemeClient())
  mocks.useFormValue.mockReturnValue('doc-1')
  mocks.usePerspective.mockReturnValue({selectedPerspectiveName: undefined})
  // Both failures are logged as well as shown.
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe.each([
  ['ReferenceHierarchyInput', reference],
  ['ArrayHierarchyInput', array],
])('%s, when a read fails', (_name, input) => {
  it("shows Studio's default field and a notice when the filter can't be read", async () => {
    renderInput(input(asFilter(vi.fn().mockRejectedValue(dropped()))))

    expect(await notice()).toBeInTheDocument()
    expect(screen.getByTestId('default-input')).toBeInTheDocument()
    expect(tryAgain()).toBeEnabled()
    expect(queryBrowse()).not.toBeInTheDocument()
    expect(querySpinner()).not.toBeInTheDocument()
  })

  it("shows the same when the scheme can't be read, and doesn't call it missing", async () => {
    clientWith(vi.fn().mockRejectedValue(dropped()))
    renderInput(input(filterFor({schemeId: 'scheme-x'})))

    expect(await notice()).toBeInTheDocument()
    expect(screen.getByTestId('default-input')).toBeInTheDocument()
    expect(tryAgain()).toBeEnabled()
    expect(queryBrowse()).not.toBeInTheDocument()
    expect(screen.queryByText(/no published concept scheme/i)).not.toBeInTheDocument()
  })
})

describe('trying again', () => {
  it('reads the filter again, and offers the tree once it answers', async () => {
    const read = vi.fn().mockRejectedValueOnce(dropped()).mockResolvedValue(resolved)
    renderInput(reference(asFilter(read)))
    await notice()

    await userEvent.setup().click(tryAgain())

    expect(await browse()).toBeEnabled()
    expect(queryNotice()).not.toBeInTheDocument()
    expect(read).toHaveBeenCalledTimes(2)
  })

  it('reads the scheme again, without repeating the filter that was read', async () => {
    const read = vi.fn().mockResolvedValue(resolved)
    const fetch = vi.fn().mockRejectedValueOnce(dropped()).mockResolvedValue(found)
    clientWith(fetch)
    renderInput(reference(asFilter(read)))
    await notice()

    await userEvent.setup().click(tryAgain())

    expect(await browse()).toBeEnabled()
    expect(queryNotice()).not.toBeInTheDocument()
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(read).toHaveBeenCalledTimes(1)
  })

  // An editor may be part way through a search in the default field.
  it('keeps the default field in place while it reads, and after', async () => {
    let answer: (value: unknown) => void = () => undefined
    const fetch = vi
      .fn()
      .mockRejectedValueOnce(dropped())
      .mockReturnValue(new Promise((resolve) => (answer = resolve)))
    clientWith(fetch)
    renderInput(reference(filterFor({schemeId: 'scheme-x'})))
    await notice()
    const field = screen.getByTestId('default-input')

    await userEvent.setup().click(tryAgain())

    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2))
    expect(tryAgain()).toBeDisabled()
    expect(queryNotice()).toBeInTheDocument()
    expect(screen.getByTestId('default-input')).toBe(field)

    await act(async () => answer(found))
    expect(await browse()).toBeEnabled()
    expect(screen.getByTestId('default-input')).toBe(field)
  })

  it('can be tried again after failing again', async () => {
    const read = vi.fn().mockRejectedValue(dropped())
    renderInput(reference(asFilter(read)))
    await notice()

    await userEvent.setup().click(tryAgain())

    await waitFor(() => expect(read).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(tryAgain()).toBeEnabled())
    expect(queryNotice()).toBeInTheDocument()
  })

  it('says a scheme is not published when that is what the second read finds', async () => {
    clientWith(vi.fn().mockRejectedValueOnce(dropped()).mockResolvedValue({displayed: null}))
    renderInput(reference(filterFor({schemeId: 'scheme-x'})))
    await notice()

    await userEvent.setup().click(tryAgain())

    expect(await screen.findByText(/no published concept scheme/i)).toBeInTheDocument()
    expect(queryNotice()).not.toBeInTheDocument()
  })

  // Reading writes nothing, so a read-only field can still get its terms.
  it('is offered on a read-only field', async () => {
    clientWith(vi.fn().mockRejectedValue(dropped()))
    renderInput(
      reference(filterFor({schemeId: 'scheme-x'}), {
        inputProps: {onChange: vi.fn(), readOnly: true},
      }),
    )

    await notice()
    expect(tryAgain()).toBeEnabled()
  })
})

describe('coming back online', () => {
  it('reads again after a failure', async () => {
    const read = vi.fn().mockRejectedValueOnce(dropped()).mockResolvedValue(resolved)
    renderInput(reference(asFilter(read)))
    await notice()

    fireEvent(window, new Event('online'))

    expect(await browse()).toBeEnabled()
    expect(queryNotice()).not.toBeInTheDocument()
  })

  // A request the network dropped can wait minutes for its timeout.
  it('starts a read that never answered over', async () => {
    const read = vi
      .fn()
      .mockReturnValueOnce(new Promise(() => undefined))
      .mockResolvedValue(resolved)
    renderInput(reference(asFilter(read)))
    expect(querySpinner()).toBeInTheDocument()

    fireEvent(window, new Event('online'))

    expect(await browse()).toBeEnabled()
  })

  it('reads nothing on a field that has loaded', async () => {
    const read = vi.fn().mockResolvedValue(resolved)
    const fetch = vi.fn().mockResolvedValue(found)
    clientWith(fetch)
    renderInput(reference(asFilter(read)))
    // Loads inside `act`, which runs effects before it returns. Waiting for the
    // button isn't enough: it can appear before the listener has been removed.
    await act(async () => undefined)
    expect(queryBrowse()).toBeEnabled()

    fireEvent(window, new Event('online'))
    await act(async () => undefined)

    expect(read).toHaveBeenCalledTimes(1)
    expect(fetch).toHaveBeenCalledTimes(1)
  })
})

it('shows an empty browse-only field its default input, so it can be edited', async () => {
  clientWith(vi.fn().mockRejectedValue(dropped()))
  renderInput(reference(filterFor({schemeId: 'scheme-x'}, {browseOnly: true})))

  await notice()
  expect(screen.getByTestId('default-input')).toBeInTheDocument()
  expect(screen.queryByText('No items')).not.toBeInTheDocument()
})

// The scheme already held was found in the perspective the editor has left.
it("doesn't offer the last perspective's scheme when the next one can't be read", async () => {
  clientWith(vi.fn().mockResolvedValueOnce(found).mockRejectedValue(dropped()))
  const filter = filterFor({schemeId: 'scheme-x'})
  const {rerender} = renderInput(reference(filter))
  await browse()

  mocks.usePerspective.mockReturnValue({selectedPerspectiveName: 'rSpring'})
  rerender(inPort(reference(filter)))

  expect(await notice()).toBeInTheDocument()
  expect(queryBrowse()).not.toBeInTheDocument()
})
