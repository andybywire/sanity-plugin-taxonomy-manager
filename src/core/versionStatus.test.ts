import {describe, expect, it} from 'vitest'

import type {ReleaseSummary} from './releases'
import {
  conceptVersionLines,
  conceptVersionsFromRows,
  versionDate,
  versionStatusLines,
} from './versionStatus'

describe('conceptVersionLines', () => {
  it('describes a concept that is only published by its own timestamp', () => {
    expect(
      conceptVersionLines({
        markers: ['published'],
        node: {_createdAt: '2025-01-01T00:00:00Z', _updatedAt: '2025-11-17T10:00:00Z'},
        publishedAt: undefined,
      }),
    ).toEqual([
      {marker: 'published', title: 'Published', verb: 'Published', at: '2025-11-17T10:00:00Z'},
    ])
  })

  // Read under drafts, a drafted concept's own timestamps are its draft's, so
  // the published date comes from the published query.
  it('dates a drafted concept’s published version from the published query, published first', () => {
    expect(
      conceptVersionLines({
        markers: ['draft', 'published'],
        node: {_createdAt: '2025-01-01T00:00:00Z', _updatedAt: '2026-02-08T09:00:00Z'},
        publishedAt: '2025-11-17T10:00:00Z',
      }),
    ).toEqual([
      {marker: 'published', title: 'Published', verb: 'Published', at: '2025-11-17T10:00:00Z'},
      {marker: 'draft', title: 'Draft', verb: 'Edited', at: '2026-02-08T09:00:00Z'},
    ])
  })

  // Studio's rule: a version never written since it was made was created.
  it('calls a draft untouched since it was made created rather than edited', () => {
    const [line] = conceptVersionLines({
      markers: ['draft'],
      node: {_createdAt: '2026-02-08T09:00:00Z', _updatedAt: '2026-02-08T09:00:00Z'},
      publishedAt: undefined,
    })
    expect(line).toEqual({
      marker: 'draft',
      title: 'Draft',
      verb: 'Created',
      at: '2026-02-08T09:00:00Z',
    })
  })

  it('leaves the date off a line it has no date for', () => {
    const [line] = conceptVersionLines({markers: ['draft'], node: {}, publishedAt: undefined})
    expect(line.at).toBeUndefined()
  })

  it('has no lines where there are no markers', () => {
    expect(conceptVersionLines({markers: [], node: {}, publishedAt: undefined})).toEqual([])
  })
})

describe('versionStatusLines', () => {
  const release = (
    name: string,
    releaseType: ReleaseSummary['releaseType'],
    overrides: Partial<ReleaseSummary> = {},
  ): [string, ReleaseSummary] => [
    name,
    {
      name,
      title: name,
      releaseType,
      createdAt: '2026-01-01T00:00:00Z',
      publishAt: undefined,
      intendedPublishAt: undefined,
      ...overrides,
    },
  ]
  const releases = new Map([
    release('rAsap', 'asap', {title: 'Anthropology refresh'}),
    release('rSchd', 'scheduled', {title: 'Grade band rework', intendedPublishAt: '2027-01-15'}),
    release('rUndc', 'undecided', {title: 'Life sciences cleanup'}),
  ])

  it('lists published, then draft, then each release — Studio’s order', () => {
    const lines = versionStatusLines({
      versions: {
        published: {createdAt: '2023-05-29T00:00:00Z', updatedAt: '2025-11-17T10:00:00Z'},
        draft: {createdAt: '2026-02-08T09:00:00Z', updatedAt: '2026-02-09T09:00:00Z'},
        releases: [
          {release: 'rAsap', createdAt: '2023-05-29T00:00:00Z', updatedAt: '2026-12-04T19:00:00Z'},
          {release: 'rUndc', createdAt: '2023-05-29T00:00:00Z', updatedAt: '2026-12-04T18:00:00Z'},
          {release: 'rSchd', createdAt: '2023-05-29T00:00:00Z', updatedAt: '2026-12-04T17:00:00Z'},
        ],
      },
      releases,
    })

    expect(lines.map((line) => [line.marker, line.title])).toEqual([
      ['published', 'Published'],
      ['draft', 'Draft'],
      ['undecided', 'Life sciences cleanup'],
      ['scheduled', 'Grade band rework'],
      ['asap', 'Anthropology refresh'],
    ])
  })

  it('dates a published version as published, and any other by created or edited', () => {
    const [published, draft, inRelease] = versionStatusLines({
      versions: {
        published: {createdAt: '2023-05-29T00:00:00Z', updatedAt: '2025-11-17T10:00:00Z'},
        draft: {createdAt: '2026-02-08T09:00:00Z', updatedAt: '2026-02-08T09:00:00Z'},
        releases: [
          {release: 'rAsap', createdAt: '2023-05-29T00:00:00Z', updatedAt: '2026-12-04T19:00:00Z'},
        ],
      },
      releases,
    })

    expect(published).toMatchObject({verb: 'Published', at: '2025-11-17T10:00:00Z'})
    expect(draft).toMatchObject({verb: 'Created', at: '2026-02-08T09:00:00Z'})
    expect(inRelease).toMatchObject({verb: 'Edited', at: '2026-12-04T19:00:00Z'})
  })

  // Two versions in releases of one type share a marker, so the marker cannot
  // be the line's identity.
  it('keys each line uniquely, even when two releases share a type', () => {
    const lines = versionStatusLines({
      versions: {
        releases: [
          {release: 'rAsap', updatedAt: '2026-12-04T19:00:00Z'},
          {release: 'rAsap2', updatedAt: '2026-12-04T19:00:00Z'},
        ],
      },
      releases: new Map([...releases, release('rAsap2', 'asap')]),
    })

    expect(lines.map((line) => line.marker)).toEqual(['asap', 'asap'])
    expect(new Set(lines.map((line) => line.key)).size).toBe(2)
  })

  // Studio lists only active releases. A version whose release the plugin does
  // not know has no title, type or icon to draw.
  it('leaves out a version whose release is not among the active ones', () => {
    const lines = versionStatusLines({
      versions: {
        published: {updatedAt: '2025-11-17T10:00:00Z'},
        releases: [{release: 'rGone', updatedAt: '2026-12-04T19:00:00Z'}],
      },
      releases,
    })

    expect(lines.map((line) => line.key)).toEqual(['published'])
  })

  it('carries a long release title cut, with the whole of it alongside', () => {
    const long = 'A release title that runs on well past the fifty character mark'
    const [line] = versionStatusLines({
      versions: {releases: [{release: 'rLong', updatedAt: '2026-12-04T19:00:00Z'}]},
      releases: new Map([release('rLong', 'undecided', {title: long})]),
    })

    expect(line).toMatchObject({title: `${long.slice(0, 50)}…`, fullTitle: long})
  })

  it('has no lines for a concept with no versions', () => {
    expect(versionStatusLines({versions: {}, releases})).toEqual([])
  })
})

