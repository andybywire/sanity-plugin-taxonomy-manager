import {type ReactNode, useMemo} from 'react'

import {type VersionStatus, VersionStatusContext} from '../context'
import {useTaxonomyDataPort} from '../seams/TaxonomyPortContext'

/**
 * #### Version Status Provider
 * Watches every version of the concepts on screen, and the active releases,
 * and provides both to the rows below as `VersionStatusContext`.
 *
 * A component rather than two watches in `Hierarchy`, so that a tree which
 * draws no markers never mounts it — and never opens either watch. A watch
 * cannot be skipped from inside a component, because hooks run on every
 * render; an empty id list quiets a query, but its listener connection is
 * opened all the same. The field input's browse dialog draws no markers, so
 * it opens neither connection and runs neither query.
 *
 * `ids` are the published ids the tree is showing, sorted: a query parameter,
 * which `useListeningQuery` memoizes by its JSON, so an unstable order would
 * resubscribe the listener on every tree update.
 */
export function VersionStatusProvider({
  ids,
  children,
}: {
  ids: readonly string[]
  children: ReactNode
}) {
  const port = useTaxonomyDataPort()
  const {data: versions} = port.useWatchConceptVersions({ids})
  const {data: releases} = port.useWatchReleases()

  const value = useMemo<VersionStatus>(() => ({versions, releases}), [versions, releases])

  return <VersionStatusContext.Provider value={value}>{children}</VersionStatusContext.Provider>
}
