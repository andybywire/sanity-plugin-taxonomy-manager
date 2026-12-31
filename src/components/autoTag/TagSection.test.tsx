import {act, fireEvent, render, screen, waitFor, within} from '@testing-library/react'
import type {RouterContextValue} from 'sanity/router'
import {RouterContext} from 'sanity/_singletons'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'

import {AUTO_TAG_DOCS} from '../../core/autoTag/docs'
import type {AutoTagConfig} from '../../core/autoTag/config'
import {withFilterOptions} from '../../core/autoTag/fieldOptions'
import {conceptFingerprint} from '../../core/autoTag/fingerprint'
import {
  emptyConceptRecord,
  emptySchemeRecord,
  fieldKey,
  withScores,
} from '../../core/autoTag/records'
import type {RunConcept, RunDocument} from '../../core/autoTag/run'
import {DEFAULT_SELECTION_RULES} from '../../core/autoTag/selection'
import {AUTO_TAG_NARROW_WIDTH} from '../../core/paneLayout'
import type {TaxonomyDataPort} from '../../core/ports'
import {TaxonomyPortProvider} from '../../seams/TaxonomyPortContext'
import {axeViolations} from '../../test/axe'
import {createFakeDataPort, type FakeDataPortConfig} from '../../test/FakeDataPort'
import {installPaneObserver, reportPaneWidth, restorePaneObserver} from '../../test/paneWidth'
import {UiProviders} from '../../test/renderWithUi'
import {SchemeRunProvider} from '../SchemeRunProvider'

/**
 * Studio's compiled schema, set per test; and for the Staging Preview (#297), the pane
 * router, its open pane, and the preview store, which titles each document "Title {id}".
 */
// One stack and one store for every render, as Studio's: a new one each time would
// re-subscribe each row on every render, and the store answers at once.
const PERSPECTIVE = vi.hoisted(() => ({perspectiveStack: [] as string[]}))
const PREVIEW_STORE = vi.hoisted(() => ({
  observeForPreview: ({_id}: {_id: string}) => ({
    subscribe: (next: (prepared: {snapshot: unknown}) => void) => {
      next({snapshot: {title: `Title ${_id}`}})
      return {unsubscribe: () => {}}
    },
  }),
}))
const mocks = vi.hoisted(() => ({
  types: {} as Record<string, unknown>,
  panes: [] as {id: string; params?: Record<string, string>}[][],
  handleEditReference: vi.fn(),
}))
vi.mock('sanity', () => ({
  useSchema: () => ({
    getTypeNames: () => Object.keys(mocks.types),
    get: (name: string) => mocks.types[name],
  }),
  usePerspective: () => PERSPECTIVE,
  useDocumentPreviewStore: () => PREVIEW_STORE,
  stringToPath: (path: string) => path.split('.'),
  useWorkspace: () => ({basePath: '/studio'}),
}))
vi.mock('sanity/structure', () => ({
  usePaneRouter: () => ({
    routerPanesState: mocks.panes,
    groupIndex: 0,
    handleEditReference: mocks.handleEditReference,
  }),
}))

import {AutoTagPanel} from './AutoTagPanel'
import {FILTER_HELP} from './StageControls'

const filter = (autoTag: boolean) =>
  withFilterOptions((props: unknown) => props, {
    schemeId: 'sch1',
    branchId: null,
    autoTag: autoTag ? {contentFields: ['body']} : null,
  })
const arrayField = (name: string, title: string, autoTag = true) => ({
  name,
  type: {name: 'array', title, jsonType: 'array', of: [{options: {filter: filter(autoTag)}}]},
})
const referenceField = (name: string, title: string) => ({
  name,
  type: {name: 'reference', title, jsonType: 'object', options: {filter: filter(true)}},
})
const documentType = (name: string, title: string, fields: unknown[]) => ({
  name,
  title,
  jsonType: 'object',
  type: {name: 'document'},
  fields,
})

/** Article with one field; Post with three, one off; Page with AutoTag off. */
const SCHEMA = {
  article: documentType('article', 'Article', [arrayField('themes', 'Themes')]),
  post: documentType('post', 'Post', [
    arrayField('themes', 'Themes'),
    arrayField('topics', 'Topics', false),
    referenceField('subject', 'Subject'),
  ]),
  page: documentType('page', 'Page', [arrayField('subjects', 'Subjects', false)]),
}

const AUTO_TAG: AutoTagConfig = {enabled: true, rules: DEFAULT_SELECTION_RULES, searchCap: 100}

/** A scheme past its first run, as the field rows show only after one (#285). */
const CALIBRATED = {
  ...emptySchemeRecord('scheme'),
  calibration: {
    floor: 5,
    mins: [0.45, 0.54],
    shares: [0.2, 0.08],
    pairs: 6,
    documents: 2,
    concepts: 3,
    thin: true,
    at: 't0',
  },
}

/** A projection that names every type, so a row says something only when something's wrong. */
const PROJECTION =
  '{ _type == "article" => { title }, _type == "post" => { title }, _type == "page" => { title } }'

const config = (over: FakeDataPortConfig = {}): FakeDataPortConfig => ({
  embeddingsSettings: {enabled: true, projection: PROJECTION, status: 'ready'},
  coverage: {article: 'projected', post: 'projected', page: 'projected', skosConcept: 'projected'},
  schemeConcepts: [],
  runDocuments: [],
  documentCounts: {article: 73, post: 22, page: 1},
  records: {schemes: [CALIBRATED]},
  ...over,
})

/**
 * @param panes - draw the panel in a Studio pane, beside another pane with a button in it, as
 *   Studio marks its panes (`data-ui="Pane"`)
 * @param router - Studio's router, where a test asks where it was sent
 */
function renderPanel(
  port: TaxonomyDataPort,
  types: Record<string, unknown> = SCHEMA,
  panes = false,
  router: {navigateUrl: (to: {path: string}) => void} | null = null,
) {
  mocks.types = types
  const panel = (
    <AutoTagPanel scheme="scheme" schemeId="sch1" perspective={undefined} debounceMs={0} />
  )
  return render(
    <UiProviders>
      <TaxonomyPortProvider port={port}>
        <SchemeRunProvider autoTag={AUTO_TAG}>
          <RouterContext.Provider value={router as RouterContextValue | null}>
            {panes ? (
              <>
                <div data-ui="Pane">{panel}</div>
                <div data-ui="Pane">
                  <button type="button">In another pane</button>
                </div>
              </>
            ) : (
              panel
            )}
          </RouterContext.Provider>
        </SchemeRunProvider>
      </TaxonomyPortProvider>
    </UiProviders>,
  )
}

const checkbox = (name: string) => screen.getByRole('checkbox', {name}) as HTMLInputElement
const tag = () => within(screen.getByTestId('tag'))
/** A row's status icon: a button named for the row and what it says (#295). */
const status = (name: string) => screen.getByRole('button', {name})
/**
 * Opens a status icon's details with a click, waits for what they say, and closes them (#308,
 * Andy). Read by presence: jsdom has no layout, so the popover hides itself (D83). Never click
 * inside a `waitFor`: each click changes the page, which has it try again, for good if it's wrong.
 */
const expectDetails = async (name: string, said: string | RegExp) => {
  fireEvent.click(await screen.findByRole('button', {name}))
  const DOCS_LINK = 'AutoTag docs'
  await waitFor(() => {
    const box = screen.getByRole('dialog', {hidden: true})
    const link = within(box).getByRole('link', {name: DOCS_LINK, hidden: true})
    expect(link).toHaveAttribute('href', AUTO_TAG_DOCS.weak)
    const text = box.textContent?.replace(new RegExp(`${DOCS_LINK}$`), '')
    if (typeof said === 'string') expect(text).toBe(said)
    else expect(text).toMatch(said)
  })
  fireEvent.click(status(name))
}

