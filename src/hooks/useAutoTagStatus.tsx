import {useCallback, useContext, useEffect, useMemo, useRef, useState} from 'react'
import {useSchema} from 'sanity'

import {SchemeRunContext} from '../components/SchemeRunProvider'
import {CONCEPTS_PERSPECTIVE, releaseOf, type ConceptDrafts} from '../core/autoTag/published'
import {mergeRules} from '../core/autoTag/config'
import {schemeFields, type SchemaTypeLike} from '../core/autoTag/fields'
import type {Coverage} from '../core/autoTag/readiness'
import type {SchemeRecord} from '../core/autoTag/records'
import type {ReleaseState} from '../core/autoTag/staged'
import type {RunConcept} from '../core/autoTag/run'
import {DEFAULT_SELECTION_RULES} from '../core/autoTag/selection'
import {autoTagStatus, type AutoTagStatus} from '../core/autoTag/status'
import type {TaxonomyPerspective} from '../core/ports'
import {useTaxonomyDataPort} from '../seams/TaxonomyPortContext'

type Reads = {
  concepts: RunConcept[]
  counts: ReadonlyMap<string, number>
  schemeRecord: SchemeRecord | null
  /** The document of the release the scheme record names as staged (D36). */
  release: ReleaseState | null
  /** What a run doesn't evaluate as it stands (#289). */
  drafts: ConceptDrafts
}

const NO_COVERAGE: ReadonlyMap<string, Coverage> = new Map()
const NO_PROJECTED_FIELDS: ReadonlyMap<string, readonly string[]> = new Map()

/**
 * #### Use Auto Tag Status
 * What the scheme panel shows before a run (`core/autoTag/status`): the
 * readiness report, every field bound to the scheme with its coverage and
 * document count, the concepts, and the calibration.
 *
 * Read with one-shot queries when the panel opens, again when a run of this
 * scheme finishes or is applied, and on `refresh()` (Andy, 2026-12-08): no
 * listeners. The embeddings settings and the project's rules come from the
 * run holder, which reads the settings once when the Studio loads.
 *
 * @param scheme - the scheme document's published id
 * @param schemeId - the scheme's `schemeId` field, which the fields' filters name
 * @param perspective - which version of each concept and document is read
 * @throws Error outside `SchemeRunProvider`, which the plugin mounts around the
 *   Studio when Auto Tag is on
 */
export function useAutoTagStatus({
  scheme,
  schemeId,
  perspective,
}: {
  scheme: string
  schemeId: string
  perspective: TaxonomyPerspective
}) {
  const holder = useContext(SchemeRunContext)
  if (!holder) {
    throw new Error(
      '[autoTag] useAutoTagStatus needs the SchemeRunProvider the plugin mounts around the Studio',
    )
  }
  const {settings, settingsLoading, autoTag, runs, cleared} = holder
  // Clearing the staged release changes what the panel shows: read again (D36).
  const clears = cleared.get(scheme) ?? 0
  const port = useTaxonomyDataPort()
  const schema = useSchema()

  const fields = useMemo(() => {
    const types = schema
      .getTypeNames()
      .map((name) => schema.get(name))
      .filter((type) => type !== undefined) as unknown as SchemaTypeLike[]
    return schemeFields(types, schemeId)
  }, [schema, schemeId])
  const documentTypes = useMemo(() => [...new Set(fields.map((f) => f.documentType))], [fields])
  const typesKey = documentTypes.join('\u0000')
  const coverageTypes = useMemo(() => [...documentTypes, 'skosConcept'], [documentTypes])
  const {
    coverage,
    projectedFields,
    loading: coverageLoading,
  } = port.useTypeCoverage({
    types: coverageTypes,
    projection: settings?.projection ?? null,
  })

  const readSchemeConcepts = port.useReadSchemeConcepts()
  const readConceptDrafts = port.useReadConceptDrafts()
  const countDocuments = port.useCountDocuments()
  const readRecords = port.useReadRecords()
  const readRelease = port.useReadRelease()

  // A run of this scheme that searched, or staging, changes what the panel
  // shows. A free rebuild doesn't: it runs on every selection change, and
  // reading again each time would cost three queries a click (D33). A run
  // already finished when the panel opens is read once, with the rest.
  const held = runs.get(scheme)?.state
  const finished = held?.status === 'done' ? held : null
  const seen = useRef(finished)
  const [refreshes, setRefreshes] = useState(0)
  const refresh = useCallback(() => setRefreshes((n) => n + 1), [])
  useEffect(() => {
    if (!finished || finished === seen.current) return
    const previous = seen.current
    seen.current = finished
    const searched = finished.spent > 0 && finished.outcome !== previous?.outcome
    const staged = finished.applied !== null && finished.applied !== previous?.applied
    if (searched || staged) setRefreshes((n) => n + 1)
  }, [finished])
  // A run that stopped but saved what it finished changed the records too (#284, #285): a
  // first run's calibration among them.
  const stopped =
    (held?.status === 'canceled' || held?.status === 'failed') && held.saved > 0 ? held : null
  const seenStop = useRef(stopped)
  useEffect(() => {
    if (!stopped || stopped === seenStop.current) return
    seenStop.current = stopped
    setRefreshes((n) => n + 1)
  }, [stopped])

  const [reads, setReads] = useState<Reads | null>(null)
  const [error, setError] = useState<unknown>(null)
  useEffect(() => {
    let cancelled = false
    Promise.all([
      // Only published concepts are evaluated (#289), whatever the panel's perspective.
      readSchemeConcepts({scheme, perspective: CONCEPTS_PERSPECTIVE}),
      countDocuments({types: documentTypes, perspective}),
      readRecords({schemes: [scheme]}).then(async (records) => {
        const schemeRecord = records.schemes.find((r) => r.scheme === scheme) ?? null
        const staged = schemeRecord?.staged
        return {schemeRecord, release: staged ? await readRelease(staged.release) : null}
      }),
      readConceptDrafts({scheme, release: releaseOf(perspective)}),
    ]).then(
      ([concepts, counts, {schemeRecord, release}, drafts]) => {
        if (cancelled) return
        setError(null)
        setReads({concepts, counts, schemeRecord, release, drafts})
      },
      (reason: unknown) => {
        if (!cancelled) setError(reason)
      },
    )
    return () => {
      cancelled = true
    }
    // `typesKey` stands for `documentTypes`, whose identity changes with the schema.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    scheme,
    perspective,
    typesKey,
    refreshes,
    clears,
    readSchemeConcepts,
    countDocuments,
    readRecords,
    readRelease,
    readConceptDrafts,
  ])

  const loading = settingsLoading || reads === null
  const status = useMemo<AutoTagStatus | null>(() => {
    if (loading || !reads) return null
    const projectRules = autoTag.enabled ? autoTag.rules : DEFAULT_SELECTION_RULES
    return autoTagStatus({
      settings,
      coverage: coverage ?? NO_COVERAGE,
      projectedFields: projectedFields ?? NO_PROJECTED_FIELDS,
      fields,
      concepts: reads.concepts,
      counts: reads.counts,
      schemeRecord: reads.schemeRecord,
      release: reads.release,
      rules: mergeRules(projectRules, reads.schemeRecord?.rules),
      drafts: reads.drafts,
    })
  }, [autoTag, coverage, projectedFields, fields, loading, reads, settings])

  return {loading, coverageLoading, status, error, refresh}
}
