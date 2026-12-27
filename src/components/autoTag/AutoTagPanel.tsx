import {Stack} from '@sanity/ui'

import {NarrowPaneContext} from '../../context'
import {AUTO_TAG_NARROW_WIDTH} from '../../core/paneLayout'
import type {TaxonomyPerspective} from '../../core/ports'
import {useAutoTagPanel} from '../../hooks/useAutoTagPanel'
import {useNarrowPane} from '../../hooks/useNarrowPane'
import {DescriptionBlock} from '../DescriptionBlock'
import {LoadingBlock} from '../LoadingBlock'

import {ConfigurationSection} from './ConfigurationSection'
import {MatchSection} from './MatchSection'
import {TryAgainMessage} from './RunControls'
import {TagSection} from './TagSection'
import {TuneSection} from './TuneSection'

/**
 * #### AutoTag Panel
 * The scheme panel's body (D30, D38), to Andy's Figma frames "Auto Tag — New
 * Use, Happy Path 1–5" (D46) and "AutoTag — Scheme" (D97): the Description
 * Block, 20px above its panels, which are 12px apart (Andy's review,
 * 2026-12-23).
 *
 * - **Configuration** (#308), AutoTag's setup; **Match** (#286), its first run
 *   and refreshing its matches; **Tune** (#288); and **Tag** (#295).
 * - **Each opens and closes,** open on load by the scheme's state (D97,
 *   `useOpenPanels`): Configuration alone while something required is missing.
 * - **It measures its own width once** (D104), and its sections read whether it's
 *   narrow from `NarrowPaneContext`.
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
  const {paneRef, narrow} = useNarrowPane(AUTO_TAG_NARROW_WIDTH)

  return (
    <NarrowPaneContext.Provider value={narrow}>
      <Stack gap={4} ref={paneRef}>
        <DescriptionBlock
          title="AutoTag"
          body="Tag concepts in this scheme to selected documents using calibrated semantic matching based on dataset embeddings."
        />
        {/* Above the panels, never in their place: the last status read still stands, and a run
            has to be possible to stop (D126). */}
        {panel.error ? (
          <TryAgainMessage
            title="AutoTag couldn’t read this scheme’s status"
            error={panel.error}
            onTryAgain={panel.tryAgain}
          />
        ) : null}
        {panel.loading ? (
          panel.error ? null : (
            <LoadingBlock label="Reading this scheme’s fields…" />
          )
        ) : (
          <Stack gap={3}>
            <ConfigurationSection panel={panel} schemeId={schemeId} schemeTitle={schemeTitle} />
            <MatchSection panel={panel} />
            <TuneSection panel={panel} />
            <TagSection panel={panel} />
          </Stack>
        )}
      </Stack>
    </NarrowPaneContext.Provider>
  )
}
