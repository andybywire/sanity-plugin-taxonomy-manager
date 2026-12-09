import {act, screen, within} from '@testing-library/react'
import {Activity} from 'react'
import {afterEach, describe, expect, it, vi} from 'vitest'

import {versionDate, type VersionStatusLine} from '../../core/versionStatus'
import {renderWithUi} from '../../test/renderWithUi'

import {VersionStatusTooltip} from './VersionStatusTooltip'

// Studio's locale is `en-US`, as `renderWithUi` gives it. The dates below are
// years back, so they read as dates rather than as relative times whatever day
// the test runs.

const published: VersionStatusLine = {
  key: 'published',
  marker: 'published',
  title: 'Published',
  fullTitle: 'Published',
  verb: 'Published',
  at: '2020-11-17T12:00:00Z',
}
const draft: VersionStatusLine = {
  key: 'draft',
  marker: 'draft',
  title: 'Draft',
  fullTitle: 'Draft',
  verb: 'Edited',
  at: '2021-02-08T12:00:00Z',
}
const inRelease: VersionStatusLine = {
  key: 'release:rAsap',
  marker: 'asap',
  title: 'Anthropology refresh',
  fullTitle: 'Anthropology refresh',
  verb: 'Edited',
  at: '2021-03-01T12:00:00Z',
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

  // The line Studio's reference preview showed over the release-only term:
  // the release's title over its dated line, beside its type's glyph.
  it('gives a release version the release’s title and its type’s glyph', () => {
    renderWithUi(<VersionStatusTooltip lines={[published, inRelease]} />)

    const [, release] = screen.getAllByTestId('version-status')
    expect(within(release).getByText('Anthropology refresh')).toBeInTheDocument()
    expect(within(release).getByText('Edited Mar 1, 2021')).toBeInTheDocument()
    expect(within(release).getByRole('img', {name: 'In an ASAP release'})).toBeInTheDocument()
    expect(release.querySelector('[data-sanity-icon="bolt-small"]')).not.toBeNull()
  })

  it('carries the whole of a cut release title in its title attribute, and only then', () => {
    const long = `${'x'.repeat(50)}…`
    renderWithUi(
      <VersionStatusTooltip
        lines={[inRelease, {...inRelease, key: 'release:rLong', title: long, fullTitle: 'whole'}]}
      />,
    )

    // `Text` puts the attribute on its outer element, around the text's span.
    expect(screen.getByText('Anthropology refresh').closest('[title]')).toBeNull()
    expect(screen.getByText(long).closest('[title]')).toHaveAttribute('title', 'whole')
  })

  it('shows a version without a date by its title alone', () => {
    renderWithUi(<VersionStatusTooltip lines={[{...draft, at: undefined}]} />)

    expect(screen.getByText('Draft')).toBeInTheDocument()
    expect(screen.queryByText(/^Edited/)).not.toBeInTheDocument()
  })
})

/*
 * The locale is read from Studio's own locale context, which is the one entry
 * both Studio 6 and 7 publish it from (#216). Outside a Studio locale — a test,
 * or a host that renders the component bare — dates fall back to the
 * runtime's locale rather than failing to render.
 */
describe('VersionStatusTooltip (locale)', () => {
  it('phrases dates in Studio’s locale', () => {
    renderWithUi(<VersionStatusTooltip lines={[published]} />, {locale: 'de-DE'})

    expect(screen.getByText('Published 17. Nov. 2020')).toBeInTheDocument()
  })

  it('falls back to the runtime’s locale outside a Studio locale', () => {
    renderWithUi(<VersionStatusTooltip lines={[published]} />, {locale: null})

    const runtimeLocale = new Intl.DateTimeFormat().resolvedOptions().locale
    const date = versionDate(published.at!, new Date(), runtimeLocale)
    expect(screen.getByText(`Published ${date}`)).toBeInTheDocument()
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
    const edited: VersionStatusLine = {...draft, at: '2026-12-03T11:59:58Z'}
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
