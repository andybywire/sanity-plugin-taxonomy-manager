export type Block = {
  _key: string
  _type: 'block'
  style: string
  listItem?: 'bullet'
  level?: number
  markDefs: never[]
  children: {_key: string; _type: 'span'; marks: never[]; text: string}[]
}

export type Content = {
  fields: Record<string, string>
  /** The tags the writer had in mind. Never imported: it's there to judge results by. */
  intent: string[]
  body: Block[]
  problems: string[]
}

const FRONT_MATTER = ['title', 'shortDescription', 'intent']

/**
 * #### Parse Content
 * One document's Markdown: front matter, then paragraphs, `##` and `###` headings and `- `
 * bullets, one per line. The format is narrow on purpose, and anything else is reported rather
 * than guessed at. Block keys come from position, so unchanged text always builds the same.
 */
export function parseContent(where: string, source: string): Content {
  const problems: string[] = []
  const lines = source.split('\n')
  const end = lines.indexOf('---', 1)
  if (lines[0] !== '---' || end < 0) {
    return {
      fields: {},
      intent: [],
      body: [],
      problems: [`${where}: no front matter between --- lines`],
    }
  }

  const fields: Record<string, string> = {}
  for (const line of lines.slice(1, end)) {
    const colon = line.indexOf(':')
    if (colon < 0) problems.push(`${where}: front matter line has no key: "${line}"`)
    else fields[line.slice(0, colon).trim()] = line.slice(colon + 1).trim()
  }
  for (const key of FRONT_MATTER)
    if (!(key in fields)) problems.push(`${where}: front matter has no ${key}`)
  for (const key of Object.keys(fields))
    if (!FRONT_MATTER.includes(key)) problems.push(`${where}: unknown front matter key "${key}"`)
  for (const key of ['title', 'shortDescription'])
    if (fields[key] === '') problems.push(`${where}: ${key} is empty`)

  const body: Block[] = []
  let afterParagraph = false
  lines.slice(end + 1).forEach((line, index) => {
    const at = `${where}:${end + 2 + index}`
    if (!line.trim()) {
      afterParagraph = false
      return
    }
    const [, marker = '', text] = line.match(/^(### |## |- )?(.*)$/)!
    if (!marker && /^(#|>|\d+[.)]\s|\|)/.test(line)) {
      problems.push(`${at}: unsupported Markdown; only ## and ### headings and - bullets convert`)
      return
    }
    if (!marker && afterParagraph)
      problems.push(`${at}: a paragraph runs onto a second line; keep each on one line`)
    if (/\*|`|\[[^\]]*\]\(|<[a-z/]/i.test(text))
      problems.push(`${at}: inline markup isn't converted; write plain text`)
    afterParagraph = !marker
    const key = `b${body.length}`
    body.push({
      _key: key,
      _type: 'block',
      style: marker === '## ' ? 'h2' : marker === '### ' ? 'h3' : 'normal',
      ...(marker === '- ' ? {listItem: 'bullet' as const, level: 1} : {}),
      markDefs: [],
      children: [{_key: `${key}s0`, _type: 'span', marks: [], text: text.trim()}],
    })
  })
  if (body.length === 0) problems.push(`${where}: no body`)

  const intent = (fields.intent ?? '')
    .split('|')
    .map((label) => label.trim())
    .filter(Boolean)
  return {fields, intent, body, problems}
}
