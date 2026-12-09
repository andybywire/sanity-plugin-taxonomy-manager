import {describe, expect, it} from 'vitest'

import {conceptUseRowText, conceptUseUnknownTypeText} from './conceptUse'

describe('conceptUseRowText', () => {
  it('takes the title and subtitle the type’s own preview prepares', () => {
    expect(conceptUseRowText({title: 'Prepared', subtitle: 'By line'}, 'Raw', 'Article')).toEqual({
      title: 'Prepared',
      subtitle: 'By line',
    })
  })

  // Before the preview is prepared, or when the type's preview prepares no
  // title, the document's own `title` from the usage query stands in.
  it('falls back to the document’s own title', () => {
    expect(conceptUseRowText(undefined, 'Raw', 'Article').title).toBe('Raw')
    expect(conceptUseRowText(null, 'Raw', 'Article').title).toBe('Raw')
    expect(conceptUseRowText({subtitle: 'By line'}, 'Raw', 'Article')).toEqual({
      title: 'Raw',
      subtitle: 'By line',
    })
  })

  it('says “Untitled” when neither has a title, as Studio does', () => {
    expect(conceptUseRowText({title: ''}, undefined, 'Article').title).toBe('Untitled')
    expect(conceptUseRowText(undefined, '', 'Article').title).toBe('Untitled')
  })

  // The subtitle line says what kind of resource it is, unless the type's own
  // preview has something to say there.
  it('shows the type’s title where the preview prepares no subtitle', () => {
    expect(conceptUseRowText({title: 'Prepared'}, 'Raw', 'Article')).toEqual({
      title: 'Prepared',
      subtitle: 'Article',
    })
    expect(conceptUseRowText({title: 'Prepared', subtitle: ''}, 'Raw', 'Article').subtitle).toBe(
      'Article',
    )
    expect(conceptUseRowText(undefined, 'Raw', 'Article')).toEqual({
      title: 'Raw',
      subtitle: 'Article',
    })
  })
})

// A resource of a type this Studio's schema doesn't define, such as another
// Studio's in a shared dataset, has no preview to prepare (#229).
describe('conceptUseUnknownTypeText', () => {
  it('takes the document’s own title, and says its type isn’t in this Studio', () => {
    expect(conceptUseUnknownTypeText('Ryegrass', 'post')).toEqual({
      title: 'Ryegrass',
      subtitle: 'Type "post" isn\'t in this Studio\'s schema',
    })
  })

  it('says “Untitled” when the document has no title', () => {
    expect(conceptUseUnknownTypeText(undefined, 'post').title).toBe('Untitled')
  })
})