describe('Tag', () => {
  it('lists each type with its field, its max, and its document count', async () => {
    renderPanel(createFakeDataPort(config()))
    expect(await screen.findByTestId('tag')).toBeInTheDocument()
    expect(tag().getByText('Document types')).toBeInTheDocument()
    expect(tag().getByText('Article')).toBeInTheDocument()
    // Article's field, and Post's first: both Themes, with no limit of their own, under the
    // panel's max (D46's 4).
    expect(tag().getAllByText('Field: Themes · max 4 tags')).toHaveLength(2)
    expect(tag().getByText('73 documents')).toBeInTheDocument()
    expect(tag().getByText('1 document')).toBeInTheDocument()
    // A type with several fields says how many, and lists each beneath it.
    expect(tag().getByText('3 Fields')).toBeInTheDocument()
    expect(tag().getByText('Field: Subject · 1 tag')).toBeInTheDocument()
  })

  it('selects every field a type can tag, and shows mixed when only some are', async () => {
    renderPanel(createFakeDataPort(config()))
    await screen.findByTestId('tag')
    // Before any run, every field that can be tagged is selected.
    await waitFor(() => expect(checkbox('Post').checked).toBe(true))
    fireEvent.click(checkbox('Post: Subject'))
    expect(checkbox('Post').checked).toBe(false)
    expect(checkbox('Post').indeterminate).toBe(true)
    fireEvent.click(checkbox('Post'))
    expect(checkbox('Post: Subject').checked).toBe(true)
    expect(checkbox('Post: Themes').checked).toBe(true)
  })

  it("can't select a field with AutoTag off, and its status icon says why", async () => {
    renderPanel(createFakeDataPort(config()))
    await screen.findByTestId('tag')
    expect(checkbox('Page').disabled).toBe(true)
    expect(checkbox('Post: Topics').disabled).toBe(true)
    expect(screen.queryByText('AutoTag disabled')).toBeNull()
    await expectDetails('Page: can’t be tagged', /^AutoTag disabled.*AutoTag is off for this field/)
    await expectDetails('Post Topics: can’t be tagged', /^AutoTag disabled/)
    // A row with nothing to say has no icon (D78): its summary is beneath its bar.
    expect(screen.queryByRole('button', {name: /^Post Subject:/})).toBeNull()
    expect(screen.queryByRole('button', {name: /^Article:/})).toBeNull()
  })

  // #290: with a projection, a type it leaves out isn't embedded at all.
  it('says a type the projection leaves out can’t be tagged', async () => {
    renderPanel(
      createFakeDataPort(
        config({
          embeddingsSettings: {
            enabled: true,
            projection: '{ _type == "post" => { title } }',
            status: 'ready',
          },
          coverage: {
            article: 'unprojected',
            post: 'projected',
            page: 'unprojected',
            skosConcept: 'projected',
          },
        }),
      ),
    )
    // Configuration is missing, so the panel starts closed (#308, D97).
    fireEvent.click(within(await screen.findByTestId('tag')).getByRole('button', {name: 'Tag'}))
    await expectDetails(
      'Article: can’t be tagged',
      /^Not embedded.*“Article” isn’t in the embeddings projection/,
    )
  })

  it('says so when no field bound to the scheme can be tagged', async () => {
    renderPanel(createFakeDataPort(config()), {page: SCHEMA.page})
    expect(
      await screen.findByText(/No field bound to this scheme has AutoTag on/),
    ).toBeInTheDocument()
  })

  it('warns of every type embedded whole when there’s no projection', async () => {
    renderPanel(
      createFakeDataPort(
        config({embeddingsSettings: {enabled: true, projection: null, status: 'ready'}}),
      ),
    )
    await screen.findByTestId('tag')
    await expectDetails(
      'Article: warning',
      'Document embedded wholeWith no embeddings projection, “Article” is embedded whole. Expect weaker matches.',
    )
  })

  it('has nothing axe finds wrong', async () => {
    renderPanel(createFakeDataPort(config()))
    await waitFor(() => expect(checkbox('Post').checked).toBe(true))
    expect(await axeViolations(screen.getByTestId('tag'))).toEqual([])
  })
})

/** Article alone, past its first run, with every document scored: a bar to draw. */
describe('Tag: a field’s bar', () => {
  const ARTICLE = {article: SCHEMA.article}
  const concept = (id: string): RunConcept => ({
    id,
    prefLabel: id.toUpperCase(),
    definition: `${id} defined.`,
    example: `${id}, for example.`,
    top: false,
    hasNarrower: false,
    broader: [],
  })
  const doc = (id: string): RunDocument => ({
    id,
    type: 'article',
    fingerprint: `fp-${id}`,
    chunks: [`${id} text.`],
    fields: [{field: 'themes', existing: [], limit: null}],
  })
  const CONCEPTS = ['a', 'b', 'c', 'e', 'f'].map(concept)
  const DOCS = ['d1', 'd2', 'd3', 'd4'].map(doc)
  const raw = (c: number, d: number) => 5.4 + ((c * 7 + d * 3) % 11) * 0.3
  const scored = config({
    embeddingsSettings: {
      enabled: true,
      projection: '{ _type == "article" => { body } }',
      status: 'ready',
    },
    coverage: {article: 'projected', skosConcept: 'projected'},
    schemeConcepts: CONCEPTS,
    runDocuments: DOCS,
    documentCounts: {article: DOCS.length},
    records: {
      concepts: CONCEPTS.map((c, ci) =>
        withScores(emptyConceptRecord(c.id), {
          scheme: 'scheme',
          queryFingerprint: conceptFingerprint(c),
          self: 9,
          scoredAt: 't0',
          scores: DOCS.map((d, di) => ({
            doc: d.id,
            raw: raw(ci, di),
            docFingerprint: d.fingerprint,
            kept: true,
          })),
        }),
      ),
      schemes: [{...CALIBRATED, calibration: {...CALIBRATED.calibration, mins: [0.3, 0.45]}}],
    },
  })
  const bar = () => within(screen.getByTestId('bar-article-themes'))

  it('draws a chosen field’s bar, removed left of 0, with every whole-number tick to its max', async () => {
    renderPanel(createFakeDataPort(scored), ARTICLE)
    await screen.findByTestId('bar-article-themes')
    // One tag left of 0, then 0 to the field's max, D46's 4.
    expect(
      within(screen.getByTestId('ticks-article-themes'))
        .getAllByText(/^-?\d+$/)
        .map((tick) => tick.textContent),
    ).toEqual(['-1', '0', '1', '2', '3', '4'])
    // Ten tags to a full row (D79): a max of 4 ends halfway, one tag left of 0 and four past it.
    const ticks = Array.from(screen.getByTestId('ticks-article-themes').children) as HTMLElement[]
    expect(ticks.map((tick) => tick.style.left)).toEqual(['0%', '10%', '20%', '30%', '40%', '50%'])
    expect(bar().getByText(/^\d\.\d average · \d+ new · \d+ removed$/)).toBeInTheDocument()
    expect(bar().getByText(/^\d of 4 documents change · \d with no tags$/)).toBeInTheDocument()
  })

  it('gives the bar’s numbers in a table, for screen readers', async () => {
    renderPanel(createFakeDataPort(scored), ARTICLE)
    const table = await screen.findByRole('table', {name: 'Article, Themes: tags per document'})
    const heads = within(table)
      .getAllByRole('rowheader')
      .map((cell) => cell.textContent)
    expect(heads).toEqual(['Removed', 'Kept', 'New strong', 'New good', 'New next best'])
  })

  it('draws no bar for a field that isn’t chosen', async () => {
    renderPanel(createFakeDataPort(scored), ARTICLE)
    await screen.findByTestId('bar-article-themes')
    fireEvent.click(checkbox('Article'))
    expect(screen.queryByTestId('bar-article-themes')).toBeNull()
  })

  // D46, D71: in place of the "Changes since last matching run" box, while a refresh waits.
  it('warns, per type, of documents added since the last refresh', async () => {
    const lastRun = {
      at: 't',
      spent: 5,
      fields: [{_key: fieldKey('article', 'themes'), documentType: 'article', field: 'themes'}],
    }
    const records = scored.records ?? {}
    const schemes = (records.schemes ?? []).map((scheme) => ({...scheme, lastRun}))
    renderPanel(
      createFakeDataPort({
        ...scored,
        runDocuments: [...DOCS, doc('d5'), doc('d6')],
        documentCounts: {article: 6},
        records: {...records, schemes},
      }),
      ARTICLE,
    )
    await expectDetails(
      'Article: warning',
      'New since the last refresh2 new documents have no matches yet. They’re left out until the matches are refreshed.',
    )
    expect(screen.queryByText('Changes since last matching run')).toBeNull()
  })

  // #308, D97 (Andy): a note with nothing to act on is the count's own tooltip, with no icon.
  it('says what was edited on the document count, underlined with dots', async () => {
    const lastRun = {
      at: 't0',
      spent: 3,
      fields: [{_key: fieldKey('article', 'themes'), documentType: 'article', field: 'themes'}],
    }
    const records = scored.records ?? {}
    const [first, ...rest] = DOCS
    renderPanel(
      createFakeDataPort({
        ...scored,
        runDocuments: [{...first, fingerprint: 'fp-edited'}, ...rest],
        records: {...records, schemes: (records.schemes ?? []).map((s) => ({...s, lastRun}))},
      }),
      ARTICLE,
    )
    await screen.findByTestId('tag')
    await waitFor(() =>
      expect(tag().getByRole('button', {name: /^\d+ documents$/})).toHaveAccessibleDescription(
        'Edited since the last refresh: 1 document edited since the last refresh is tagged from its last matches.',
      ),
    )
    expect(screen.queryByRole('button', {name: /^Article:/})).toBeNull()
  })

  it('has nothing axe finds wrong, bars and all', async () => {
    renderPanel(createFakeDataPort(scored), ARTICLE)
    await screen.findByTestId('bar-article-themes')
    expect(await axeViolations(screen.getByTestId('tag'))).toEqual([])
  })
})

/** The Preview button's tooltip (Andy's review, D83), as `notices-and-alerts.md` has it. */
const PREVIEW_HELP =
  'Preview the tags recommended by this configuration for each document. No changes are made to document drafts until you create drafts in the next step below.'

