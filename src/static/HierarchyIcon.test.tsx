import {render} from '@testing-library/react'
import {createRef} from 'react'
import {describe, expect, it} from 'vitest'

import {HierarchyIcon} from './HierarchyIcon'

// The icon sits beside `@sanity/icons` glyphs in tabs, buttons and previews, so
// it keeps their contract. The one that matters most is the size: `@sanity/ui`
// sizes an icon by setting `font-size` on `[data-sanity-icon]`, which only
// reaches an SVG drawn at `1em`. The icon this replaced hard-coded 25px and
// drew 4px larger than its neighbors wherever text was size 1.
describe('HierarchyIcon', () => {
  it('sizes to the text and takes its color from where it sits, as @sanity/icons do', () => {
    const {container} = render(<HierarchyIcon />)
    const svg = container.querySelector('svg')!

    expect(svg).toHaveAttribute('data-sanity-icon', 'hierarchy')
    expect(svg).toHaveAttribute('width', '1em')
    expect(svg).toHaveAttribute('height', '1em')
    for (const path of svg.querySelectorAll('path')) {
      expect(path).toHaveAttribute('stroke', 'currentColor')
    }
  })

  it('passes props and a ref through to the svg', () => {
    const ref = createRef<SVGSVGElement>()
    const {container} = render(<HierarchyIcon ref={ref} aria-label="Hierarchy" />)
    const svg = container.querySelector('svg')

    expect(ref.current).toBe(svg)
    expect(svg).toHaveAttribute('aria-label', 'Hierarchy')
  })
})
