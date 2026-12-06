import {describe, expect, it} from 'vitest'

import {CHUNK_MAX_CHARS, chunkContent} from './chunks'

/** A Portable Text block with one span. */
const block = (text: string, style = 'normal', extra: Record<string, unknown> = {}) => ({
  _type: 'block',
  style,
  children: [{_type: 'span', text}],
  ...extra,
})
const heading = (text: string) => block(text, 'h2')

/** The words of `text`, in order. */
const words = (text: string) => text.split(/\s+/).filter(Boolean)

/** True when `needle` appears in `haystack` in order, not necessarily side by side. */
function isSubsequence(needle: readonly string[], haystack: readonly string[]): boolean {
  let i = 0
  for (const word of haystack) if (word === needle[i]) i += 1
  return i === needle.length
}

describe('chunkContent', () => {
  it('splits at 2,000 characters by default', () => {
    expect(CHUNK_MAX_CHARS).toBe(2000)
  })

  it('reads a plain-text field split at blank lines, as one chunk when it fits', () => {
    expect(chunkContent(['First paragraph.\n\n  \n\nSecond paragraph.'])).toEqual([
      'First paragraph.\n\nSecond paragraph.',
    ])
  })

  it("reads Portable Text, joining a block's spans", () => {
    const body = [{_type: 'block', style: 'normal', children: [{text: 'Hello '}, {text: 'world.'}]}]
    expect(chunkContent([body])).toEqual(['Hello world.'])
  })

  it('packs short sections together, each opening with its heading', () => {
    const body = [heading('Intro'), block('Alpha.'), heading('Method'), block('Beta.')]
    expect(chunkContent([body])).toEqual(['Intro\n\nAlpha.\n\nMethod\n\nBeta.'])
  })

  it('starts a new chunk at a section that would not fit beside the last', () => {
    const body = [
      heading('Intro'),
      block('Alpha alpha alpha.'),
      heading('Method'),
      block('Beta beta beta.'),
    ]
    expect(chunkContent([body], 30)).toEqual([
      'Intro\n\nAlpha alpha alpha.',
      'Method\n\nBeta beta beta.',
    ])
  })

  it('splits a long section at paragraph breaks, repeating its heading in each piece', () => {
    const body = [
      heading('Heading'),
      block('One two three four five.'),
      block('Six seven eight nine.'),
    ]
    expect(chunkContent([body], 40)).toEqual([
      'Heading\n\nOne two three four five.',
      'Heading\n\nSix seven eight nine.',
    ])
  })

  it('splits a paragraph too long alone at sentence ends, then at word breaks', () => {
    const paragraph =
      'Short one. Another sentence here. ' +
      'alpha bravo charlie delta echo foxtrot golf hotel india juliet kilo lima'
    const chunks = chunkContent([[block(paragraph)]], 30)
    expect(chunks.slice(0, 2)).toEqual(['Short one.', 'Another sentence here.'])
    for (const chunk of chunks) expect(chunk.length).toBeLessThanOrEqual(30)
    expect(isSubsequence(words(paragraph), words(chunks.join(' ')))).toBe(true)
  })

  it('cuts a single word longer than the limit', () => {
    const chunks = chunkContent(['x'.repeat(25)], 10)
    expect(chunks).toEqual(['x'.repeat(10), 'x'.repeat(10), 'x'.repeat(5)])
  })

  it('reads list items and blockquotes as paragraphs, and skips images, code and custom blocks', () => {
    const body = [
      {_type: 'image', asset: {_ref: 'image-1'}},
      {_type: 'code', code: 'const x = 1'},
      block('Quoted.', 'blockquote'),
      block('Item.', 'normal', {listItem: 'bullet', level: 1}),
      {_type: 'callout', text: 'Not read.'},
    ]
    expect(chunkContent([body])).toEqual(['Quoted.\n\nItem.'])
  })

  it('starts each field as its own section, in order, and ignores empty and unreadable ones', () => {
    expect(chunkContent(['Title text', null, [block('Body.')], 42, undefined, {a: 1}])).toEqual([
      'Title text\n\nBody.',
    ])
  })

  it('reads a heading too long to share a chunk as a paragraph of its own', () => {
    expect(chunkContent([[heading('A'.repeat(15)), block('Body text.')]], 12)).toEqual([
      'A'.repeat(12),
      'AAA',
      'Body text.',
    ])
  })

  it('keeps a heading with no paragraphs as text of its own', () => {
    expect(chunkContent([[heading('Only a heading')]])).toEqual(['Only a heading'])
  })

  it('gives no chunks for no text', () => {
    expect(chunkContent([])).toEqual([])
    expect(chunkContent([null, '', '  \n\n ', [], [block('   ')]])).toEqual([])
  })

  it('never exceeds the limit and never loses a word, on a long document', () => {
    const sentence = (i: number) =>
      `Sentence ${i} considers information architecture, taxonomy and content strategy.`
    const paragraph = (n: number) =>
      Array.from({length: 4 + (n % 5)}, (_, i) => sentence(n * 10 + i)).join(' ')
    const body = Array.from({length: 40}, (_, n) =>
      n % 6 === 0 ? heading(`Section ${n}`) : block(paragraph(n)),
    )
    const chunks = chunkContent([body])

    expect(chunks.length).toBeGreaterThan(1)
    for (const chunk of chunks) expect(chunk.length).toBeLessThanOrEqual(CHUNK_MAX_CHARS)
    const original = body.flatMap((b) => words(b.children[0].text))
    expect(isSubsequence(original, words(chunks.join(' ')))).toBe(true)
  })
})
