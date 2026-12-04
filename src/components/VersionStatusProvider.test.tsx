import {render} from '@testing-library/react'
import {useContext} from 'react'
import {describe, expect, it} from 'vitest'

import {type VersionStatus, VersionStatusContext} from '../context'
import type {ReleaseSummary} from '../core/releases'
import {TaxonomyPortProvider} from '../seams/TaxonomyPortContext'
import {createFakeDataPort} from '../test/FakeDataPort'

import {VersionStatusProvider} from './VersionStatusProvider'

const ASAP: ReleaseSummary = {
  name: 'rAsap',
  title: 'Anthropology refresh',
  releaseType: 'asap',
  createdAt: '2026-12-04T18:51:30Z',
  publishAt: undefined,
  intendedPublishAt: undefined,
}

/** Renders a probe under whatever is given, and returns what it read. */
function readStatus(wrap: (probe: React.ReactNode) => React.ReactNode): VersionStatus | undefined {
  const holder: {read: boolean; value: VersionStatus | undefined} = {read: false, value: undefined}
  function Probe() {
    holder.value = useContext(VersionStatusContext)
    holder.read = true
    return null
  }
  render(<>{wrap(<Probe />)}</>)
  if (!holder.read) throw new Error('The probe never rendered')
  return holder.value
}

describe('VersionStatusProvider', () => {
  it('hands the rows each concept’s versions and the active releases', () => {
    const port = createFakeDataPort({
      conceptVersions: {a: {published: {updatedAt: '2025-11-17T10:00:00Z'}}},
      releases: [ASAP],
    })
    const status = readStatus((probe) => (
      <TaxonomyPortProvider port={port}>
        <VersionStatusProvider ids={['a']}>{probe}</VersionStatusProvider>
      </TaxonomyPortProvider>
    ))

    expect(status?.versions?.get('a')).toEqual({published: {updatedAt: '2025-11-17T10:00:00Z'}})
    expect(status?.releases?.get('rAsap')).toEqual(ASAP)
    expect(port.lastVersionsParams).toEqual({ids: ['a']})
  })

  it('reports each as null until its query lands', () => {
    const status = readStatus((probe) => (
      <TaxonomyPortProvider port={createFakeDataPort()}>
        <VersionStatusProvider ids={[]}>{probe}</VersionStatusProvider>
      </TaxonomyPortProvider>
    ))

    expect(status).toEqual({versions: null, releases: null})
  })

  // A row reads this to decide whether to draw markers at all.
  it('leaves the context undefined anywhere it is not mounted', () => {
    expect(readStatus((probe) => probe)).toBeUndefined()
  })
})
