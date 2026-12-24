import {act, fireEvent, render, screen, waitFor, within} from '@testing-library/react'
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
            <DocumentWatch
              scheme="scheme"
              schemeId="sch1"
              perspective={undefined}
              field={field}
              terms={NO_TERMS}
              readOnly={false}
            />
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

const NO_TERMS = new Set<string>()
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
    await says('Finding matches will use up to 9 embeddings search queries.')
    expect(button('Find matches')).toBeEnabled()
    expect(port.chunkSearches).toEqual([])
    expect(port.forwardSearches).toEqual([])
  })

  it('finds and refines a settled document in one press, then has a line and no button', async () => {
    show(createFakeDataPort(config()))
    await says(/up to 9/)
    await press('Find matches')
    await says('Tag recommendations are up to date.')
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.getByRole('status')).toHaveTextContent('Tag recommendations are up to date.')
  })

  // The branch's best scores 0.1, well under Good: no chip would show the search did anything.
  it('says when refining left this field no match', async () => {
    show(createFakeDataPort(config()), 'genre')
    await says(/up to 9/)
    await press('Find matches')
    await says('No strong or good matches for this field.')
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('counts down to refining after an edit, and announces what was found, then that it’s ready', async () => {
    mocks.form.document = formDocument({_updatedAt: agoISO(10)})
    const port = createFakeDataPort(config())
    show(port)
    await says('Finding matches will use 1 embeddings search query.')
    await press('Find matches')
    await says(/^Rank matches once document embeddings are updated\. Uses up to 8/)
    expect(button('Rank matches')).toBeDisabled()
    expect(button('Rank matches')).toHaveTextContent(/^Rank matches in [45]\d$/)
    expect(screen.getByRole('status')).toHaveTextContent('1 match found')

    const later = Date.now() + 61_000
    vi.spyOn(Date, 'now').mockReturnValue(later)
    await waitFor(() => expect(button('Rank matches')).toBeEnabled(), {timeout: 3000})
    expect(button('Rank matches')).toHaveTextContent(/^Rank matches$/)
    expect(screen.getByRole('status')).toHaveTextContent('Rank matches is ready')
    expect(port.forwardSearches).toEqual([])
  })

  it('offers to refresh stored matches once the document is edited', async () => {
    show(createFakeDataPort(config(scored(mocks.form.document))))
    await says('Tag recommendations are up to date.')
    act(() => mocks.form.edit({title: 'Retitled'}))
    await says(
      /^Refresh to update matches based on document edits\. Uses 1 embeddings search query\.$/,
    )
    expect(button('Refresh matches')).toBeEnabled()
    await press('Refresh matches')
    await says(/^Rank matches once/)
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
    await says('Finding matches will use up to 9 embeddings search queries.')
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
    await says('Tag recommendations are up to date.')
  })

  it('warns on an uncalibrated scheme with the cost, then keeps the warning without a button', async () => {
    show(createFakeDataPort(config({records: uncalibrated()})))
    expect(await says(NOT_CALIBRATED)).toHaveTextContent(/Uses 1 embeddings search query\.$/)
    await press('Find matches')
    await waitFor(() => expect(screen.queryByRole('button')).toBeNull())
    expect(await says(NOT_CALIBRATED)).toHaveTextContent(/may be less accurate\.$/)
    // New text can be searched again.
    act(() => mocks.form.edit({body: 'Edited.'}))
    await waitFor(() => expect(button('Find matches')).toBeEnabled())
  })

  // #304, piece 3.
  describe('what stops a search', () => {
    const details = async (title: string) => {
      await press('Details')
      return within(screen.getByRole('dialog', {name: title, hidden: true}))
    }

    it('says AutoTag isn’t available when the scheme can’t be read, and why', async () => {
      const fake = createFakeDataPort(config())
      show({...fake, useReadSchemeConcepts: () => failedRead})
      await says('AutoTag configuration is not available.')
      expect(screen.getAllByRole('button')).toEqual([button('Details')])
      const box = await details('The concept scheme couldn’t be read.')
      expect(box.getByText('Refused.')).toBeInTheDocument()
    })

    it('says so with embeddings off, but not over matches still of the document’s text', async () => {
      const embeddingsSettings = {enabled: false, projection: null, status: 'ready'} as const
      show(createFakeDataPort(config({embeddingsSettings, ...scored(mocks.form.document)})))
      await says('Tag recommendations are up to date.')
      act(() => mocks.form.edit({title: 'Retitled'}))
      await says('AutoTag configuration is not available.')
      const box = await details('Embeddings are off for this dataset')
      expect(box.getByText(/Turn embeddings on for this dataset/)).toBeInTheDocument()
    })

    it('says where to write in a document with no text', async () => {
      mocks.form.document = formDocument({title: undefined, body: undefined})
      show(createFakeDataPort(config()))
      await says(/^This document has no text to match yet\./)
      expect(button('Find matches')).toBeDisabled()
    })

    it('says a search failed, and tries again only when asked', async () => {
      const fake = createFakeDataPort(config())
      const search = fake.useChunkSearch()
      let up = false
      const flaky: typeof search = (params) => (up ? search(params) : failedRead())
      show({...fake, useChunkSearch: () => flaky})
      await says(/up to 9/)
      await press('Find matches')
      await says(
        'Matches couldn’t be found. Verify your connection and try again. Uses up to 9 embeddings search queries.',
      )
      expect(screen.getByRole('status')).toHaveTextContent(/^Matches couldn’t be found/)
      const box = await details('The last search failed.')
      expect(
        box.getByText('Refused. Searches already sent still count toward your plan.'),
      ).toBeInTheDocument()

      up = true
      await press('Find matches')
      await says('Tag recommendations are up to date.')
      expect(screen.queryByRole('button', {name: 'Details'})).toBeNull()
    })

    it('saves matches again after a write that failed, for no searches', async () => {
      const fake = createFakeDataPort(config())
      const write = fake.useWriteRecords()
      let up = false
      const flaky: typeof write = (mutations) => (up ? write(mutations) : failedRead())
      show({...fake, useWriteRecords: () => flaky})
      await says(/up to 9/)
      await press('Find matches')
      await says('These matches weren’t saved. Saving again uses no searches.')
      const spent = fake.forwardSearches.length
      up = true
      await press('Save matches')
      await says('Tag recommendations are up to date.')
      expect(fake.recordWrites).toHaveLength(1)
      expect(fake.forwardSearches).toHaveLength(spent)
    })

    it('says who can save them where the role can’t, with nothing to press', async () => {
      const refusal = Object.assign(new Error('Insufficient permissions'), {
        details: {items: [{error: {type: 'insufficientPermissionsError'}}]},
      })
      const fake = createFakeDataPort(config())
      show({...fake, useWriteRecords: () => () => Promise.reject(refusal)})
      await says(/up to 9/)
      await press('Find matches')
      await says(/^Your role can’t save these matches/)
      expect(screen.getAllByRole('button')).toEqual([button('Details')])
      const box = await details('These matches weren’t saved.')
      expect(box.getByText(/^Ask someone who can publish/)).toBeInTheDocument()
      // An edit brings the search back: the role stops the saving, not the matching.
      act(() => mocks.form.edit({title: 'Retitled'}))
      await waitFor(() => expect(button('Refresh matches')).toBeEnabled())
    })
  })
})

const failedRead = () => Promise.reject(new Error('Refused.'))
