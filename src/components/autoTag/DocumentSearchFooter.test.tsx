import {act, fireEvent, render, screen, waitFor} from '@testing-library/react'
import {useSyncExternalStore} from 'react'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'

import type {TaxonomyDataPort} from '../../core/ports'
import {TaxonomyPortProvider} from '../../seams/TaxonomyPortContext'
import {
  agoISO,
  AUTO_TAG,
  config,
  formDocument,
  SCHEMA_TYPES,
  scored,
  uncalibrated,
} from '../../test/documentMatches'
import {createFakeDataPort} from '../../test/FakeDataPort'
import {UiProviders} from '../../test/renderWithUi'
import {DocumentMatchProvider} from '../DocumentMatchProvider'
import {SchemeRunProvider} from '../SchemeRunProvider'

const mocks = vi.hoisted(() => {
  const listeners = new Set<() => void>()
  const form = {
    document: {} as Record<string, unknown>,
    edit(change: Record<string, unknown>) {
      form.document = {...form.document, ...change}
      listeners.forEach((listener) => listener())
    },
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
  return {types: {} as Record<string, unknown>, form}
})
vi.mock('sanity', () => {
  const schema = {
    getTypeNames: () => Object.keys(mocks.types),
    get: (name: string) => mocks.types[name],
  }
  return {
    useSchema: () => schema,
    useFormValue: () => useSyncExternalStore(mocks.form.subscribe, () => mocks.form.document),
  }
})
mocks.types = SCHEMA_TYPES

import {DocumentSearch} from './DocumentSearch'
import {DocumentSearchFooter} from './DocumentSearchFooter'
import {DocumentWatch} from './DocumentWatch'

/** The field, which watches the document, and its dialog's footer while `open`. */
function show(port: TaxonomyDataPort, field = 'topics') {
  const ui = (open: boolean) => (
    <UiProviders>
      <TaxonomyPortProvider port={port}>
        <SchemeRunProvider autoTag={AUTO_TAG}>
          <DocumentMatchProvider>
            <DocumentWatch scheme="scheme" schemeId="sch1" perspective={undefined} />
            {open ? (
              <DocumentSearch scheme="scheme" schemeId="sch1" field={field} perspective={undefined}>
                <DocumentSearchFooter />
              </DocumentSearch>
            ) : null}
          </DocumentMatchProvider>
        </SchemeRunProvider>
      </TaxonomyPortProvider>
    </UiProviders>
  )
  const {rerender} = render(ui(true))
  return {setOpen: (open: boolean) => rerender(ui(open))}
}

/** A port whose text search waits for `release`. */
function heldSearch() {
  const fake = createFakeDataPort(config())
  const search = fake.useChunkSearch()
  let release = () => {}
  const held: typeof search = async (params) => {
    const answer = await search(params)
    await new Promise<void>((resolve) => (release = resolve))
    return answer
  }
  const port: TaxonomyDataPort = {...fake, useChunkSearch: () => held}
  return {fake, port, release: () => act(async () => release())}
}

const button = (name: string) => screen.getByRole('button', {name})
const says = (text: string | RegExp) => screen.findByText(text, {ignore: '[role="status"]'})
const press = (name: string) => act(async () => void fireEvent.click(button(name)))
const NOT_CALIBRATED = /^Concept scheme is not yet calibrated/

beforeEach(() => {
  mocks.form.document = formDocument()
})
afterEach(() => {
  vi.restoreAllMocks()
})

describe('DocumentSearchFooter', () => {
  it('offers Find matches with its cost, and spends nothing until it’s pressed', async () => {
    const port = createFakeDataPort(config())
    show(port)
    expect(button('Find matches')).toBeDisabled()
    await says('Finding matches will use up to 9 embeddings search queries')
    expect(button('Find matches')).toBeEnabled()
    expect(port.chunkSearches).toEqual([])
    expect(port.forwardSearches).toEqual([])
  })

  it('finds and refines a settled document in one press, then has a line and no button', async () => {
    show(createFakeDataPort(config()))
    await says(/up to 9/)
    await press('Find matches')
    await says('Tag recommendations are up to date')
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.getByRole('status')).toHaveTextContent('Tag recommendations are up to date')
  })

  // The branch's best scores 0.1, well under Good: no chip would show the search did anything.
  it('says when refining left this field no match', async () => {
    show(createFakeDataPort(config()), 'genre')
    await says(/up to 9/)
    await press('Find matches')
    await says('No strong or good matches for this field')
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('counts down to refining after an edit, and announces what was found, then that it’s ready', async () => {
    mocks.form.document = formDocument({_updatedAt: agoISO(10)})
    const port = createFakeDataPort(config())
    show(port)
    await says('Finding matches will use 1 embeddings search query')
    await press('Find matches')
    await says(/^Refine matches once document embeddings are updated\. Uses up to 8/)
    expect(button('Refine matches')).toBeDisabled()
    expect(button('Refine matches')).toHaveTextContent(/^Refine matches in [45]\d$/)
    expect(screen.getByRole('status')).toHaveTextContent('1 match found')

    const later = Date.now() + 61_000
    vi.spyOn(Date, 'now').mockReturnValue(later)
    await waitFor(() => expect(button('Refine matches')).toBeEnabled(), {timeout: 3000})
    expect(button('Refine matches')).toHaveTextContent(/^Refine matches$/)
    expect(screen.getByRole('status')).toHaveTextContent('Refine matches is ready')
    expect(port.forwardSearches).toEqual([])
  })

  it('offers to refresh stored matches once the document is edited', async () => {
    show(createFakeDataPort(config(scored(mocks.form.document))))
    await says('Tag recommendations are up to date')
    act(() => mocks.form.edit({title: 'Retitled'}))
    await says(
      /^Refresh to update matches based on document edits\. Uses 1 embeddings search query$/,
    )
    expect(button('Refresh matches')).toBeEnabled()
    await press('Refresh matches')
    await says(/^Refine matches once/)
  })

  it('shows a search’s progress, and Cancel stops it', async () => {
    const {fake, port, release} = heldSearch()
    show(port)
    await says(/up to 9/)
    await press('Find matches')
    await says('0 of up to 9 searches')
    expect(screen.getByRole('progressbar', {name: 'Finding matches'})).toHaveAttribute(
      'aria-valuemax',
      '9',
    )
    expect(button('Find matches')).toBeDisabled()
    await press('Cancel')
    await release()
    await says('Finding matches will use up to 9 embeddings search queries')
    expect(fake.forwardSearches).toEqual([])
  })

  it('goes on searching while the dialog is closed, and has the answer when it opens again', async () => {
    const {port, release} = heldSearch()
    const {setOpen} = show(port)
    await says(/up to 9/)
    await press('Find matches')
    await says('0 of up to 9 searches')
    setOpen(false)
    expect(screen.queryByTestId('document-search')).toBeNull()
    await release()
    setOpen(true)
    await says('Tag recommendations are up to date')
  })

  it('warns on an uncalibrated scheme with the cost, then keeps the warning without a button', async () => {
    show(createFakeDataPort(config({records: uncalibrated()})))
    expect(await says(NOT_CALIBRATED)).toHaveTextContent(/Uses 1 embeddings search query$/)
    await press('Find matches')
    await waitFor(() => expect(screen.queryByRole('button')).toBeNull())
    expect(await says(NOT_CALIBRATED)).toHaveTextContent(/may not be accurate\.$/)
    // New text can be searched again.
    act(() => mocks.form.edit({body: 'Edited.'}))
    await waitFor(() => expect(button('Find matches')).toBeEnabled())
  })

  it('says AutoTag isn’t available when the scheme can’t be read', async () => {
    const fake = createFakeDataPort(config())
    show({...fake, useReadSchemeConcepts: () => failedRead})
    await says('AutoTag configuration is not available.')
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('offers the search again after one fails', async () => {
    const fake = createFakeDataPort(config())
    show({...fake, useChunkSearch: () => failedRead})
    await says(/up to 9/)
    await press('Find matches')
    await says(/up to 9/)
    expect(button('Find matches')).toBeEnabled()
  })
})

const failedRead = () => Promise.reject(new Error('Refused.'))
