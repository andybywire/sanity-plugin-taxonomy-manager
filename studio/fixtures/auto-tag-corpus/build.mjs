/**
 * Builds Auto Tag's dev corpus (#195) into `corpus.ndjson`, ready for
 * `sanity datasets import corpus.ndjson --dataset autotag --replace` (see the README).
 *
 *   node build.mjs           write corpus.ndjson from the sources
 *   node build.mjs --check   exit 1 if corpus.ndjson is out of date, or a source is malformed
 *   node build.mjs --stats   also print how many articles intend each concept
 *   node build.mjs --ids     print every document id, one per line, and write nothing
 *
 * The sources are `vocabulary.json` (the scheme and its concepts), `articles/*.md`, and
 * `posts/*.md` and `pages/*.md` (#296), the last two in the articles' format. Every id is
 * fixed, so a re-import replaces documents rather than duplicating them.
 * No dependencies. Reads and writes files only: it never touches a dataset.
 */
import {readdirSync, readFileSync, writeFileSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {fileURLToPath} from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const VOCABULARY = join(HERE, 'vocabulary.json')
const OUT = join(HERE, 'corpus.ndjson')

const CONCEPT_PREFIX = 'corpus-concept-'
/**
 * The document sources, each a folder of Markdown in the articles' format: its document type,
 * and the prefix of its fixed ids. Posts and pages (#296) give the panel more than one type.
 */
const SOURCES = [
  {folder: 'articles', type: 'article', prefix: 'corpus-article-'},
  {folder: 'posts', type: 'post', prefix: 'corpus-post-'},
  {folder: 'pages', type: 'page', prefix: 'corpus-page-'},
]
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const IDENTIFIER = /^[0-9A-Za-z]{6}$/

const problems = []
const problem = (where, message) => problems.push(`${where}: ${message}`)

const reference = (id, key) => ({_key: key, _ref: id, _type: 'reference'})

// --- The vocabulary --------------------------------------------------------------------------

/** The scheme and concept documents, checked: unique ids and labels, known broaders, no cycles. */
function buildVocabulary(vocabulary) {
  const {scheme, concepts} = vocabulary
  const byId = new Map()
  const labels = new Set()
  const identifiers = new Set([scheme.schemeId])
  if (!IDENTIFIER.test(scheme.schemeId)) problem(scheme.id, 'schemeId is not 6 letters or digits')

  for (const concept of concepts) {
    const where = concept.id
    if (
      !concept.id.startsWith(CONCEPT_PREFIX) ||
      !SLUG.test(concept.id.slice(CONCEPT_PREFIX.length))
    )
      problem(where, `id must be ${CONCEPT_PREFIX}<slug>`)
    if (byId.has(concept.id)) problem(where, 'duplicate id')
    byId.set(concept.id, concept)
    if (!concept.prefLabel) problem(where, 'no prefLabel')
    if (labels.has(concept.prefLabel)) problem(where, `duplicate prefLabel "${concept.prefLabel}"`)
    labels.add(concept.prefLabel)
    if (!IDENTIFIER.test(concept.conceptId)) problem(where, 'conceptId is not 6 letters or digits')
    if (identifiers.has(concept.conceptId))
      problem(where, `duplicate identifier ${concept.conceptId}`)
    identifiers.add(concept.conceptId)
  }
  for (const concept of concepts)
    for (const broader of concept.broader)
      if (!byId.has(broader)) problem(concept.id, `unknown broader ${broader}`)

  // A broader chain that loops would hang the plugin's tree.
  const settled = new Set()
  const visit = (concept, path) => {
    if (settled.has(concept.id)) return
    if (path.includes(concept.id)) {
      problem(concept.id, `broader cycle: ${[...path, concept.id].join(' → ')}`)
      return
    }
    for (const broader of concept.broader) {
      const parent = byId.get(broader)
      if (parent) visit(parent, [...path, concept.id])
    }
    settled.add(concept.id)
  }
  concepts.forEach((concept) => visit(concept, []))

  const conceptDocuments = concepts.map((concept) => ({
    _id: concept.id,
    _type: 'skosConcept',
    prefLabel: concept.prefLabel,
    ...(concept.definition ? {definition: concept.definition} : {}),
    ...(concept.scopeNote ? {scopeNote: concept.scopeNote} : {}),
    ...(concept.example ? {example: concept.example} : {}),
    conceptId: concept.conceptId,
    baseIri: scheme.baseIri,
    // The plugin's own concept template starts both arrays empty, and its queries rely on it.
    broader: concept.broader.map((id) => reference(id, byId.get(id)?.conceptId ?? id)),
    related: [],
  }))

  // A concept with no broader concept is one of the scheme's top concepts.
  const schemeDocument = {
    _id: scheme.id,
    _type: 'skosConceptScheme',
    title: scheme.title,
    description: scheme.description,
    schemeId: scheme.schemeId,
    baseIri: scheme.baseIri,
    topConcepts: concepts
      .filter((concept) => concept.broader.length === 0)
      .map((concept) => reference(concept.id, concept.conceptId)),
    concepts: concepts
      .filter((concept) => concept.broader.length > 0)
      .map((concept) => reference(concept.id, concept.conceptId)),
  }

  return {schemeDocument, conceptDocuments, labels}
}

// --- The articles ----------------------------------------------------------------------------

const FRONT_MATTER_KEYS = ['title', 'shortDescription', 'intent']

/**
 * One article's Markdown, parsed into its front matter and its blocks. The format is narrow
 * on purpose: front matter, then paragraphs, `##` and `###` headings and `- ` bullets, one
 * per line. Anything else is reported rather than guessed at.
 */
function parseArticle(where, source) {
  const lines = source.split('\n')
  const end = lines.indexOf('---', 1)
  if (lines[0] !== '---' || end < 0) {
    problem(where, 'no front matter between --- lines')
    return null
  }

  const fields = {}
  for (const line of lines.slice(1, end)) {
    const colon = line.indexOf(':')
    if (colon < 0) problem(where, `front matter line has no key: "${line}"`)
    else fields[line.slice(0, colon).trim()] = line.slice(colon + 1).trim()
  }
  if (Object.keys(fields).join() !== FRONT_MATTER_KEYS.join())
    problem(where, `front matter keys must be ${FRONT_MATTER_KEYS.join(', ')}, in that order`)
  if (!fields.title) problem(where, 'no title')
  if (!fields.shortDescription) problem(where, 'no shortDescription')

  const blocks = []
  let previous = null
  lines.slice(end + 1).forEach((line, index) => {
    const at = `${where}:${end + 2 + index}`
    if (!line.trim()) {
      previous = null
      return
    }
    let block
    if (line.startsWith('### ')) block = {style: 'h3', text: line.slice(4)}
    else if (line.startsWith('## ')) block = {style: 'h2', text: line.slice(3)}
    else if (line.startsWith('- ')) block = {style: 'normal', list: true, text: line.slice(2)}
    else if (/^(#|>|\d+[.)]\s|\|)/.test(line))
      problem(at, 'unsupported Markdown: only ## and ### headings and - bullets are converted')
    else block = {style: 'normal', text: line}
    if (!block) return
    if (!block.list && previous && !previous.list && previous.style === 'normal')
      problem(at, 'a paragraph runs onto a second line; keep each paragraph on one line')
    if (/\*|`|\[[^\]]*\]\(|<[a-z/]/i.test(block.text))
      problem(at, 'inline markup is not converted; write plain text')
    blocks.push({...block, text: block.text.trim()})
    previous = block
  })
  if (blocks.length === 0) problem(where, 'no body')

  const intent = fields.intent
    ? fields.intent
        .split('|')
        .map((label) => label.trim())
        .filter(Boolean)
    : []
  return {fields, intent, blocks}
}

/** Portable Text for an article's blocks, with keys fixed by position. */
const portableText = (blocks) =>
  blocks.map((block, index) => ({
    _key: `b${index}`,
    _type: 'block',
    style: block.style,
    ...(block.list ? {listItem: 'bullet', level: 1} : {}),
    markDefs: [],
    children: [{_key: `b${index}s0`, _type: 'span', marks: [], text: block.text}],
  }))

/** One source folder's documents, in file name order. */
function buildSource({folder, type, prefix}, labels) {
  const files = readdirSync(join(HERE, folder))
    .filter((file) => file.endsWith('.md'))
    .sort()
  const articles = []
  for (const file of files) {
    const slug = file.slice(0, -'.md'.length)
    const where = `${folder}/${file}`
    if (!SLUG.test(slug)) problem(where, 'file name must be a lowercase, hyphenated slug')
    const parsed = parseArticle(where, readFileSync(join(HERE, folder, file), 'utf8'))
    if (!parsed) continue
    for (const label of parsed.intent)
      if (!labels.has(label)) problem(where, `intent names an unknown concept "${label}"`)
    articles.push({
      slug,
      intent: parsed.intent,
      bodyLength: parsed.blocks.map((block) => block.text).join('\n\n').length,
      // `intent` is the writer's plan, kept for comparing results. It is not imported.
      document: {
        _id: prefix + slug,
        _type: type,
        title: parsed.fields.title,
        shortDescription: parsed.fields.shortDescription,
        body: portableText(parsed.blocks),
      },
    })
  }
  return articles
}

// --- Main ------------------------------------------------------------------------------------

const flags = new Set(process.argv.slice(2))
const unknown = [...flags].filter((flag) => !['--check', '--stats', '--ids'].includes(flag))
if (unknown.length) {
  console.error(`Unknown option ${unknown.join(', ')}. Use --check, --stats or --ids.`)
  process.exit(2)
}

const vocabulary = JSON.parse(readFileSync(VOCABULARY, 'utf8'))
const {schemeDocument, conceptDocuments, labels} = buildVocabulary(vocabulary)
const [articles, posts, pages] = SOURCES.map((source) => buildSource(source, labels))

if (problems.length) {
  console.error(`The corpus sources have ${problems.length} problem(s):`)
  for (const message of problems) console.error(`  ${message}`)
  process.exit(1)
}

const documents = [
  schemeDocument,
  ...conceptDocuments,
  ...[...articles, ...posts, ...pages].map((a) => a.document),
]

if (flags.has('--ids')) {
  for (const document of documents) console.log(document._id)
  process.exit(0)
}

const ndjson = documents.map((document) => JSON.stringify(document)).join('\n') + '\n'

if (flags.has('--check')) {
  let current = ''
  try {
    current = readFileSync(OUT, 'utf8')
  } catch {
    // A missing file is simply out of date.
  }
  if (current !== ndjson) {
    console.error('corpus.ndjson is out of date with its sources. Run: node build.mjs')
    process.exit(1)
  }
} else {
  writeFileSync(OUT, ndjson)
}

const lengths = articles.map((a) => a.bodyLength).sort((x, y) => x - y)
const labelOnly = conceptDocuments.filter((concept) => !concept.definition).length
console.log(
  `${flags.has('--check') ? 'corpus.ndjson is current' : 'Wrote corpus.ndjson'}: ` +
    `1 scheme, ${conceptDocuments.length} concepts (${schemeDocument.topConcepts.length} top, ` +
    `${labelOnly} label-only), ${articles.length} articles ` +
    `(body ${lengths[0]}–${lengths.at(-1)} characters, median ${lengths[lengths.length >> 1]}), ` +
    `${posts.length} posts and ${pages.length} pages.`,
)

if (flags.has('--stats')) {
  console.log('\nArticles intending each concept: as the main concept / as a secondary one')
  for (const concept of conceptDocuments) {
    const main = articles.filter((a) => a.intent[0] === concept.prefLabel).length
    const secondary = articles.filter((a) => a.intent.slice(1).includes(concept.prefLabel)).length
    console.log(
      `  ${String(main).padStart(2)} / ${String(secondary).padEnd(2)} ${concept.prefLabel}`,
    )
  }
  const none = articles.filter((a) => a.intent.length === 0).map((a) => a.slug)
  if (none.length) console.log(`  No intended concept: ${none.join(', ')}`)
}
