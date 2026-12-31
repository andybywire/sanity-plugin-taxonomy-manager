import {DocumentId, getPublishedId} from '@sanity/id-utils'
import {Box, Container} from '@sanity/ui'
import {usePerspective} from 'sanity'

import {AutoTagPanel} from '../components/autoTag/AutoTagPanel'
import {SchemeHeader} from '../components/SchemeHeader'
import {ReleaseContext, SchemeContext} from '../context'
import type {ConceptSchemeDocument} from '../types'

/**
 * #### AutoTag View
 * The scheme panel (D30, D38): tagging documents with the scheme's concepts by
 * dataset embeddings. A sibling `S.view.component()` beside Tree View, Stats
 * and the Editor, added only when AutoTag is on, since the run it drives is
 * held by the provider the plugin mounts only then (D25).
 *
 * It opens as Studio's Editor pane does, and as the Figma pane draws: the
 * scheme header (`SchemeHeader`), then the panel. The pane's padding is 20px
 * at the sides and 32px top and bottom, as the Editor pads its form.
 *
 * Provides the same two contexts its siblings do: the scheme document, and the
 * perspective every query under it runs in.
 */
export const AutoTagView = ({document}: {document?: ConceptSchemeDocument}) => {
  const {selectedPerspectiveName} = usePerspective()
  const displayed = document?.displayed
  const scheme = displayed?._id ? getPublishedId(DocumentId(displayed._id)) : null

  return (
    <SchemeContext.Provider value={document || ({} as ConceptSchemeDocument)}>
      <ReleaseContext.Provider value={selectedPerspectiveName}>
        <Container width={1}>
          <Box paddingX={4} paddingY={5}>
            <SchemeHeader title={displayed?.title} />
            {scheme ? (
              <AutoTagPanel
                scheme={scheme}
                schemeId={displayed?.schemeId ?? ''}
                schemeTitle={displayed?.title}
                perspective={selectedPerspectiveName}
              />
            ) : null}
          </Box>
        </Container>
      </ReleaseContext.Provider>
    </SchemeContext.Provider>
  )
}

export default AutoTagView
