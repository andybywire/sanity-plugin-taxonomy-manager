import {describe, expect, it} from 'vitest'

import type {Calibration} from './calibration'
import {documentsInScope, fullPassCost, matchTiles, refreshAdvised, RECALIBRATE} from './match'
import type {RunChanges} from './run'
import {NO_DRAFTS} from './published'
import type {AutoTagStatus, FieldStatus} from './status'

const field = (documentType: string, documents: number | null, over: Partial<FieldStatus> = {}) =>
  ({
    documentType,
    documentTitle: documentType,
    field: 'themes',
    fieldTitle: 'Themes',
    kind: 'array',
    limit: null,
    autoTag: {contentFields: ['body']},
    branchId: null,
    readOnly: false,
    coverage: 'projected',
    documents,
    warnings: [],
    ...over,
  }) as unknown as FieldStatus

const CALIBRATION: Calibration & {at: string} = {
  floor: 4.8,
  mins: [0.38, 0.48],
  shares: [0.2, 0.08],
  pairs: 2628,
  documents: 73,
  concepts: 36,
  thin: false,
  at: '2026-12-07T15:00:00Z',
}

const status = (over: Partial<AutoTagStatus> = {}): AutoTagStatus => ({
  readiness: {canRun: true, problems: [], warnings: [], notProjected: [], types: [], concepts: []},
  fields: [field('article', 73), field('post', 12)],
  concepts: {
    total: 42,
    canTag: 36,
    grouping: 6,
    noDefinition: 0,
    noExample: 0,
    tooLong: 0,
    noText: 0,
  },
  calibration: CALIBRATION,
  lastRun: null,
  staged: null,
  rules: {} as AutoTagStatus['rules'],
  modelShift: null,
  drafts: NO_DRAFTS,
  conceptNames: new Map(),
  taggedDrafts: null,
  ...over,
})

const NO_CHANGES: RunChanges = {
  concepts: {added: [], edited: []},
  documents: {added: [], edited: []},
}
const ref = (id: string) => ({id, type: 'article'})

const tiles = (over: Partial<Parameters<typeof matchTiles>[0]> = {}) => {
  const result = matchTiles({status: status(), changes: NO_CHANGES, outcome: null, ...over})
  if (!result) throw new Error('no tiles')
  return result
}

describe('documentsInScope', () => {
  it('counts the documents of each type a field AutoTag can tag is on, once a type', () => {
    expect(documentsInScope([field('article', 73), field('article', 73), field('post', 12)])).toBe(
      85,
    )
  })

  it('leaves out a type whose fields AutoTag can’t tag, and one not counted yet', () => {
    const off = field('page', 22, {autoTag: null} as Partial<FieldStatus>)
    expect(documentsInScope([field('article', 73), off, field('note', null)])).toBe(73)
  })
})

describe('fullPassCost', () => {
  it('is a search per candidate for every 199 documents (D64)', () => {
    expect(fullPassCost(36, 85)).toBe(36)
    expect(fullPassCost(36, 1000)).toBe(216)
  })
})

