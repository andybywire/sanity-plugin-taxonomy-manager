import {describe, expect, it} from 'vitest'

import quotes from '../../../docs/development/embeddings-tagging/evidence/embedded-quotes.json'

import {embeddedTextFrom, isEmbeddingStale, type EmbeddedText} from './embeddedText'

const block = (text: string, over: object = {}) => ({
  _type: 'block',
  style: 'normal',
  children: [{_type: 'span', text}],
  ...over,
})
const document = {
  title: 'Egypt’s Ribbon',
  body: [block('Rivers', {style: 'h2'}), block("The river's flood."), block('Then silt.')],
  slug: {current: 'egypt'},
}
const embedded = (over: Record<string, string> = {}): EmbeddedText[] =>
  Object.entries({
    title: 'Egypt’s Ribbon',
    // As Sanity returns it: blocks joined by a space, apostrophes escaped.
    body: 'Rivers The river&#39;s flood. Then silt.',
    ...over,
  }).map(([field, text]) => ({field, text}))

describe('isEmbeddingStale', () => {
  it('is false when the text embedded is the document’s, however it’s spaced or escaped', () => {
    expect(isEmbeddingStale(document, embedded())).toBe(false)
    const escaped = {title: '"A" & <b>', body: []}
    expect(
      isEmbeddingStale(escaped, [{field: 'title', text: '&quot;A&quot; &amp; &lt;b&gt;'}]),
    ).toBe(false)
  })

  // D120: Sanity writes `"` as `&#34;`, which read as an edit, so a document with a quotation mark
  // never had its scores saved.
  it('reads the text as Sanity returned it, quotation marks and ampersands included', () => {
    for (const {field, stored, embedded} of quotes.rows) {
      const document = {[field]: [{_type: 'block', children: [{_type: 'span', text: stored}]}]}
      expect(isEmbeddingStale(document, [{field, text: embedded}])).toBe(false)
      expect(isEmbeddingStale(document, [{field, text: `${embedded} More.`}])).toBe(true)
    }
  })

  it('reads any numbered escape, and text that holds an escape of its own', () => {
    const same = (stored: string, text: string) =>
      expect(isEmbeddingStale({title: stored}, [{field: 'title', text}])).toBe(false)
    same('5 > 3, café', '5 &#x3E; 3, caf&#233;')
    same('Write &#39; for an apostrophe', 'Write &amp;#39; for an apostrophe')
    same('Not one: &#99999999; or &made;', 'Not one: &amp;#99999999; or &amp;made;')
  })

  it('is true once any of it was edited, a paragraph added at the end included', () => {
    expect(isEmbeddingStale({...document, title: 'Egypt'}, embedded())).toBe(true)
    const longer = {...document, body: [...document.body, block('And more.')]}
    expect(isEmbeddingStale(longer, embedded())).toBe(true)
    const shorter = {...document, body: document.body.slice(0, 2)}
    expect(isEmbeddingStale(shorter, embedded())).toBe(true)
  })

  // Split text may overlap or come back in part: each piece only has to still be there.
  it('looks for each piece of a field returned in several', () => {
    const pieces = [
      {field: 'body', text: 'Rivers The river&#39;s flood.'},
      {field: 'body', text: 'flood. Then silt.'},
    ]
    expect(isEmbeddingStale(document, pieces)).toBe(false)
    const edited = {...document, body: [block('Rivers'), block('Then silt.')]}
    expect(isEmbeddingStale(edited, pieces)).toBe(true)
  })

  it('says nothing of text it can’t compare: other blocks, nested fields, a renamed one', () => {
    const custom = {...document, body: [block('Rivers'), {_type: 'code', code: 'x'}]}
    expect(isEmbeddingStale(custom, [{field: 'body', text: 'Something else'}])).toBe(false)
    expect(isEmbeddingStale(document, [{field: 'slug.current', text: 'old'}])).toBe(false)
    expect(isEmbeddingStale(document, [{field: 'summary', text: 'Renamed.'}])).toBe(false)
    expect(isEmbeddingStale(document, [])).toBe(false)
  })
})

describe('embeddedTextFrom', () => {
  it('reads each field’s text from what a search returns, from every part', () => {
    expect(
      embeddedTextFrom([
        {score: 6.2, fields: ['body'], fragments: ['Body.'], startPositions: [0]},
        {score: 6.1, fields: ['shortDescription', 'title'], fragments: ['Short.', 'Title']},
      ]),
    ).toEqual([
      {field: 'body', text: 'Body.'},
      {field: 'shortDescription', text: 'Short.'},
      {field: 'title', text: 'Title'},
    ])
  })

  it('answers nothing for anything else', () => {
    expect(embeddedTextFrom(undefined)).toEqual([])
    expect(embeddedTextFrom([{fields: 'body'}, null])).toEqual([])
  })
})
