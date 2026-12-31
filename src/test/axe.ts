import axe from 'axe-core'

/**
 * #### Axe Violations
 * What axe-core finds wrong with a rendered piece of the panel (#295): a
 * missing name, a role misused, a duplicate id, as `rule: target` lines, so a
 * failing test says what and where. Empty when nothing is.
 *
 * Two rules are off, since jsdom can't answer them: `color-contrast` needs
 * layout and canvas, and `region` asks a whole page for landmarks, where a test
 * renders one section. Contrast is the dataviz validator's and the eyeball's.
 */
export async function axeViolations(container: Element): Promise<string[]> {
  const results = await axe.run(container, {
    rules: {'color-contrast': {enabled: false}, region: {enabled: false}},
  })
  return results.violations.flatMap((violation) =>
    violation.nodes.map((node) => `${violation.id}: ${node.target.join(' ')}`),
  )
}
