import type {DemoPackage} from '../registry.ts'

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
  }[]
  /** Folders of Markdown in `content/`, one document a file. */
  content: {folder: string; type: string; idPrefix: string}[]
}
