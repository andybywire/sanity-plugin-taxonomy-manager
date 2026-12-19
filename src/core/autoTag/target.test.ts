import {describe, expect, it} from 'vitest'

import {parseFeatures, RELEASES_FEATURE, stagingTarget} from './target'

// #270: Studio's own check, from the project's /features list and the workspace's config.
describe('stagingTarget', () => {
  it("stages to a release when the project's features include Content Releases", () => {
    expect(RELEASES_FEATURE).toBe('contentReleases')
    expect(
      stagingTarget({features: ['studioComments', 'contentReleases'], releasesEnabled: true}),
    ).toBe('release')
  })

  it("stages to drafts when they don't, as on the dev project", () => {
    const dev = ['scheduledPublishing', 'singleDocRelease', 'studioComments']
    expect(stagingTarget({features: dev, releasesEnabled: true})).toBe('drafts')
  })

  it('stages to drafts when the workspace has turned releases off', () => {
    expect(stagingTarget({features: ['contentReleases'], releasesEnabled: false})).toBe('drafts')
  })

  it("stages to drafts when the list couldn't be read, as Studio treats a failed check", () => {
    expect(stagingTarget({features: null, releasesEnabled: true})).toBe('drafts')
  })
})

describe('parseFeatures', () => {
  it("takes the project's features as the API lists them", () => {
    expect(parseFeatures(['contentReleases', 'sanityTasks'])).toEqual([
      'contentReleases',
      'sanityTasks',
    ])
  })

  it("answers none for anything but a list of names, so it can't be misread as releases", () => {
    expect(parseFeatures({features: ['contentReleases']})).toBeNull()
    expect(parseFeatures(['contentReleases', 3])).toBeNull()
    expect(parseFeatures(null)).toBeNull()
  })
})