describe('matchTiles', () => {
  it('has no tiles before the first run', () => {
    expect(
      matchTiles({status: status({calibration: null}), changes: null, outcome: null}),
    ).toBeNull()
  })

  it('draws the calibration, the concepts that can tag and the documents in scope, as Figma does', () => {
    const {calibration, concepts, documents} = tiles()
    expect(calibration).toMatchObject({
      label: 'Calibration',
      value: 'Dec 7, 2026',
      note: '73 documents',
      icon: 'ok',
    })
    expect(concepts).toMatchObject({
      label: 'Concepts',
      value: '36 in scheme',
      note: '0 new or edited',
      icon: 'ok',
    })
    expect(documents).toMatchObject({
      label: 'Documents',
      value: '85 in scope',
      note: '0 new or edited',
      icon: 'ok',
    })
  })

  it('says what recalibrating costs on the calibration tile (D46)', () => {
    expect(tiles().calibration.messages).toEqual([
      {
        icon: 'ok',
        title: 'Calibration',
        items: [],
        text: 'Calibrated on Dec 7, 2026 from 73 documents. Recalibrating searches every concept over every document again, 36 searches, and can change a few borderline tags though no content did.',
      },
    ])
  })

  it('advises recalibrating after a model change, and on a thin calibration once 20 are in scope (D59)', () => {
    const modelShift = {compared: 36, moved: 30, median: 0.04, at: '2026-12-18T15:00:00Z'}
    const model = tiles({status: status({modelShift})}).calibration
    expect(model.icon).toBe('warning')
    expect(model.messages).toEqual([
      {
        icon: 'warning',
        title: 'Recalibration recommended',
        text: 'Sanity’s embedding model may have changed.',
        items: [
          '30 of 36 concepts matched their own text differently on December 18, 2026.',
          'Scores from before and after don’t compare, so matches may be off.',
          'Recalibrate to measure them again: 36 searches.',
        ],
      },
    ])
    const thin = tiles({status: status({calibration: {...CALIBRATION, documents: 12, thin: true}})})
    expect(thin.calibration.messages).toEqual([
      {
        icon: 'warning',
        title: 'Recalibration recommended',
        text: null,
        items: [
          'The matching was calibrated on 12 documents, too few to be reliable.',
          'With 85 in scope now, recalibrating would set it properly: 36 searches.',
        ],
      },
    ])
  })

  it('marks new or edited concepts and documents to refresh, and counts them', () => {
    const changes: RunChanges = {
      concepts: {added: ['k1'], edited: ['k2', 'k3']},
      documents: {added: [ref('d1')], edited: []},
    }
    const {concepts, documents} = tiles({changes})
    expect(concepts).toMatchObject({note: '3 new or edited', icon: 'refresh'})
    expect(concepts.messages).toEqual([
      {
        icon: 'refresh',
        title: 'Refresh recommended',
        text: null,
        items: [
          '2 concepts were edited since the last refresh. Their last scores are still used.',
          '1 concept is new since the last refresh. It has no scores yet, so it’s left out until you refresh.',
        ],
      },
    ])
    expect(documents).toMatchObject({note: '1 new or edited', icon: 'refresh'})
    expect(documents.messages[0].items).toEqual([
      '1 document is new since the last refresh. It has no scores yet, so it’s left out until you refresh.',
    ])
  })

  it('says when a refresh may not be worth it, for edited documents', () => {
    const changes = {...NO_CHANGES, documents: {added: [], edited: ['1', '2', '3', '4'].map(ref)}}
    expect(tiles({changes}).documents.messages[0].items).toEqual([
      '4 documents were edited since the last refresh. Their last scores are still used.',
      'Small copy edits may not warrant a refresh. Larger edits may change which tags match.',
    ])
  })

  // D97, reversing D69, where a refresh came first.
  it('takes its icon from its most serious message, and lists them in that order', () => {
    const changes = {...NO_CHANGES, concepts: {added: [], edited: ['k1']}}
    const counts = {
      total: 42,
      canTag: 36,
      grouping: 6,
      noDefinition: 4,
      noExample: 0,
      tooLong: 0,
      noText: 0,
    }
    const caution = tiles({changes, status: status({concepts: counts})}).concepts
    expect(caution.icon).toBe('warning')
    expect(caution.messages.map((m) => m.title)).toEqual(['Concept issues', 'Refresh recommended'])
    const readiness = {...status().readiness, problems: ['concepts-not-projected' as const]}
    const error = tiles({changes, status: status({concepts: counts, readiness})}).concepts
    expect(error.icon).toBe('error')
    expect(error.messages.map((m) => m.icon)).toEqual(['error', 'warning', 'refresh'])
  })

  it('counts the concepts whose text is too long to be read whole', () => {
    const counts = {
      total: 42,
      canTag: 36,
      grouping: 6,
      noDefinition: 0,
      noExample: 0,
      tooLong: 2,
      noText: 0,
    }
    const {messages} = tiles({status: status({concepts: counts})}).concepts
    expect(messages.map((m) => m.items)).toEqual([
      [
        '2 of 36 concepts run past about 2,500 characters of label, definition and example, and the rest isn’t read.',
      ],
    ])
  })

  it('warns about concepts whose text or embedding costs them results', () => {
    const {concepts} = tiles({
      status: status({
        concepts: {
          total: 42,
          canTag: 36,
          grouping: 6,
          noDefinition: 3,
          noExample: 1,
          tooLong: 0,
          noText: 0,
        },
        readiness: {
          canRun: false,
          problems: ['concepts-not-projected'],
          warnings: [],
          notProjected: [],
          types: [],
          concepts: [],
        },
      }),
      outcome: {skipped: ['k9'], unscored: []},
    })
    expect(concepts.icon).toBe('error')
    const [error, issues] = concepts.messages
    expect(error.title).toBe('Concepts aren’t embedded')
    expect(issues).toMatchObject({icon: 'warning', title: 'Concept issues', text: null})
    expect(issues.items).toEqual([
      '3 of 36 concepts have no definition. Providing definitions for all concepts improves match accuracy.',
      '1 of 36 concepts has no example. Providing examples for all concepts significantly improves match accuracy.',
      '1 concept wasn’t matched. Its own document isn’t in the embeddings index yet, which happens just after a concept is created or edited. Refresh once embeddings are ready.',
    ])
  })

  // #289: only published concepts are evaluated.
  it('warns that only published concepts are evaluated, with what isn’t', () => {
    const drafts = {edited: ['k1'], unpublished: ['k8', 'k9'], inRelease: []}
    const {concepts} = tiles({status: status({drafts})})
    expect(concepts.icon).toBe('warning')
    expect(concepts.messages[0].items).toEqual([
      'Only published concepts are evaluated. 1 concept has unpublished changes: its published version is evaluated. 2 concepts aren’t published yet, so they’re left out. Publish them to include them.',
    ])
  })

  it('says how many concepts have no text to match on (D121)', () => {
    const counts = {
      total: 42,
      canTag: 35,
      grouping: 6,
      noDefinition: 0,
      noExample: 0,
      tooLong: 0,
      noText: 1,
    }
    const {concepts} = tiles({status: status({concepts: counts})})
    expect(concepts.messages[0].items).toEqual([
      '1 concept has no label, definition or example to match on, so it’s left out.',
    ])
  })

  it('says how many documents have no text, and so are left out (D118)', () => {
    const {documents} = tiles({blank: 2})
    expect(documents.icon).toBe('ok')
    expect(documents.messages).toEqual([
      {
        icon: 'ok',
        title: '2 documents have no text',
        text: 'There’s nothing to match them on, so they’re left out, and use no searches.',
        items: [],
      },
    ])
  })

  it('warns about documents a run couldn’t score (D63)', () => {
    const {documents} = tiles({outcome: {skipped: [], unscored: ['d1', 'd2']}})
    expect(documents.icon).toBe('warning')
    expect(documents.messages).toEqual([
      {
        icon: 'warning',
        items: [],
        title: '2 documents weren’t matched',
        text: 'AutoTag has no score for them yet, so they get no tags this time. They may not be embedded yet; the next refresh tries them again.',
      },
    ])
  })

  it('leaves the notes out until a plan says what changed', () => {
    const {concepts, documents} = tiles({changes: null})
    expect(concepts.note).toBeNull()
    expect(documents.note).toBeNull()
  })
})

