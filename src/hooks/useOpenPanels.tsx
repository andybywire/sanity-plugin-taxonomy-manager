import {useCallback, useEffect, useRef, useState} from 'react'

import {afterFirstRun, panelsOnLoad, type OpenPanels, type PanelKey} from '../core/autoTag/panels'

/**
 * #### Use Open Panels
 * Which of the scheme's panels are open (#308, D97): by its state when the
 * pane loads (`panelsOnLoad`), then as the user opens and closes them. Only
 * the first run finishing opens any by itself, Tune and Tag. Nothing is kept
 * between visits.
 *
 * @param settled - whether the state is the scheme's own yet. Studio draws the
 *   view while the scheme document loads, with no fields, which reads as
 *   configuration missing (the trap in D94): until it settles, the panels
 *   follow each reading, and only the settled one is kept.
 * @param missing - required configuration is missing (`configurationMissing`)
 * @param calibrated - the scheme holds a calibration; `null` before it's read
 */
export function useOpenPanels({
  settled,
  missing,
  calibrated,
}: {
  settled: boolean
  missing: boolean
  calibrated: boolean | null
}): {open: OpenPanels; toggle: (panel: PanelKey) => void} {
  const [kept, setKept] = useState<OpenPanels | null>(null)
  const loaded = panelsOnLoad({missing, calibrated: calibrated === true})
  const latest = useRef(loaded)
  useEffect(() => {
    latest.current = loaded
  })

  useEffect(() => {
    if (settled) setKept((current) => current ?? latest.current)
  }, [settled])

  const was = useRef(calibrated)
  useEffect(() => {
    if (was.current === false && calibrated === true) {
      setKept((current) => (current ? afterFirstRun(current) : current))
    }
    was.current = calibrated
  }, [calibrated])

  const toggle = useCallback((panel: PanelKey) => {
    setKept((current) => {
      const open = current ?? latest.current
      return {...open, [panel]: !open[panel]}
    })
  }, [])

  return {open: kept ?? loaded, toggle}
}
