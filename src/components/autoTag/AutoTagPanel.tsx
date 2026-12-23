import {Stack} from '@sanity/ui'

import type {TaxonomyPerspective} from '../../core/ports'
import {useAutoTagPanel} from '../../hooks/useAutoTagPanel'
import {DescriptionBlock} from '../DescriptionBlock'
import {LoadingBlock} from '../LoadingBlock'

import {AutoTagMessage} from './AutoTagMessage'
import {FirstRun} from './FirstRun'
import {GettingStarted} from './GettingStarted'
import {MatchSection} from './MatchSection'
import {TagSection} from './TagSection'
import {TuneSection} from './TuneSection'

/**
 * #### AutoTag Panel
 * The scheme panel's body (D30, D38), to Andy's Figma frames "Auto Tag — New
 * Use, Happy Path 1–5" (D46) and "AutoTag — Scheme" (D97): the Description
 * Block, then its panels, 20px apart (Andy's review, 2026-12-23).
 *
 * - **Before the scheme's first run,** Getting Started is the whole panel, and
 *   holds the run's cost, Find matches and its progress (#285).
 * - **After it,** Getting Started stays above the rest until dismissed, then
 *   Match (#286), Tune (#288) and Tag (#295). Each opens and closes, open on
 *   load by the scheme's state (#308, D97, `useOpenPanels`).
 * - **Required configuration missing** closes all three, so Getting Started
 *   shows though it was dismissed, until Configuration replaces it (#308).
 *
 * @param scheme - the scheme document's published id
 * @param schemeId - the scheme's `schemeId` field, which the fields' filters name
 * @param debounceMs - how long a selection change waits before it's prepared;
 *   tests pass a short one
 */
export function AutoTagPanel({
  scheme,
  schemeId,
  schemeTitle,
  perspective,
  debounceMs,
}: {
  scheme: string
  schemeId: string
  /** The scheme's title, for a release's (D85). */
  schemeTitle?: string
  perspective: TaxonomyPerspective
  debounceMs?: number
}) {
  const panel = useAutoTagPanel({scheme, schemeId, schemeTitle, perspective, debounceMs})

  return (
    <Stack gap={5}>
      <DescriptionBlock
        title="AutoTag"
        body="Tag concepts in this scheme to selected documents using calibrated semantic matching based on dataset embeddings."
      />
      {panel.error ? (
        <AutoTagMessage kind="caution" title="AutoTag couldn’t read this scheme’s status">
          {panel.error instanceof Error ? panel.error.message : String(panel.error)}
        </AutoTagMessage>
      ) : panel.loading ? (
        <LoadingBlock label="Reading this scheme’s fields…" />
      ) : (
        <Stack gap={4}>
          {panel.checklist && panel.firstRun ? (
            <GettingStarted checklist={panel.checklist}>
              <FirstRun panel={panel} />
            </GettingStarted>
          ) : (
            <>
              {panel.checklist &&
              (panel.configurationMissing || !panel.gettingStarted.dismissed) ? (
                <GettingStarted
                  checklist={panel.checklist}
                  onDismiss={panel.configurationMissing ? undefined : panel.gettingStarted.dismiss}
                />
              ) : null}
              <MatchSection panel={panel} />
              <TuneSection panel={panel} />
              <TagSection panel={panel} />
            </>
          )}
        </Stack>
      )}
    </Stack>
  )
}