/**
 * The Staging Preview (#297, D82): Article and Post, every document scored and dated, none
 * tagged yet, so under D46's defaults (min 1, All matches) every document gains a tag.
 */
describe('Tag: the Staging Preview', () => {
  const TYPES = {article: SCHEMA.article, post: SCHEMA.post}
  const concept = (id: string): RunConcept => ({
    id,
    prefLabel: id.toUpperCase(),
    definition: `${id} defined.`,
    example: `${id}, for example.`,
    top: false,
    hasNarrower: false,
    broader: [],
  })
  const themes = (existing: string[] = []) => ({field: 'themes', existing, limit: null})
  const dated = (
    id: string,
    type: string,
    day: number,
    fields: RunDocument['fields'] = [themes()],
  ): RunDocument => ({
    id,
    type,
    createdAt: `2026-12-0${day}T00:00:00Z`,
    updatedAt: `2026-12-0${day}T00:00:00Z`,
    fingerprint: `fp-${id}`,
    chunks: [`${id} text.`],
    fields,
  })
  const CONCEPTS = ['a', 'b', 'c', 'e', 'f'].map(concept)
  // Created Dec 1, 4, 2 and 3: newest first is d2, d4, d3, d1.
  const ARTICLES = [
    dated('d1', 'article', 1),
    dated('d2', 'article', 4),
    dated('d3', 'article', 2),
    dated('d4', 'article', 3),
  ]
  const POSTS = [
    dated('p1', 'post', 5, [themes(), {field: 'subject', existing: [], limit: 1}]),
    dated('p2', 'post', 6, [themes(), {field: 'subject', existing: [], limit: 1}]),
  ]
  const raw = (c: number, d: number) => 5.4 + ((c * 7 + d * 3) % 11) * 0.3
  /** Every document scored; those named in `low` below every concept's good threshold. */
  const scored = (docs: RunDocument[], low: readonly string[] = []) =>
    config({
      embeddingsSettings: {
        enabled: true,
        projection: '{ _type == "article" => { body }, _type == "post" => { body } }',
        status: 'ready',
      },
      coverage: {article: 'projected', post: 'projected', skosConcept: 'projected'},
      schemeConcepts: CONCEPTS,
      runDocuments: docs,
      documentCounts: {
        article: docs.filter((d) => d.type === 'article').length,
        post: docs.filter((d) => d.type === 'post').length,
      },
      records: {
        concepts: CONCEPTS.map((c, ci) =>
          withScores(emptyConceptRecord(c.id), {
            scheme: 'scheme',
            queryFingerprint: conceptFingerprint(c),
            self: 9,
            scoredAt: 't0',
            scores: docs.map((d, di) => ({
              doc: d.id,
              raw: low.includes(d.id) ? 5.05 : raw(ci, di),
              docFingerprint: d.fingerprint,
              kept: true,
            })),
          }),
        ),
        schemes: [{...CALIBRATED, calibration: {...CALIBRATED.calibration, mins: [0.3, 0.45]}}],
      },
    })
  const preview = (name: string) => screen.queryByRole('region', {name})
  const ARTICLE_PREVIEW = 'Article, Themes: staging preview'
  /** The Preview's list of documents that change, or of those left with no tags. */
  const list = (name: string) =>
    within(preview(ARTICLE_PREVIEW) as HTMLElement).getByRole('list', {name})

  beforeEach(() => {
    mocks.panes = []
    mocks.handleEditReference.mockClear()
  })

  it('opens under the field’s bar, its button becoming a close icon in place, and closes again', async () => {
    renderPanel(createFakeDataPort(scored(ARTICLES)), {article: SCHEMA.article})
    const button = await screen.findByRole('button', {name: 'Preview Article, Themes'})
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(preview(ARTICLE_PREVIEW)).toBeNull()

    // Its tooltip, which screen readers hear as its description (Andy's review, D83).
    expect(button).toHaveAccessibleDescription(PREVIEW_HELP)
    expect(button).toHaveTextContent(/^Preview$/)

    fireEvent.click(button)
    const region = preview(ARTICLE_PREVIEW) as HTMLElement
    expect(region).toBeInTheDocument()
    // Open, the button holds its icon alone, hugging it, and drops the Preview's help.
    expect(button).toHaveTextContent(/^$/)
    expect(button).not.toHaveAccessibleDescription()
    // The same button, so focus stays on it: now it closes, and says what it controls.
    expect(button).toHaveAccessibleName('Close preview of Article, Themes')
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(button).toHaveAttribute('aria-controls', region.id)
    // The summary moves below the Preview.
    const summary = within(screen.getByTestId('bar-article-themes')).getByText(/documents change/)
    expect(region.compareDocumentPosition(summary) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    fireEvent.click(button)
    expect(preview(ARTICLE_PREVIEW)).toBeNull()
    expect(button).toHaveAccessibleName('Preview Article, Themes')
  })

  it('lists the documents that change, newest created first, each opening in the pane to the right', async () => {
    renderPanel(createFakeDataPort(scored(ARTICLES)), {article: SCHEMA.article})
    fireEvent.click(await screen.findByRole('button', {name: 'Preview Article, Themes'}))
    const rows = within(list('Documents that change')).getAllByRole('button')
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringMatching(/^Title d2/),
      expect.stringMatching(/^Title d4/),
      expect.stringMatching(/^Title d3/),
      expect.stringMatching(/^Title d1/),
    ])
    expect(screen.getByText(/^4 of 4 documents change/)).toBeInTheDocument()

    fireEvent.click(rows[1])
    expect(mocks.handleEditReference).toHaveBeenCalledWith(
      expect.objectContaining({id: 'd4', type: 'article', template: {id: 'd4'}}),
    )
  })

  it('marks the row of the document open to the right as current', async () => {
    mocks.panes = [[{id: 'scheme'}], [{id: 'drafts.d3'}]]
    renderPanel(createFakeDataPort(scored(ARTICLES)), {article: SCHEMA.article})
    fireEvent.click(await screen.findByRole('button', {name: 'Preview Article, Themes'}))
    const region = within(preview(ARTICLE_PREVIEW) as HTMLElement)
    const current = region.getAllByRole('button').filter((row) => row.hasAttribute('aria-current'))
    expect(current.map((row) => row.textContent)).toEqual([expect.stringMatching(/^Title d3/)])
  })

  it('describes each row’s changes to screen readers, every part with its concepts by name', async () => {
    renderPanel(createFakeDataPort(scored(ARTICLES)), {article: SCHEMA.article})
    fireEvent.click(await screen.findByRole('button', {name: 'Preview Article, Themes'}))
    for (const row of within(preview(ARTICLE_PREVIEW) as HTMLElement).getAllByRole('button')) {
      // New tags only, since none were tagged: each part, its count, its concepts' labels.
      expect(row).toHaveAccessibleDescription(
        /^New (strong|good|next best) \d: [ABCEF](, [ABCEF])*\.( New (strong|good|next best) \d: [ABCEF](, [ABCEF])*\.)*$/,
      )
    }
  })

  it('opens one Preview at a time, and closes one whose field is unchecked', async () => {
    renderPanel(createFakeDataPort(scored([...ARTICLES, ...POSTS])), TYPES)
    fireEvent.click(await screen.findByRole('button', {name: 'Preview Article, Themes'}))
    fireEvent.click(screen.getByRole('button', {name: 'Preview Post, Subject'}))
    expect(preview(ARTICLE_PREVIEW)).toBeNull()
    expect(preview('Post, Subject: staging preview')).toBeInTheDocument()
    expect(screen.getAllByRole('region', {name: /staging preview$/})).toHaveLength(1)

    fireEvent.click(checkbox('Post: Subject'))
    expect(preview('Post, Subject: staging preview')).toBeNull()
    // Choosing the field again doesn't bring it back.
    fireEvent.click(checkbox('Post: Subject'))
    expect(await screen.findByRole('button', {name: 'Preview Post, Subject'})).toBeInTheDocument()
    expect(preview('Post, Subject: staging preview')).toBeNull()
  })

  it('is off for a field where no document changes', async () => {
    // Every article already holds four tags, the max: kept, nothing has room to change.
    const full = ARTICLES.map((d) => ({...d, fields: [themes(['a', 'b', 'c', 'e'])]}))
    renderPanel(createFakeDataPort(scored(full)), {article: SCHEMA.article})
    fireEvent.click(await screen.findByRole('radio', {name: 'Keep existing tags'}))
    await waitFor(() =>
      expect(screen.getByRole('button', {name: 'Preview Article, Themes'})).toBeDisabled(),
    )
    expect(screen.getByText(/^0 of 4 documents change/)).toBeInTheDocument()
  })

  // Andy's review (D83): to see what content gets no tags, and find out why.
  it('lists the documents left with no tags after those that change, in the same scrolling field', async () => {
    const docs = [...ARTICLES, dated('d5', 'article', 7), dated('d6', 'article', 8)]
    renderPanel(createFakeDataPort(scored(docs, ['d5', 'd6'])), {article: SCHEMA.article})
    // Best and good matches: no minimum, so the two below every good threshold get nothing.
    fireEvent.change(await screen.findByRole('combobox', {name: 'Matches to stage'}), {
      target: {value: 'strong-and-good'},
    })
    fireEvent.click(screen.getByRole('button', {name: 'Preview Article, Themes'}))
    const untagged = within(list('Documents left with no tags'))
      .getAllByRole('button')
      .map((row) => row.textContent)
    expect(untagged.slice(0, 2)).toEqual([
      expect.stringMatching(/^Title d6/),
      expect.stringMatching(/^Title d5/),
    ])
    const changed = within(list('Documents that change'))
      .queryAllByRole('button')
      .map((row) => row.textContent ?? '')
    expect(changed.some((title) => /^Title d[56]/.test(title))).toBe(false)
    // Both lists in the one field, the documents that change first.
    const region = preview(ARTICLE_PREVIEW) as HTMLElement
    expect(within(region).getAllByRole('list')).toHaveLength(2)
    const [row] = within(list('Documents left with no tags')).getAllByRole('button')
    expect(row).toHaveAccessibleDescription('No tags.')
  })

  /**
   * A focused row's concepts, drawn only while its popover is open. Read by their presence:
   * jsdom has no layout, so the popover hides itself as if its row were off screen.
   */
  const tips = () => screen.queryAllByTestId('row-concepts')

  it('shows a row’s concepts when the keyboard focuses it, never on hover or a click', async () => {
    renderPanel(createFakeDataPort(scored(ARTICLES)), {article: SCHEMA.article})
    fireEvent.click(await screen.findByRole('button', {name: 'Preview Article, Themes'}))
    const [first, second] = within(list('Documents that change')).getAllByRole('button')
    expect(tips()).toHaveLength(0)

    fireEvent.mouseEnter(first)
    expect(tips()).toHaveLength(0)

    fireEvent.focus(first)
    await waitFor(() => expect(tips()).toHaveLength(1))
    expect(tips()[0]).toHaveTextContent(/^New (strong|good|next best): [ABCEF]/)
    fireEvent.keyDown(first, {key: 'Escape'})
    expect(tips()).toHaveLength(0)

    fireEvent.blur(first)
    fireEvent.pointerDown(second)
    fireEvent.focus(second)
    expect(tips()).toHaveLength(0)
  })

  // Andy's review (D84): Escape closes it, from its own pane or with nothing focused.
  describe('Escape', () => {
    const escape = (target: Element) => fireEvent.keyDown(target, {key: 'Escape'})
    const openPreview = async (panes = false) => {
      renderPanel(createFakeDataPort(scored(ARTICLES)), {article: SCHEMA.article}, panes)
      const button = await screen.findByRole('button', {name: 'Preview Article, Themes'})
      fireEvent.click(button)
      expect(preview(ARTICLE_PREVIEW)).toBeInTheDocument()
      return button
    }

    it('closes the Preview from its button, which keeps the focus', async () => {
      const button = await openPreview(true)
      button.focus()
      escape(button)
      expect(preview(ARTICLE_PREVIEW)).toBeNull()
      expect(button).toHaveFocus()
    })

    it('closes it with nothing focused', async () => {
      await openPreview(true)
      ;(document.activeElement as HTMLElement | null)?.blur()
      escape(document.body)
      expect(preview(ARTICLE_PREVIEW)).toBeNull()
    })

    it('closes a row’s concepts first, then the Preview, returning focus to its button', async () => {
      const button = await openPreview(true)
      const [row] = within(list('Documents that change')).getAllByRole('button')
      row.focus()
      fireEvent.focus(row)
      await waitFor(() => expect(screen.queryAllByTestId('row-concepts')).toHaveLength(1))
      escape(row)
      expect(screen.queryAllByTestId('row-concepts')).toHaveLength(0)
      expect(preview(ARTICLE_PREVIEW)).toBeInTheDocument()
      escape(row)
      expect(preview(ARTICLE_PREVIEW)).toBeNull()
      expect(button).toHaveFocus()
    })

    it('leaves it open while another pane has the focus', async () => {
      await openPreview(true)
      const elsewhere = screen.getByRole('button', {name: 'In another pane'})
      elsewhere.focus()
      escape(elsewhere)
      expect(preview(ARTICLE_PREVIEW)).toBeInTheDocument()
    })

    it('does nothing with no Preview open', async () => {
      renderPanel(createFakeDataPort(scored(ARTICLES)), {article: SCHEMA.article}, true)
      const button = await screen.findByRole('button', {name: 'Preview Article, Themes'})
      button.focus()
      escape(button)
      expect(preview(ARTICLE_PREVIEW)).toBeNull()
      expect(button).toHaveAccessibleName('Preview Article, Themes')
    })
  })

  // #298, D85: what Filter and sort chooses decides only what's staged.
  describe('Filter and sort, and staging', () => {
    const DRAFTS = {releaseSupport: {features: [], releasesEnabled: true}}
    const stageButton = () => screen.getByRole('button', {name: /^(Add|Create|Stage) \d+/})
    // Thirty articles created a day apart, d00 first.
    const THIRTY = Array.from({length: 30}, (_, i) => ({
      ...dated(`d${String(i).padStart(2, '0')}`, 'article', 1),
      createdAt: `2026-11-${String(i + 1).padStart(2, '0')}T00:00:00Z`,
    }))

    it('sits beneath the rows: newest first, every document, all of them, counted on the button', async () => {
      renderPanel(createFakeDataPort(scored(ARTICLES)), {article: SCHEMA.article})
      expect(await screen.findByRole('heading', {name: 'Filter and sort'})).toBeInTheDocument()
      // Its help is its own label's, with no icon (#308, Andy).
      expect(screen.getByRole('button', {name: 'Filter and sort'})).toHaveAccessibleDescription(
        /^Stage smaller batches of documents/,
      )
      expect(screen.queryByRole('button', {name: /^About /})).toBeNull()
      expect(screen.getByRole('combobox', {name: 'Sort order'})).toHaveValue('newest')
      expect(screen.getByRole('checkbox', {name: 'Untagged documents only'})).not.toBeChecked()
      const sizes = screen.getByRole('combobox', {name: 'Batch size'})
      // Four documents change: no size below that to offer.
      expect(
        within(sizes)
          .getAllByRole('option')
          .map((o) => o.textContent),
      ).toEqual(['All 4 documents'])
      await waitFor(() => expect(stageButton()).toBeEnabled())
      expect(stageButton()).toHaveAccessibleName('Add 4 documents to a release')
    })

    it('creates drafts where staging goes to drafts, and says so', async () => {
      renderPanel(createFakeDataPort({...scored(ARTICLES), ...DRAFTS}), {article: SCHEMA.article})
      await waitFor(() => expect(stageButton()).toHaveAccessibleName('Create 4 draft documents'))
    })

    it('stages the batch chosen, in the order chosen, into a release titled for the day', async () => {
      const fake = createFakeDataPort(scored(THIRTY))
      renderPanel(fake, {article: SCHEMA.article})
      const sizes = await screen.findByRole('combobox', {name: 'Batch size'})
      await waitFor(() =>
        expect(
          within(sizes)
            .getAllByRole('option')
            .map((o) => o.textContent),
        ).toEqual(['All 30 documents', '25 documents', '10 documents']),
      )
      fireEvent.change(sizes, {target: {value: '25'}})
      fireEvent.change(screen.getByRole('combobox', {name: 'Sort order'}), {
        target: {value: 'oldest'},
      })
      await waitFor(() =>
        expect(stageButton()).toHaveAccessibleName('Add 25 documents to a release'),
      )
      fireEvent.click(stageButton())

      await waitFor(() => expect(fake.stagings).toHaveLength(1))
      const [staging] = fake.stagings
      expect(staging.changes.map((c) => c.document)).toEqual(THIRTY.slice(0, 25).map((d) => d.id))
      expect(staging.create?.title).toMatch(
        /^AutoTag: Untitled scheme, [A-Z][a-z]{2} \d{1,2}, \d{4}$/,
      )
      expect(await screen.findByText(/5 documents left for the next batch/)).toBeInTheDocument()
    })

    // #308, D97.
    it('turns Untagged documents only off when every document to stage has tags', async () => {
      const tagged = ARTICLES.map((d) => ({
        ...d,
        fields: d.fields.map((f) => ({...f, existing: ['zz']})),
      }))
      renderPanel(createFakeDataPort(scored(tagged)), {article: SCHEMA.article})
      const only = await screen.findByRole('checkbox', {name: 'Untagged documents only'})
      await waitFor(() => expect(stageButton()).toBeEnabled())
      expect(only).toBeDisabled()
      expect(only).toHaveAccessibleDescription(FILTER_HELP.noneUntagged)
    })

    it('counts only documents with no tags yet under Untagged documents only', async () => {
      const tagged = ARTICLES.map((d) => (d.id === 'd1' ? {...d, fields: [themes(['a'])]} : d))
      renderPanel(createFakeDataPort(scored(tagged)), {article: SCHEMA.article})
      await waitFor(() =>
        expect(stageButton()).toHaveAccessibleName('Add 4 documents to a release'),
      )
      fireEvent.click(screen.getByRole('checkbox', {name: 'Untagged documents only'}))
      expect(stageButton()).toHaveAccessibleName('Add 3 documents to a release')
    })

    // Andy (D94): a refresh is the user's to decide, so it never holds staging back.
    describe('while a refresh waits', () => {
      const edited = ARTICLES.map((d) => (d.id === 'd2' ? {...d, fingerprint: 'edited'} : d))
      const NEW = [dated('d5', 'article', 7), dated('d6', 'article', 8)]
      const stale = (runDocuments: RunDocument[]) => ({
        ...scored(ARTICLES),
        ...DRAFTS,
        runDocuments,
        documentCounts: {article: runDocuments.length},
      })
      const LEFT_OUT = /left out of staging/

      it('stages an edited document with the rest, from its last scores', async () => {
        const fake = createFakeDataPort(stale(edited))
        renderPanel(fake, {article: SCHEMA.article})
        await waitFor(() => expect(stageButton()).toHaveAccessibleName('Create 4 draft documents'))
        await waitFor(() => expect(stageButton()).toBeEnabled())
        expect(screen.queryByText(LEFT_OUT)).toBeNull()
        fireEvent.click(stageButton())
        await waitFor(() => expect(fake.draftStagings).toHaveLength(1))
        expect(fake.draftStagings[0].changes.map((c) => c.document)).toContain('d2')
        expect(fake.forwardSearches).toEqual([])
        // Its drafts are listed, and the refresh is still there to run.
        expect(await screen.findByText('4 of 4 eligible documents')).toBeInTheDocument()
        await waitFor(() =>
          expect(screen.getByRole('button', {name: 'Refresh matches'})).toBeEnabled(),
        )
      })

      it('leaves new documents out, and says how many', async () => {
        const fake = createFakeDataPort(stale([...ARTICLES, ...NEW]))
        renderPanel(fake, {article: SCHEMA.article})
        await waitFor(() => expect(stageButton()).toBeEnabled())
        expect(stageButton()).toHaveAccessibleName('Create 4 draft documents')
        expect(
          screen.getByText(
            '2 new documents are left out of staging: they have no matches yet. Refresh matches to include them.',
          ),
        ).toBeInTheDocument()
        fireEvent.click(stageButton())
        await waitFor(() => expect(fake.draftStagings).toHaveLength(1))
        expect(fake.draftStagings[0].changes.map((c) => c.document)).not.toContain('d5')
      })

      it('still has the refresh to run after a staging that failed', async () => {
        const fake = createFakeDataPort(stale(edited))
        const failing = () => Promise.reject(new Error('Refused.'))
        renderPanel({...fake, useStageToDrafts: () => failing}, {article: SCHEMA.article})
        await waitFor(() => expect(stageButton()).toBeEnabled())
        fireEvent.click(stageButton())
        expect(await screen.findByText(/Refused\./)).toBeInTheDocument()
        expect(screen.getByRole('button', {name: 'Refresh matches'})).toBeEnabled()
        expect(screen.getByText('Refresh recommended')).toBeInTheDocument()
        expect(stageButton()).toBeEnabled()
      })

      // D115: the plan is what was out of date, so the documents are read again for the next.
      it('plans again after skipping documents changed since', async () => {
        const fake = createFakeDataPort(stale(edited))
        const skipping: ReturnType<TaxonomyDataPort['useStageToDrafts']> = ({changes}) =>
          Promise.resolve({
            staged: [],
            failed: [],
            drafted: [],
            skipped: changes.map((c) => ({
              document: c.document,
              fields: ['themes'],
              reason: 'changed',
            })),
          })
        renderPanel({...fake, useStageToDrafts: () => skipping}, {article: SCHEMA.article})
        await waitFor(() => expect(stageButton()).toBeEnabled())
        const reads = fake.runDocumentsReads
        fireEvent.click(stageButton())
        expect(await screen.findByText(/tags or pins have changed since/)).toBeInTheDocument()
        await waitFor(() => expect(fake.runDocumentsReads).toBe(reads + 1))
      })

      it('counts new documents only of the types chosen', async () => {
        renderPanel(createFakeDataPort(stale([...ARTICLES, ...NEW])), {article: SCHEMA.article})
        await screen.findByText(LEFT_OUT)
        fireEvent.click(checkbox('Article'))
        await waitFor(() => expect(screen.queryByText(LEFT_OUT)).toBeNull())
      })

      it('stages into a release too', async () => {
        const fake = createFakeDataPort({...stale(edited), releaseSupport: undefined})
        renderPanel(fake, {article: SCHEMA.article})
        await waitFor(() => expect(stageButton()).toBeEnabled())
        fireEvent.click(stageButton())
        await waitFor(() => expect(fake.stagings).toHaveLength(1))
        expect(fake.stagings[0].changes).toHaveLength(4)
        expect(await screen.findByRole('button', {name: 'Clear staged documents'})).toBeEnabled()
      })

      it('stages with Recalibrate checked, which only a refresh acts on', async () => {
        const fake = createFakeDataPort(stale(ARTICLES))
        renderPanel(fake, {article: SCHEMA.article})
        await waitFor(() => expect(stageButton()).toBeEnabled())
        fireEvent.click(checkbox('Recalibrate scheme'))
        // Planned again, a full pass waiting: nothing is new or edited.
        await waitFor(() => expect(fake.runDocumentsReads).toBe(2))
        expect(await screen.findByRole('button', {name: 'Refresh matches'})).toBeEnabled()
        await waitFor(() => expect(stageButton()).toBeEnabled())
        expect(screen.queryByText('Refresh recommended')).toBeNull()
      })
    })

    it('can’t choose a type that publishes on edit where staging goes to drafts', async () => {
      const live = {article: {...SCHEMA.article, liveEdit: true}}
      renderPanel(createFakeDataPort({...scored(ARTICLES), ...DRAFTS}), live)
      await waitFor(() => expect(checkbox('Article').disabled).toBe(true))
      await expectDetails(
        'Article: can’t be tagged',
        'Publishes on edit“Article” publishes on edit, so its changes can’t be staged as drafts.',
      )
      // Nothing chosen, so nothing to stage.
      await waitFor(() => expect(stageButton()).toHaveAccessibleName('Create 0 draft documents'))
      expect(stageButton()).toBeDisabled()
    })

    it('can choose one where staging goes to a release', async () => {
      const live = {article: {...SCHEMA.article, liveEdit: true}}
      renderPanel(createFakeDataPort(scored(ARTICLES)), live)
      await waitFor(() => expect(checkbox('Article').checked).toBe(true))
      expect(checkbox('Article').disabled).toBe(false)
    })

    it('has nothing axe finds wrong', async () => {
      renderPanel(createFakeDataPort(scored(ARTICLES)), {article: SCHEMA.article})
      await screen.findByRole('heading', {name: 'Filter and sort'})
      expect(await axeViolations(screen.getByTestId('stage-controls'))).toEqual([])
    })
  })

  // #299, D88: AutoTag's drafts waiting to be published or discarded.
  describe('Tagged drafts', () => {
    const DRAFTS = {releaseSupport: {features: [], releasesEnabled: true}}
    const FIVE = ['d1', 'd2', 'd3', 'd4', 'd5']
    const docs = [...ARTICLES, dated('d5', 'article', 5)]
    /** Five drafts AutoTag made, untouched, of twelve eligible. */
    const waiting = () => {
      const config = scored(docs)
      const [scheme] = config.records?.schemes ?? []
      const documents = FIVE.map((document) => ({
        _key: document,
        document,
        hadDraft: false,
        rev: `t-${document}`,
        publishedRev: `p-${document}`,
        before: [{_key: 'themes', field: 'themes', value: 'null'}],
        after: [{_key: 'themes', field: 'themes', value: '["a"]'}],
      }))
      return {
        ...config,
        ...DRAFTS,
        records: {
          ...config.records,
          schemes: [{...scheme, drafted: {at: 't', documents, eligible: 12}}],
        },
        draftRevisions: Object.fromEntries(FIVE.map((d) => [d, `t-${d}`])),
        taggedVersions: FIVE.map((d) => ({_id: d, _rev: `p-${d}`, _type: 'article'})),
      }
    }
    const drafts = () => within(screen.getByTestId('tagged-drafts'))
    const rows = () =>
      within(drafts().getByRole('list', {name: 'Tagged drafts'})).getAllByRole('button')
    /**
     * Waits for the rows to be these drafts. They're listed with the status, but can't be opened
     * until the plan gives their types, and each reads its title once it's drawn.
     */
    const expectRows = (ids: string[]) =>
      waitFor(() =>
        expect(rows().map((row) => row.textContent)).toEqual(
          ids.map((id) => expect.stringMatching(new RegExp(`^Title ${id}`))),
        ),
      )

    it('lists them while they wait, with how many of the eligible, four rows and then the rest', async () => {
      renderPanel(createFakeDataPort(waiting()), {article: SCHEMA.article})
      expect(await screen.findByRole('heading', {name: 'Tagged drafts'})).toBeInTheDocument()
      expect(drafts().getByText('5 of 12 eligible documents')).toBeInTheDocument()
      await expectRows(['d1', 'd2', 'd3', 'd4'])
      fireEvent.click(drafts().getByRole('button', {name: 'Show all 5 items'}))
      expect(rows()).toHaveLength(5)
      fireEvent.click(drafts().getByRole('button', {name: 'Show fewer items'}))
      expect(rows()).toHaveLength(4)
    })

    it('opens a draft in the pane to the right', async () => {
      renderPanel(createFakeDataPort(waiting()), {article: SCHEMA.article})
      await screen.findByRole('heading', {name: 'Tagged drafts'})
      await expectRows(['d1', 'd2', 'd3', 'd4'])
      fireEvent.click(rows()[1])
      expect(mocks.handleEditReference).toHaveBeenCalledWith(
        expect.objectContaining({id: 'd2', type: 'article'}),
      )
    })

    it('turns the rows and Filter and sort off, Discard and Publish in the button’s place', async () => {
      renderPanel(createFakeDataPort(waiting()), {article: SCHEMA.article})
      await screen.findByRole('heading', {name: 'Tagged drafts'})
      expect(checkbox('Article').disabled).toBe(true)
      expect(screen.getByRole('combobox', {name: 'Sort order'})).toBeDisabled()
      expect(screen.getByRole('combobox', {name: 'Batch size'})).toBeDisabled()
      expect(screen.getByRole('checkbox', {name: 'Untagged documents only'})).toBeDisabled()
      expect(screen.queryByRole('button', {name: /^Create \d+ draft/})).toBeNull()
      expect(screen.getByRole('button', {name: 'Publish 5 documents'})).toBeEnabled()
      expect(screen.getByRole('button', {name: 'Discard draft documents'})).toBeEnabled()
    })

    // Andy (D91): the notice says what Publish leaves, so it isn't confirmed.
    it('publishes them with no confirmation, then lists none, and staging is back', async () => {
      const fake = createFakeDataPort(waiting())
      renderPanel(fake, {article: SCHEMA.article})
      fireEvent.click(await screen.findByRole('button', {name: 'Publish 5 documents'}))
      expect(screen.queryByRole('dialog')).toBeNull()

      await waitFor(() => expect(fake.draftActionsSent.map((r) => r.document)).toEqual(FIVE))
      await waitFor(() => expect(screen.queryByTestId('tagged-drafts')).toBeNull())
      expect(await screen.findByRole('button', {name: /^Create \d+ draft/})).toBeInTheDocument()
    })

    // Publishing changed the documents a plan read: the panel plans again, for free.
    // D126: one dropped read took the whole panel away, Cancel included, until it was reopened.
    it('stays up when the status can’t be read again, and tries again when asked', async () => {
      const fake = createFakeDataPort(waiting())
      const read = fake.useCountDocuments()
      let down = false
      const count: typeof read = (params) =>
        down ? Promise.reject(new Error('Network')) : read(params)
      renderPanel({...fake, useCountDocuments: () => count}, {article: SCHEMA.article})
      const publish = await screen.findByRole('button', {name: 'Publish 5 documents'})
      down = true
      fireEvent.click(publish)
      expect(
        await screen.findByText('AutoTag couldn’t read this scheme’s status'),
      ).toBeInTheDocument()
      expect(screen.getByRole('button', {name: 'Refresh matches'})).toBeInTheDocument()
      expect(screen.getByRole('heading', {name: 'Filter and sort'})).toBeInTheDocument()

      down = false
      fireEvent.click(screen.getByRole('button', {name: 'Try again'}))
      await waitFor(() =>
        expect(screen.queryByText('AutoTag couldn’t read this scheme’s status')).toBeNull(),
      )
    })

    // D132 (Andy): counted in groups, a batch of ten stayed at 0; and it's beside the button.
    it('says beside the button how far publishing has got, one document at a time', async () => {
      const fake = createFakeDataPort(waiting())
      let goOn = () => {}
      const port: TaxonomyDataPort = {
        ...fake,
        useSendDraftActions: () => async (requests, onProgress) => {
          for (const [i, request] of requests.entries()) {
            await new Promise<void>((resolve) => (goOn = resolve))
            await fake.useSendDraftActions()([request])
            onProgress?.(i + 1)
          }
          return {done: requests.map((r) => r.document), failed: []}
        },
      }
      renderPanel(port, {article: SCHEMA.article})
      const publish = await screen.findByRole('button', {name: 'Publish 5 documents'})
      fireEvent.click(publish)
      expect(publish).toBeDisabled()
      expect(screen.getByText('Publishing 0 of 5…')).toBeInTheDocument()
      for (const done of [0, 1, 2, 3, 4]) {
        expect(await screen.findByText(`Publishing ${done} of 5…`)).toBeInTheDocument()
        // The drafts left fall as it goes; the button's own count doesn't.
        expect(publish).toHaveAccessibleName('Publish 5 documents')
        expect(publish).toBeDisabled()
        expect(screen.getByRole('button', {name: 'Discard draft documents'})).toBeDisabled()
        await act(async () => goOn())
      }
      await waitFor(() => expect(screen.queryByTestId('tagged-drafts')).toBeNull())
    })

    // D130: the button pressed goes, and took the keyboard's place on the page with it.
    it('keeps the keyboard’s place once they’re published', async () => {
      renderPanel(createFakeDataPort(waiting()), {article: SCHEMA.article})
      const publish = await screen.findByRole('button', {name: 'Publish 5 documents'})
      publish.focus()
      fireEvent.click(publish)
      await waitFor(() => expect(screen.queryByRole('heading', {name: 'Tagged drafts'})).toBeNull())
      // Moved just after they go.
      await waitFor(() => expect(screen.getByRole('group', {name: 'Staging'})).toHaveFocus())
    })

    it('plans again once they’re published', async () => {
      const fake = createFakeDataPort(waiting())
      renderPanel(fake, {article: SCHEMA.article})
      const publish = await screen.findByRole('button', {name: 'Publish 5 documents'})
      const reads = fake.runDocumentsReads
      fireEvent.click(publish)
      await waitFor(() => expect(fake.runDocumentsReads).toBe(reads + 1))
    })

    it('discards them once confirmed, and does nothing on Cancel', async () => {
      const fake = createFakeDataPort(waiting())
      renderPanel(fake, {article: SCHEMA.article})
      fireEvent.click(await screen.findByRole('button', {name: 'Discard draft documents'}))
      fireEvent.click(
        within(await screen.findByRole('dialog')).getByRole('button', {name: 'Cancel'}),
      )
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      expect(fake.draftActionsSent).toEqual([])

      fireEvent.click(screen.getByRole('button', {name: 'Discard draft documents'}))
      const dialog = within(await screen.findByRole('dialog'))
      expect(dialog.getByText('Discard draft documents?')).toBeInTheDocument()
      expect(
        dialog.getByText(
          'Changes AutoTag made to documents will be discarded. Published documents and unpublished edits made outside of AutoTag are not affected.',
        ),
      ).toBeInTheDocument()
      fireEvent.click(dialog.getByRole('button', {name: 'Discard draft documents'}))
      // Beside the button, from the press (D132).
      expect(screen.getByText(/^Discarding 0 of \d…$/)).toBeInTheDocument()
      await waitFor(() =>
        expect(fake.draftActionsSent.flatMap((r) => r.actions.map((a) => a.actionType))).toEqual(
          FIVE.map(() => 'sanity.action.document.discard'),
        ),
      )
      await waitFor(() => expect(screen.queryByTestId('tagged-drafts')).toBeNull())
    })

    // D132 (Andy): three requests went by before anything showed the press had worked.
    it.each([
      ['drafts', DRAFTS, 'Create 4 draft documents', 'Writing'],
      ['a release', {}, 'Add 4 documents to a release', 'Staging'],
    ])(
      'shows the press at once, until the batch shows, staging to %s',
      async (_, to, name, verb) => {
        const fake = createFakeDataPort({...scored(ARTICLES), ...to})
        /** Holds what `read` answers with until it's let go. */
        const gate = () => {
          let open = () => {}
          const opened = new Promise<void>((resolve) => (open = resolve))
          return {opened, open: () => act(async () => open())}
        }
        const [records, status] = [gate(), gate()]
        let pressed = false
        const readRecords: ReturnType<TaxonomyDataPort['useReadRecords']> = async (params) => {
          if (pressed) await records.opened
          return fake.useReadRecords()(params)
        }
        // Only the status counts documents: this holds its next read.
        const countDocuments: ReturnType<TaxonomyDataPort['useCountDocuments']> = async (
          params,
        ) => {
          if (pressed) await status.opened
          return fake.useCountDocuments()(params)
        }
        const port: TaxonomyDataPort = {
          ...fake,
          useReadRecords: () => readRecords,
          useCountDocuments: () => countDocuments,
        }
        renderPanel(port, {article: SCHEMA.article})
        const button = await screen.findByRole('button', {name})
        await waitFor(() => expect(button).toBeEnabled())
        pressed = true
        fireEvent.click(button)
        expect(button).toBeDisabled()
        expect(screen.getByText(`${verb} 0 of 4…`)).toBeInTheDocument()

        await records.open()
        expect(await screen.findByText(`${verb} 4 of 4…`)).toBeInTheDocument()
        // Written, and not read yet: it came back on here, over a batch already staged.
        await act(() => new Promise((resolve) => setTimeout(resolve, 50)))
        expect(button).toBeDisabled()
        await status.open()
        await waitFor(() => expect(button).not.toBeInTheDocument())
        expect(fake.draftStagings.length + fake.stagings.length).toBe(1)
      },
    )

    it('lists the drafts a batch writes, with how many were eligible', async () => {
      renderPanel(createFakeDataPort({...scored(ARTICLES), ...DRAFTS}), {article: SCHEMA.article})
      await waitFor(() =>
        expect(screen.getByRole('button', {name: 'Create 4 draft documents'})).toBeEnabled(),
      )
      fireEvent.click(screen.getByRole('button', {name: 'Create 4 draft documents'}))
      expect(await screen.findByText('4 of 4 eligible documents')).toBeInTheDocument()
      await waitFor(() => expect(rows()).toHaveLength(4))
    })

    // D106: beside a title in a narrow pane, the pill left a few letters of it.
    it('sets the pill under its title in a narrow pane', async () => {
      installPaneObserver()
      try {
        const fake = createFakeDataPort(waiting())
        renderPanel(fake, {article: SCHEMA.article})
        await screen.findByRole('button', {name: 'Publish 5 documents'})
        act(() => fake.editDraft('d2', 'someone-else'))
        const pill = await screen.findByText(PILL)
        const direction = () =>
          getComputedStyle(pill.closest('[data-testid="draft-content"]')!).flexDirection
        reportPaneWidth(AUTO_TAG_NARROW_WIDTH)
        expect(direction()).toBe('row')
        reportPaneWidth(AUTO_TAG_NARROW_WIDTH - 1)
        expect(direction()).toBe('column')
      } finally {
        restorePaneObserver()
      }
    })

    // Andy (D91): an edited draft stays listed, marked, whether edited before AutoTag or since.
    const PILL = 'unpublished edits'
    const pills = () => rows().map((row) => within(row).queryByText(PILL) !== null)

    it('marks a draft edited since, as it happens, and leaves it out of Publish', async () => {
      const fake = createFakeDataPort(waiting())
      renderPanel(fake, {article: SCHEMA.article})
      expect(await screen.findByRole('button', {name: 'Publish 5 documents'})).toBeInTheDocument()
      await waitFor(() => expect(pills()).toEqual([false, false, false, false]))
      expect(screen.queryByText(/^Documents with unpublished edits/)).toBeNull()

      act(() => fake.editDraft('d2', 'someone-else'))
      expect(await screen.findByRole('button', {name: 'Publish 4 documents'})).toBeInTheDocument()
      expect(drafts().getByText('5 of 12 eligible documents')).toBeInTheDocument()
      await waitFor(() => expect(pills()).toEqual([false, true, false, false]))
      expect(screen.getByText('Pre-existing unpublished edits')).toBeInTheDocument()
      expect(
        screen.getByText(/^Documents with unpublished edits made outside of AutoTag/),
      ).toBeInTheDocument()
    })

    it('marks a draft that was there before AutoTag the same way', async () => {
      const config = waiting()
      const [scheme] = config.records.schemes
      const documents = (scheme.drafted?.documents ?? []).map((entry) =>
        entry.document === 'd1' ? {...entry, hadDraft: true} : entry,
      )
      renderPanel(
        createFakeDataPort({
          ...config,
          records: {
            ...config.records,
            schemes: [{...scheme, drafted: {at: 't', documents, eligible: 12}}],
          },
        }),
        {article: SCHEMA.article},
      )
      expect(await screen.findByRole('button', {name: 'Publish 4 documents'})).toBeInTheDocument()
      await waitFor(() => expect(pills()).toEqual([true, false, false, false]))
    })

    // Andy (D92): the drafts left are published by hand or cleared before the next batch.
    it('offers Clear once every draft left has unpublished edits, and then staging is back', async () => {
      const fake = createFakeDataPort(waiting())
      renderPanel(fake, {article: SCHEMA.article})
      await screen.findByRole('button', {name: 'Publish 5 documents'})
      act(() => FIVE.forEach((d) => fake.editDraft(d, 'someone-else')))

      const clear = await screen.findByRole('button', {name: 'Clear draft documents'})
      expect(screen.getByText('Pre-existing unpublished edits')).toBeInTheDocument()
      expect(
        screen.getByText(
          'Publish drafts with unpublished edits individually or clear them from this list to continue applying tags.',
        ),
      ).toBeInTheDocument()
      expect(screen.queryByRole('button', {name: /^(Publish|Create)/})).toBeNull()
      expect(screen.getByRole('button', {name: 'Discard draft documents'})).toBeEnabled()
      expect(checkbox('Article').disabled).toBe(true)
      expect(await axeViolations(screen.getByTestId('stage-controls'))).toEqual([])

      fireEvent.click(clear)
      await waitFor(() => expect(screen.queryByTestId('tagged-drafts')).toBeNull())
      expect(await screen.findByRole('button', {name: /^Create \d+ draft/})).toBeInTheDocument()
      expect(fake.draftActionsSent).toEqual([])
    })

    // Andy (D93): leaving the pane and coming back lost the titles of the drafts edited since.
    it('keeps an edited draft’s title when the panel opens again and a refresh waits', async () => {
      const config = waiting()
      renderPanel(
        createFakeDataPort({
          ...config,
          runDocuments: docs.map((d) => (d.id === 'd2' ? {...d, fingerprint: 'edited'} : d)),
          draftRevisions: {...config.draftRevisions, d2: 'someone-else'},
        }),
        {article: SCHEMA.article},
      )
      await screen.findByRole('button', {name: 'Publish 4 documents'})
      // The drafts are listed with the status; their types come with the plan, a moment later.
      await waitFor(() => expect(rows()[1]).toHaveTextContent(/^Title d2/))
      await waitFor(() => expect(pills()).toEqual([false, true, false, false]))
      expect(screen.queryByText(/isn't in this Studio's schema/)).toBeNull()
    })

    it('keeps the drafts Publish leaves, to clear', async () => {
      const fake = createFakeDataPort(waiting())
      renderPanel(fake, {article: SCHEMA.article})
      await screen.findByRole('button', {name: 'Publish 5 documents'})
      act(() => fake.editDraft('d2', 'someone-else'))
      fireEvent.click(await screen.findByRole('button', {name: 'Publish 4 documents'}))
      expect(await screen.findByRole('button', {name: 'Clear draft documents'})).toBeInTheDocument()
      await expectRows(['d2'])
    })

    // Andy (D92): "Discard changes" in the next pane takes the edits, not the document's place.
    it('brings a draft back when its changes are discarded in Studio, ready to publish', async () => {
      const fake = createFakeDataPort(waiting())
      renderPanel(fake, {article: SCHEMA.article})
      await screen.findByRole('button', {name: 'Publish 5 documents'})
      act(() => FIVE.forEach((d) => fake.editDraft(d, 'someone-else')))
      await screen.findByRole('button', {name: 'Clear draft documents'})

      act(() => fake.discardDraft('d2'))
      expect(await screen.findByRole('button', {name: 'Publish 1 document'})).toBeEnabled()
      expect(fake.draftStagings.map((s) => s.changes.map((c) => c.document))).toEqual([['d2']])
      await waitFor(() => expect(pills()).toEqual([true, false, true, true]))
      expect(await screen.findByText('AutoTag’s tags restored')).toBeInTheDocument()
    })

    it('has nothing axe finds wrong', async () => {
      renderPanel(createFakeDataPort(waiting()), {article: SCHEMA.article})
      await screen.findByRole('heading', {name: 'Tagged drafts'})
      expect(await axeViolations(screen.getByTestId('stage-controls'))).toEqual([])
    })
  })

  // #300, D90: where staging goes to a release, the release AutoTag staged into, while it's open.
  describe('a staged release', () => {
    const RELEASE = {
      name: 'rStaged',
      state: 'active',
      title: 'AutoTag: Human Past, Dec 20, 2026',
      releaseType: 'undecided',
    }
    const staged = () => {
      const config = scored(ARTICLES)
      const [scheme] = config.records?.schemes ?? []
      return {
        ...config,
        records: {...config.records, schemes: [{...scheme, staged: {release: 'rStaged', at: 't'}}]},
        releaseStates: {rStaged: RELEASE},
      }
    }

    it('names the release, links to it, and turns the rows and Filter and sort off', async () => {
      renderPanel(createFakeDataPort(staged()), {article: SCHEMA.article})
      expect(
        await screen.findByText('Documents are staged in “AutoTag: Human Past, Dec 20, 2026”.'),
      ).toBeInTheDocument()
      expect(screen.getByRole('link', {name: 'Open release'})).toHaveAttribute(
        'href',
        '/studio/releases/rStaged',
      )
      expect(screen.getByRole('button', {name: 'Clear staged documents'})).toBeEnabled()
      expect(screen.queryByRole('button', {name: /^Add \d+ documents? to a release$/})).toBeNull()
      expect(checkbox('Article').disabled).toBe(true)
      expect(screen.getByRole('combobox', {name: 'Sort order'})).toBeDisabled()
    })

    it('clears it once confirmed, and staging is back', async () => {
      const fake = createFakeDataPort(staged())
      renderPanel(fake, {article: SCHEMA.article})
      fireEvent.click(await screen.findByRole('button', {name: 'Clear staged documents'}))
      const dialog = within(await screen.findByRole('dialog'))
      expect(dialog.getByText('Clear staged documents?')).toBeInTheDocument()
      expect(fake.clears).toEqual([])
      fireEvent.click(dialog.getByRole('button', {name: 'Clear staged documents'}))
      await waitFor(() => expect(fake.clears).toEqual(['rStaged']))
      await waitFor(() => expect(screen.queryByTestId('release-actions')).toBeNull())
      expect(
        await screen.findByRole('button', {name: /^Add \d+ documents? to a release$/}),
      ).toBeInTheDocument()
    })

    // D134: seen live. It took seconds with nothing said, then came back on once it was gone.
    it('says it’s clearing, and stays off until the release is gone', async () => {
      const fake = createFakeDataPort(staged())
      let goOn = () => {}
      let answer = () => {}
      let cleared = false
      const clearRelease: ReturnType<TaxonomyDataPort['useClearRelease']> = async (name) => {
        await new Promise<void>((resolve) => (goOn = resolve))
        cleared = true
        return fake.useClearRelease()(name)
      }
      // Only the status counts documents: this holds its next read.
      const countDocuments: ReturnType<TaxonomyDataPort['useCountDocuments']> = async (params) => {
        if (cleared) await new Promise<void>((resolve) => (answer = resolve))
        return fake.useCountDocuments()(params)
      }
      renderPanel(
        {...fake, useClearRelease: () => clearRelease, useCountDocuments: () => countDocuments},
        {article: SCHEMA.article},
      )
      const clear = await screen.findByRole('button', {name: 'Clear staged documents'})
      fireEvent.click(clear)
      const dialog = within(await screen.findByRole('dialog'))
      fireEvent.click(dialog.getByRole('button', {name: 'Clear staged documents'}))
      expect(clear).toBeDisabled()
      expect(screen.getByText('Clearing…')).toBeInTheDocument()
      await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
      await act(async () => goOn())
      await act(() => new Promise((resolve) => setTimeout(resolve, 50)))
      expect(fake.clears).toEqual(['rStaged'])
      expect(clear).toBeDisabled()
      expect(screen.getByText('Clearing…')).toBeInTheDocument()
      await act(async () => answer())
      await waitFor(() => expect(screen.queryByTestId('release-actions')).toBeNull())
    })

    // D134: a plain link loaded the whole Studio again.
    it('opens the release within Studio, and leaves a new tab to the browser', async () => {
      const router = {navigateUrl: vi.fn()}
      renderPanel(createFakeDataPort(staged()), {article: SCHEMA.article}, false, router)
      const link = await screen.findByRole('link', {name: 'Open release'})
      expect(fireEvent.click(link)).toBe(false)
      expect(router.navigateUrl.mock.calls).toEqual([[{path: '/studio/releases/rStaged'}]])
      expect(fireEvent.click(link, {metaKey: true})).toBe(true)
      expect(router.navigateUrl).toHaveBeenCalledTimes(1)
    })

    // D134: a document is staged from its draft, so what else is in the draft goes too.
    it('says which of the batch have unpublished edits that go into the release, as they change', async () => {
      const fake = createFakeDataPort({...scored(ARTICLES), draftRevisions: {elsewhere: 'x'}})
      renderPanel(fake, {article: SCHEMA.article})
      const add = await screen.findByRole('button', {name: 'Add 4 documents to a release'})
      await waitFor(() => expect(add).toBeEnabled())
      expect(screen.queryByText(/unpublished edits/)).toBeNull()
      act(() => fake.editDraft('d2', 'someone'))
      expect(
        await screen.findByText(
          '1 of these documents has unpublished edits. Those edits will be included in the release.',
        ),
      ).toBeInTheDocument()
      act(() => fake.editDraft('d3', 'someone'))
      expect(
        await screen.findByText(
          '2 of these documents have unpublished edits. Those edits will be included in the release.',
        ),
      ).toBeInTheDocument()
      act(() => fake.discardDraft('d2'))
      expect(await screen.findByText(/^1 of these documents has/)).toBeInTheDocument()
    })

    it('says nothing of them where staging goes to drafts, which keeps them apart', async () => {
      const fake = createFakeDataPort({
        ...scored(ARTICLES),
        releaseSupport: {features: [], releasesEnabled: true},
        draftRevisions: {d2: 'someone'},
      })
      renderPanel(fake, {article: SCHEMA.article})
      const create = await screen.findByRole('button', {name: 'Create 4 draft documents'})
      await waitFor(() => expect(create).toBeEnabled())
      await act(() => new Promise((resolve) => setTimeout(resolve, 400)))
      expect(screen.queryByText(/unpublished edits/)).toBeNull()
    })

    it('shows the release a batch was staged into', async () => {
      renderPanel(createFakeDataPort(scored(ARTICLES)), {article: SCHEMA.article})
      await waitFor(() =>
        expect(screen.getByRole('button', {name: 'Add 4 documents to a release'})).toBeEnabled(),
      )
      fireEvent.click(screen.getByRole('button', {name: 'Add 4 documents to a release'}))
      expect(await screen.findByTestId('release-actions')).toBeInTheDocument()
      expect(
        screen.getByText(/^Documents are staged in “AutoTag: Untitled scheme, /),
      ).toBeInTheDocument()
    })

    it('has nothing axe finds wrong', async () => {
      renderPanel(createFakeDataPort(staged()), {article: SCHEMA.article})
      await screen.findByTestId('release-actions')
      expect(await axeViolations(screen.getByTestId('stage-controls'))).toEqual([])
    })
  })

  it('has nothing axe finds wrong, open', async () => {
    renderPanel(createFakeDataPort(scored(ARTICLES)), {article: SCHEMA.article})
    fireEvent.click(await screen.findByRole('button', {name: 'Preview Article, Themes'}))
    expect(await axeViolations(screen.getByTestId('tag'))).toEqual([])
  })

  // D106: how it looks is Andy's to check; these pin what switches, and that nothing is lost.
  describe('in a narrow pane', () => {
    beforeEach(installPaneObserver)
    afterEach(restorePaneObserver)

    const NARROW = AUTO_TAG_NARROW_WIDTH - 1
    const WIDE = AUTO_TAG_NARROW_WIDTH
    const previewButton = () => screen.getByRole('button', {name: /review (of )?Article, Themes$/})
    const rows = () => within(list('Documents that change')).getAllByRole('listitem')
    const direction = (element: HTMLElement) => getComputedStyle(element).flexDirection
    const open = async (width: number) => {
      renderPanel(createFakeDataPort(scored(ARTICLES)), {article: SCHEMA.article})
      fireEvent.click(await screen.findByRole('button', {name: 'Preview Article, Themes'}))
      reportPaneWidth(width)
    }

    it('sets the count under the title, and each document’s bar under its title', async () => {
      await open(NARROW)
      expect(direction(screen.getByTestId('type-head-article'))).toBe('column')
      expect(direction(rows()[0])).toBe('column')
      expect(await axeViolations(screen.getByTestId('tag'))).toEqual([])
    })

    it('keeps them in rows in a wide one', async () => {
      await open(WIDE)
      expect(direction(screen.getByTestId('type-head-article'))).toBe('row')
      expect(direction(rows()[0])).toBe('row')
    })

    // Andy's review: past the row's 8px padding, its 33px icon and an 8px gap.
    it('starts a document’s bar where its title does, clear of its icon', async () => {
      await open(NARROW)
      const bar = within(rows()[0]).getByTestId('preview-bar')
      expect(bar).toHaveStyle({paddingLeft: '49px'})
      reportPaneWidth(WIDE)
      expect(bar).not.toHaveStyle({paddingLeft: '49px'})
    })

    // Andy's review: the bar never uses the room the button would leave.
    it('keeps Preview beside the bar at any width', async () => {
      await open(NARROW)
      const head = screen.getByTestId('bar-head-article-themes')
      expect(head).toContainElement(previewButton())
      expect(direction(head)).toBe('row')
    })

    it('keeps the Preview open, and the focus, as the pane is dragged', async () => {
      await open(WIDE)
      const button = previewButton()
      const row = within(list('Documents that change')).getAllByRole('button')[0]
      button.focus()
      reportPaneWidth(NARROW)
      expect(preview(ARTICLE_PREVIEW)).toBeInTheDocument()
      expect(previewButton()).toBe(button)
      expect(document.activeElement).toBe(button)
      expect(within(list('Documents that change')).getAllByRole('button')[0]).toBe(row)
    })
  })
})
