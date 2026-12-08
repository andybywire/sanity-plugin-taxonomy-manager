import {describe, expect, it} from 'vitest'

import {conceptUseRowText} from './conceptUse'

describe('conceptUseRowText', () => {
  it('takes the title and subtitle the type’s own preview prepares', () => {
    expect(conceptUseRowText({title: 'Prepared', subtitle: 'By line'}, 'Raw')).toEqual({
      title: 'Prepared',
      subtitle: 'By line',
    })
  })

  // Before the preview is prepared, or when the type's preview prepares no
  // title, the document's own `title` from the usage query stands in.
  it('falls back to the document’s own title', () => {
    expect(conceptUseRowText(undefined, 'Raw')).toEqual({title: 'Raw'})
    expect(conceptUseRowText(null, 'Raw')).toEqual({title: 'Raw'})
    expect(conceptUseRowText({subtitle: 'By line'}, 'Raw')).toEqual({
      title: 'Raw',
      subtitle: 'By line',
    })
  })

  it('says “Untitled” when neither has a title, as Studio does', () => {
    expect(conceptUseRowText({title: ''}, undefined)).toEqual({title: 'Untitled'})
    expect(conceptUseRowText(undefined, '')).toEqual({title: 'Untitled'})
  })

  it('leaves an empty subtitle out', () => {
    expect(conceptUseRowText({title: 'Prepared', subtitle: ''}, 'Raw')).toEqual({
      title: 'Prepared',
    })
  })
})
