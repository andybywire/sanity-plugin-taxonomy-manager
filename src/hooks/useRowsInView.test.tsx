import {act, render, screen} from '@testing-library/react'
import {afterEach, describe, expect, it, vi} from 'vitest'

import {ROWS_AT_A_TIME, useRowsInView} from './useRowsInView'

/** Each observer made, so a test can say that the list's end has come into view. */
let watching: {reach: () => void; live: boolean}[] = []

function installObserver() {
  watching = []
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      private own: {reach: () => void; live: boolean}
      constructor(callback: (entries: {isIntersecting: boolean}[]) => void) {
        this.own = {reach: () => callback([{isIntersecting: true}]), live: false}
        watching.push(this.own)
      }
      observe() {
        this.own.live = true
      }
      disconnect() {
        this.own.live = false
      }
    },
  )
}

function List({total}: {total: number}) {
  const {shown, endRef} = useRowsInView(total)
  return (
    <>
      <ul>
        {Array.from({length: shown}, (_, i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
      {endRef ? <div ref={endRef} data-testid="end" /> : null}
    </>
  )
}

const rows = () => screen.getAllByRole('listitem').length
const reachTheEnd = () => act(() => watching.filter((w) => w.live).forEach((w) => w.reach()))

// D128: the Staging Preview drew every document at once.
describe('useRowsInView', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('draws the first rows, and more each time the end comes near, until there are none', () => {
    installObserver()
    render(<List total={ROWS_AT_A_TIME * 2 + 7} />)
    expect(rows()).toBe(ROWS_AT_A_TIME)
    reachTheEnd()
    expect(rows()).toBe(ROWS_AT_A_TIME * 2)
    reachTheEnd()
    expect(rows()).toBe(ROWS_AT_A_TIME * 2 + 7)
    expect(screen.queryByTestId('end')).toBeNull()
    expect(watching.filter((w) => w.live)).toEqual([])
  })

  it('draws a short list whole, watching nothing', () => {
    installObserver()
    render(<List total={12} />)
    expect(rows()).toBe(12)
    expect(watching).toEqual([])
  })

  it('draws every row where a browser can’t say what’s in view', () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    render(<List total={ROWS_AT_A_TIME + 1} />)
    expect(rows()).toBe(ROWS_AT_A_TIME + 1)
  })
})
