import type {DemoPackage} from '../registry.ts'
import type {MatchVocabulary} from './taxonomy.ts'
import type {FieldKind} from './values.ts'

/**
 * #### Demo Manifest
 * What a package's files are, and which of its oddities are on purpose. Each package has one, in
 * its `manifest.ts`; the registry holds what the Studio needs as well.
 */
export type DemoManifest = {
  package: DemoPackage
  /** One CSV file per scheme, in `taxonomies/`. */
  taxonomies: {
    file: string
    schemeId: string
    description: string
    /** What its concepts' ids start with. */
    idPrefix: string
    /** Edge cases: concepts meant to have only a label, by `prefLabel`. */
    labelOnly?: readonly string[]
    /** The outside vocabulary its `exactMatch` links go to, for a file that has any. */
    matches?: MatchVocabulary
  }[]
  /** Folders of Markdown in `content/`, one document a file. */
  content: {
    folder: string
    type: string
    idPrefix: string
    /**
     * The front matter keys that name intended tags, each with the scheme its labels come from. It
     * has the name of the field it plans for, or `intent` for a type's fields together.
     */
    intent: Record<string, string>
    /** Other front matter keys, and what each one's value is. */
    fields?: Record<string, FieldKind>
    /** Documents may have no short description or body. */
    thin?: boolean
    /** Documents may repeat each other's wording, as safety advice should. */
    repeats?: boolean
    /** Fields every document has, with the same value. */
    constants?: Record<string, unknown>
    /** The documents one file becomes, where that isn't one with the same fields. */
    expand?: (document: ImportDocument) => ImportDocument[]
  }[]
  /**
   * Records from outside, one JSON object a line in `data/`: `slug`, `title`, `shortDescription`,
   * `paragraphs`, and `intent` for those judged by hand. `fields` are imported as they are.
   */
  records?: {
    file: string
    type: string
    idPrefix: string
    intentScheme: string
    /**
     * More tags for the records, in a file of their own in `data/` ({@link ThemedRecords}). AutoTag
     * isn't judged by them, so its results stay about the records with an `intent`.
     */
    themed?: string
  }
  /** Types whose ids aren't ours to choose, such as Shopify's. */
  foreignIds?: readonly string[]
  /** `report` counts the concepts no document intends. `every`, the default, fails on one. */
  coverage?: 'every' | 'report'
  /**
   * `report` counts the runs of words shared with the taxonomy or between documents. `never`, the
   * default, fails on one. For a field with standard phrases, such as health.
   */
  sharedWording?: 'never' | 'report'
}

export type ImportDocument = {_id: string; _type: string; [field: string]: any}

/** Tags given to records after AutoTag was judged, by slug, and what each was seen in. */
export type ThemedRecords = Record<
  string,
  {themes: string[]; from: 'picture' | 'record' | 'both'; note?: string; batch: number}
>
