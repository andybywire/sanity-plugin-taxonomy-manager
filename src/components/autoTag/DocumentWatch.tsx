import {useContext, useEffect, useMemo, useState} from 'react'
import {useFormValue} from 'sanity'

import {watchedFingerprint} from '../../core/autoTag/documentAction'
import {staleMarks} from '../../core/autoTag/marks'
import type {TaxonomyPerspective} from '../../core/ports'
import {useDocumentKey, useDocumentSpecs, type FormDocument} from '../../hooks/useDocumentMatches'
import {useTaxonomyDataPort} from '../../seams/TaxonomyPortContext'
import {heldFor, useDocumentMatchHolder} from '../DocumentMatchProvider'
import {SchemeRunContext} from '../SchemeRunProvider'

/**
 * #### Document Watch
 * Notices when the text AutoTag reads in a document changes (D96), and draws
 * nothing. It sits with the field, not in the tree's dialog: the dialog covers
 * the form, so the edits that matter happen while it's closed.
 *
 * It also clears the marks a change to its field makes stale (#306, D13): a pin
 * on a tag taken out, and a block on a concept applied. Picking a term for a
 * single reference closes the dialog, so this can't be the dialog's to do.
 *
 * It re-renders on every keystroke in the document, which is why it's a
 * component of its own: the field around it doesn't.
 */
export function DocumentWatch(props: Watched) {
  const document = useFormValue([]) as FormDocument | undefined
  if (!document?._id || !document._type) return null
  return <Watch {...props} document={document} />
}

type Watched = {
  scheme: string
  schemeId: string
  perspective: TaxonomyPerspective
  field: string
  /** The concepts the field holds, by published id. */
  terms: ReadonlySet<string>
  /** The form can't be edited, so what it shows may not be the field as it stands: an old version. */
  readOnly: boolean
}

function Watch({
  scheme,
  schemeId,
  perspective,
  field,
  terms,
  readOnly,
  document,
}: Watched & {document: FormDocument}) {
  const holder = useDocumentMatchHolder()
  const note = holder?.note
  const run = useContext(SchemeRunContext)
  const settings =
    run && !run.settingsLoading ? {projection: run.settings?.projection ?? null} : null
  const known = settings !== null
  const projection = settings?.projection ?? null
  const type = document._type
  const specs = useDocumentSpecs(type, schemeId)
  const key = useDocumentKey(scheme, document._id, perspective)

  // The fields the projection names for the type; `null` when the whole document is embedded, as
  // it is for a type the projection leaves out (D19).
  const readTypeCoverage = useTaxonomyDataPort().useReadTypeCoverage()
  const [read, setRead] = useState<{
    type: string
    projection: string | null
    fields: readonly string[] | null
  } | null>(null)
  useEffect(() => {
    if (!known) return undefined
    let cancelled = false
    void readTypeCoverage({types: [type], projection}).then(({projectedFields}) => {
      if (!cancelled) setRead({type, projection, fields: projectedFields.get(type) ?? null})
    })
    return () => {
      cancelled = true
    }
  }, [known, type, projection, readTypeCoverage])
  const projected = read?.type === type && read.projection === projection ? read : null

  const fingerprint = useMemo(
    () =>
      projected
        ? watchedFingerprint(document, {
            projected: projected.fields,
            content: specs.flatMap((s) => s.contentFields),
            tags: specs.map((s) => s.field),
          })
        : null,
    [document, projected, specs],
  )
  const saved = typeof document._updatedAt === 'string' ? Date.parse(document._updatedAt) : null
  useEffect(() => {
    if (fingerprint !== null) note?.(key, fingerprint, saved)
  }, [note, key, fingerprint, saved])

  const mark = holder?.mark
  const marks = heldFor(holder, key).marks?.get(field)
  useEffect(() => {
    if (!mark || !marks || readOnly || perspective !== undefined) return
    const stale = staleMarks([...terms], marks)
    const clear = {field, set: false, label: null}
    stale.sticky.forEach((concept) => void mark(key, {...clear, concept, kind: 'sticky'}))
    stale.excluded.forEach((concept) => void mark(key, {...clear, concept, kind: 'excluded'}))
  }, [mark, marks, terms, readOnly, perspective, key, field])
  return null
}
