import {describe, expect, it} from 'vitest'

import {
  compareReleases,
  releasesFromRows,
  releaseTitle,
  releaseTone,
  type ReleaseSummary,
} from './releases'

const release = (overrides: Partial<ReleaseSummary> & {name: string}): ReleaseSummary => ({
  title: undefined,
  releaseType: 'asap',
  createdAt: '2026-01-01T00:00:00Z',
  publishAt: undefined,
  intendedPublishAt: undefined,
  ...overrides,
})

const order = (releases: ReleaseSummary[]) => [...releases].sort(compareReleases).map((r) => r.name)

describe('compareReleases', () => {
  it('puts undecided releases first, scheduled next, ASAP last', () => {
    expect(
      order([
        release({name: 'asap', releaseType: 'asap'}),
        release({name: 'scheduled', releaseType: 'scheduled', intendedPublishAt: '2027-01-01'}),
        release({name: 'undecided', releaseType: 'undecided'}),
      ]),
    ).toEqual(['undecided', 'scheduled', 'asap'])
  })

  it('orders undecided and ASAP releases newest first', () => {
    expect(
      order([
        release({name: 'old', releaseType: 'undecided', createdAt: '2026-01-01T00:00:00Z'}),
        release({name: 'new', releaseType: 'undecided', createdAt: '2026-06-01T00:00:00Z'}),
      ]),
    ).toEqual(['new', 'old'])
    expect(
      order([
        release({name: 'old', releaseType: 'asap', createdAt: '2026-01-01T00:00:00Z'}),
        release({name: 'new', releaseType: 'asap', createdAt: '2026-06-01T00:00:00Z'}),
      ]),
    ).toEqual(['new', 'old'])
  })

  it('orders scheduled releases latest publish date first, from publishAt before the intent', () => {
    expect(
      order([
        release({name: 'january', releaseType: 'scheduled', intendedPublishAt: '2027-01-15'}),
        release({
          name: 'march',
          releaseType: 'scheduled',
          intendedPublishAt: '2026-12-01',
          publishAt: '2027-03-01',
        }),
      ]),
    ).toEqual(['march', 'january'])
  })

  it('puts a scheduled release with no date after the dated ones', () => {
    expect(
      order([
        release({name: 'undated', releaseType: 'scheduled'}),
        release({name: 'dated', releaseType: 'scheduled', intendedPublishAt: '2027-01-15'}),
      ]),
    ).toEqual(['dated', 'undated'])
  })
})

describe('releaseTone', () => {
  it('gives each release type the tone Studio badges it with', () => {
    expect(releaseTone('asap')).toBe('caution')
    expect(releaseTone('scheduled')).toBe('suggest')
    expect(releaseTone('undecided')).toBe('neutral')
  })
})

describe('releaseTitle', () => {
  it('uses the release’s own title', () => {
    expect(releaseTitle('Anthropology refresh')).toEqual({
      title: 'Anthropology refresh',
      fullTitle: 'Anthropology refresh',
    })
  })

  it('calls a release with no title untitled, as Studio does', () => {
    expect(releaseTitle(undefined).title).toBe('Untitled release')
    expect(releaseTitle('').title).toBe('Untitled release')
  })

  it('cuts a title past fifty characters with an ellipsis, and keeps the whole of it', () => {
    const long = 'A release title that runs on well past the fifty character mark'
    expect(releaseTitle(long)).toEqual({title: `${long.slice(0, 50)}…`, fullTitle: long})
  })

  it('leaves a title of exactly fifty characters alone', () => {
    const fifty = 'x'.repeat(50)
    expect(releaseTitle(fifty).title).toBe(fifty)
  })
})

describe('releasesFromRows', () => {
  it('names each release by its id, without the system prefix', () => {
    const releases = releasesFromRows([
      {
        _id: '_.releases.rAsap0173',
        _createdAt: '2026-12-04T18:51:30Z',
        publishAt: null,
        title: 'Anthropology refresh',
        releaseType: 'asap',
        intendedPublishAt: null,
      },
    ])

    expect(releases.get('rAsap0173')).toEqual({
      name: 'rAsap0173',
      title: 'Anthropology refresh',
      releaseType: 'asap',
      createdAt: '2026-12-04T18:51:30Z',
      publishAt: undefined,
      intendedPublishAt: undefined,
    })
  })

  it('keeps a scheduled release’s dates', () => {
    const [summary] = releasesFromRows([
      {
        _id: '_.releases.rSchd',
        _createdAt: '2026-12-04T18:51:31Z',
        publishAt: '2027-03-01T00:00:00Z',
        title: 'Grade band rework',
        releaseType: 'scheduled',
        intendedPublishAt: '2027-01-15T17:00:00Z',
      },
    ]).values()

    expect(summary).toMatchObject({
      publishAt: '2027-03-01T00:00:00Z',
      intendedPublishAt: '2027-01-15T17:00:00Z',
    })
  })

  // Only a type the plugin can draw survives; anything else is no type at all,
  // which is what the marker and line rules know how to leave out.
  it('drops a release type it does not know', () => {
    const [summary] = releasesFromRows([
      {_id: '_.releases.rOdd', _createdAt: '2026-01-01T00:00:00Z', releaseType: 'someday'},
    ]).values()

    expect(summary.releaseType).toBeUndefined()
  })
})