describe('conceptVersionsFromRows', () => {
  it('gathers each concept’s published, draft and release versions under its published id', () => {
    const versions = conceptVersionsFromRows([
      {_id: 'c1', _createdAt: '2023-05-29T00:00:00Z', _updatedAt: '2025-11-17T10:00:00Z'},
      {_id: 'drafts.c1', _createdAt: '2026-02-08T09:00:00Z', _updatedAt: '2026-02-09T09:00:00Z'},
      {
        _id: 'versions.rAsap.c1',
        _createdAt: '2023-05-29T00:00:00Z',
        _updatedAt: '2026-12-04T19:00:00Z',
      },
      {_id: 'c2', _createdAt: '2023-05-29T00:00:00Z', _updatedAt: '2025-01-01T00:00:00Z'},
    ])

    expect(versions.get('c1')).toEqual({
      published: {createdAt: '2023-05-29T00:00:00Z', updatedAt: '2025-11-17T10:00:00Z'},
      draft: {createdAt: '2026-02-08T09:00:00Z', updatedAt: '2026-02-09T09:00:00Z'},
      releases: [
        {release: 'rAsap', createdAt: '2023-05-29T00:00:00Z', updatedAt: '2026-12-04T19:00:00Z'},
      ],
    })
    expect(versions.get('c2')).toEqual({
      published: {createdAt: '2023-05-29T00:00:00Z', updatedAt: '2025-01-01T00:00:00Z'},
    })
  })

  // A concept created inside a release has no published document, and still
  // has to be found under its published id, where the tree knows it.
  it('files a concept that exists only in a release under its published id', () => {
    const versions = conceptVersionsFromRows([
      {_id: 'versions.rAsap.new-1', _createdAt: 'a', _updatedAt: 'a'},
      {_id: 'versions.rUndc.new-1', _createdAt: 'b', _updatedAt: 'c'},
    ])

    expect(versions.get('new-1')).toEqual({
      releases: [
        {release: 'rAsap', createdAt: 'a', updatedAt: 'a'},
        {release: 'rUndc', createdAt: 'b', updatedAt: 'c'},
      ],
    })
  })

  it('is empty for no rows', () => {
    expect(conceptVersionsFromRows([]).size).toBe(0)
  })
})

describe('versionDate', () => {
  const now = new Date('2026-12-03T12:00:00Z')
  const ago = (ms: number) => new Date(now.getTime() - ms).toISOString()
  const SECOND = 1000
  const MINUTE = 60 * SECOND
  const HOUR = 60 * MINUTE
  const DAY = 24 * HOUR
  const date = (at: string) => versionDate(at, now, 'en-US')

  it('gives a date a month or more back, with the year only beyond a year', () => {
    expect(date('2026-02-08T12:00:00Z')).toBe('Feb 8')
    expect(date('2025-11-17T12:00:00Z')).toBe('Nov 17, 2025')
  })

  it('counts weeks, then days, in Studio’s short phrasing', () => {
    expect(date(ago(8 * DAY))).toBe('last week')
    expect(date(ago(15 * DAY))).toBe('2 wk. ago')
    expect(date(ago(30 * HOUR))).toBe('yesterday')
    expect(date(ago(3 * DAY))).toBe('3 days ago')
  })

  it('counts hours, minutes and seconds, and calls the last ten seconds just now', () => {
    expect(date(ago(3 * HOUR))).toBe('3 hr. ago')
    expect(date(ago(5 * MINUTE))).toBe('5 min. ago')
    expect(date(ago(30 * SECOND))).toBe('30 sec. ago')
    expect(date(ago(5 * SECOND))).toBe('just now')
  })

  it('gives nothing for a timestamp it cannot read', () => {
    expect(date('not a date')).toBe('')
  })
})
