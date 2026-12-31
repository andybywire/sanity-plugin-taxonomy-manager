import {describe, expect, it} from 'vitest'

import settingUp from '../../../docs/setting-up-autotag.md?raw'
import tagging from '../../../docs/tagging-with-autotag.md?raw'

import {AUTO_TAG_DOCS} from './docs'

const PAGES: Record<string, string> = {
  'setting-up-autotag': settingUp,
  'tagging-with-autotag': tagging,
}
/** Each heading as Docsify names its section. */
const sections = (text: string) =>
  [...text.matchAll(/^#{1,6} (.+)$/gm)].map(([, heading]) =>
    heading
      .toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .replace(/^(\d)/, '_$1'),
  )

describe('AUTO_TAG_DOCS', () => {
  it.each(Object.entries(AUTO_TAG_DOCS))('%s goes to a section that exists', (_, href) => {
    const [, path, section] = /#\/([^?]+)(?:\?id=(.+))?$/.exec(href) ?? []
    expect(Object.keys(PAGES)).toContain(path)
    if (section) expect(sections(PAGES[path])).toContain(section)
  })
})
