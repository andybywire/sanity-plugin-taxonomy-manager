#!/usr/bin/env node
/**
 * figma-icons.mjs: export every @sanity/icons icon as SVG, for the Figma foundations library.
 *
 * WHY
 * Studio's icons come from the @sanity/icons package, and the design files should draw them from
 * the same source. Copying them from an older Figma kit, or redrawing them, drifts from what Studio
 * renders. This script renders each icon from the installed package with React, as Studio does,
 * and records its SVG. The Icons page of the Sanity UI Foundations library is built from this
 * output, and re-running the script after an upgrade shows which icons changed.
 *
 * RUN
 *   node scripts/figma-icons.mjs                 # manifest to stdout, summary to stderr
 *   node scripts/figma-icons.mjs --out file.json # manifest to a file
 *
 * OUTPUT
 * One JSON document, deterministic (no timestamps), so two runs can be diffed:
 *   generatedFrom  the @sanity/icons version read
 *   icons          one entry per icon, sorted by name:
 *     name         the import name: AddCircle is @sanity/icons/AddCircle
 *     id           the icon's data-sanity-icon attribute, such as add-circle
 *     svg          the rendered SVG at its native 25 x 25 size. Every color in the package is
 *                  currentColor or none, so Figma binds strokes and fills to one color variable.
 *
 * The library draws each icon at 21 px, the theme's icon size for Text size={1}, by scaling this
 * 25 px drawing by 21/25, strokes included, the way 1em scales it in Studio.
 */
import {writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {parseArgs} from 'node:util'

import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'

const require = createRequire(import.meta.url)
const pkg = require('@sanity/icons/package.json')
const names = Object.keys(pkg.exports)
  .filter((key) => key !== '.' && key !== './package.json')
  .map((key) => key.slice(2))
  .sort()

const icons = []
for (const name of names) {
  const module = await import(`@sanity/icons/${name}`)
  const component = module.default
  if (!component) throw new Error(`@sanity/icons/${name} has no default export`)
  const markup = renderToStaticMarkup(createElement(component))
  const id = markup.match(/data-sanity-icon="([^"]+)"/)?.[1]
  if (!id) throw new Error(`@sanity/icons/${name} rendered no data-sanity-icon attribute`)
  if (!markup.includes('width="1em"') || !markup.includes('viewBox="0 0 25 25"')) {
    throw new Error(`@sanity/icons/${name} is not a 1em icon on a 25-unit grid`)
  }
  const colors = [...markup.matchAll(/(?:fill|stroke)="([^"]+)"/g)].map((m) => m[1])
  const unexpected = colors.filter((c) => c !== 'currentColor' && c !== 'none')
  if (unexpected.length) throw new Error(`@sanity/icons/${name} uses ${unexpected.join(', ')}`)
  icons.push({
    name,
    id,
    svg: markup.replace('width="1em"', 'width="25"').replace('height="1em"', 'height="25"'),
  })
}

const manifest = {generatedFrom: {'@sanity/icons': pkg.version}, icons}

const {values: args} = parseArgs({options: {out: {type: 'string'}}})
const json = `${JSON.stringify(manifest, null, 2)}\n`
if (args.out) writeFileSync(args.out, json)
else process.stdout.write(json)
console.error(
  [`@sanity/icons ${pkg.version}`, `icons: ${icons.length}`, args.out ? `wrote ${args.out}` : '']
    .filter(Boolean)
    .join('\n'),
)