describe('refreshAdvised', () => {
  it('advises a refresh when something changed, or anything is left to search', () => {
    expect(refreshAdvised({changes: NO_CHANGES, calibrate: false, estimate: 0})).toBe(false)
    const changes = {...NO_CHANGES, documents: {added: [ref('d1')], edited: []}}
    expect(refreshAdvised({changes, calibrate: false, estimate: 17})).toBe(true)
    // Documents a stopped run left, which no record keeps (#284).
    expect(refreshAdvised({changes: NO_CHANGES, calibrate: false, estimate: 36})).toBe(true)
  })

  it('doesn’t count a recalibration as advised: its cost is the full pass whatever changed', () => {
    expect(refreshAdvised({changes: NO_CHANGES, calibrate: true, estimate: 36})).toBe(false)
  })

  it('advises a refresh whose searches recalibrate anyway (#303)', () => {
    const plan = {changes: NO_CHANGES, calibrate: true, calibrationIncluded: true, estimate: 36}
    expect(refreshAdvised(plan)).toBe(true)
  })
})

describe('RECALIBRATE', () => {
  it('says what recalibrating does', () => {
    expect(RECALIBRATE.title).toBe('Recalibrate and refresh matches')
    expect(RECALIBRATE.text).toMatch(/A few borderline tags can change though no content did\./)
  })
})
