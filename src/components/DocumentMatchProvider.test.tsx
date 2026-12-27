import {act, renderHook} from '@testing-library/react'
import type {ReactNode} from 'react'
import {describe, expect, it} from 'vitest'

import {TaxonomyPortProvider} from '../seams/TaxonomyPortContext'
import {createFakeDataPort} from '../test/FakeDataPort'
import {UiProviders} from '../test/renderWithUi'

import {DocumentMatchProvider, useAutoTagOn, useDocumentMatchHolder} from './DocumentMatchProvider'

const port = createFakeDataPort({})
const wrapper = ({children}: {children: ReactNode}) => (
  <UiProviders>
    <TaxonomyPortProvider port={port}>
      <DocumentMatchProvider>{children}</DocumentMatchProvider>
    </TaxonomyPortProvider>
  </UiProviders>
)

// D127: each AutoTag field asked for the holder only to see whether there was one, and so was
// drawn again at every keystroke in its document.
describe('useAutoTagOn', () => {
  it('says whether AutoTag is on, and isn’t drawn again as a document is written', () => {
    let draws = 0
    let note: NonNullable<ReturnType<typeof useDocumentMatchHolder>>['note'] | undefined
    function Watch() {
      note = useDocumentMatchHolder()?.note
      return null
    }
    const {result} = renderHook(
      () => {
        draws += 1
        return useAutoTagOn()
      },
      {
        wrapper: ({children}: {children: ReactNode}) =>
          wrapper({
            children: (
              <>
                <Watch />
                {children}
              </>
            ),
          }),
      },
    )
    expect(result.current).toBe(true)
    const before = draws
    for (const text of ['a', 'ab', 'abc']) {
      act(() => note?.({scheme: 's', document: 'd', perspective: undefined}, text, 0))
    }
    expect(draws).toBe(before)
    expect(renderHook(() => useAutoTagOn()).result.current).toBe(false)
  })
})
