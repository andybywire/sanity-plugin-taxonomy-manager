import {act, screen, within} from '@testing-library/react'
import {Activity} from 'react'
import {afterEach, describe, expect, it, vi} from 'vitest'

import type {VersionLine} from '../../core/versionStatus'
import {renderWithUi} from '../../test/renderWithUi'

import {VersionStatusTooltip} from './VersionStatusTooltip'

// Studio's locale. The dates below are years back, so they read as dates
// rather than as relative times whatever day the test runs.
vi.mock('sanity', () => ({useCurrentLocale: () => ({id: 'en-US'})}))

const published: VersionLine = {
  marker: 'published',
  title: 'Published',
  verb: 'Published',
  at: '2020-11-17T12:00:00Z',
}
const draft: VersionLine = {
  marker: 'draft',
  title: 'Draft',
  verb: 'Edited',
  at: '2021-02-08T12:00:00Z',
}

describe('VersionStatusTooltip', () => {
  it('gives each version its title, its dated line and its marker, as Studio does', () => {
    renderWithUi(<VersionStatusTooltip lines={[published, draft]} />)

    const [first, second] = screen.getAllByTestId('version-status')
    expect(within(first).getByText('Published')).toBeInTheDocument()
    expect(within(first).getByText('Published Nov 17, 2020')).toBeInTheDocument()
    expect(within(first).getByRole('img', {name: 'Published'})).toBeInTheDocument()
    expect(within(second).getByText('Draft')).toBeInTheDocument()
    expect(within(second).getByText('Edited Feb 8, 2021')).toBeInTheDocument()
    expect(within(second).getByRole('img', {name: 'Not published'})).toBeInTheDocument()
  })

  it('shows a version without a date by its title alone', () => {
    renderWithUi(<VersionStatusTooltip lines={[{...draft, at: undefined}]} />)

    expect(screen.getByText('Draft')).toBeInTheDocument()
    expect(screen.queryByText(/^Edited/)).not.toBeInTheDocument()
  })
})

/*
 * `@sanity/ui`'s Tooltip keeps its content in a hidden `<Activity>`, which
 * React renders ahead of time and keeps around between openings. A date read
 * during that render would be the moment the tree loaded, not the moment the
 * tooltip opened — so an edit made minutes later would still say "just now".
 */
describe('VersionStatusTooltip (when it is read)', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('dates against the moment it is shown, not the moment it was prepared', async () => {
    vi.useFakeTimers({toFake: ['Date']})
    vi.setSystemTime(new Date('2026-12-03T12:00:00Z'))
    const edited: VersionLine = {...draft, at: '2026-12-03T11:59:58Z'}
    // One element across both renders, as the Tooltip holds its content: React
    // then has no new props to re-render it for.
    const content = <VersionStatusTooltip lines={[edited]} />
    const tooltip = (mode: 'hidden' | 'visible') => <Activity mode={mode}>{content}</Activity>

    const {rerender} = renderWithUi(tooltip('hidden'))
    vi.setSystemTime(new Date('2026-12-03T13:00:00Z'))
    await act(async () => rerender(tooltip('visible')))

    expect(screen.getByText('Edited 1 hr. ago')).toBeInTheDocument()
  })
})
