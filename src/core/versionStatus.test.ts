import {describe, expect, it} from 'vitest'

import {conceptVersionLines, versionDate} from './versionStatus'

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
