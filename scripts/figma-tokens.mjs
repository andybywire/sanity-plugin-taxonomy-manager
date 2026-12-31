#!/usr/bin/env node
/**
 * figma-tokens.mjs: export the @sanity/ui design foundations as a JSON manifest for Figma.
 *
 * WHY
 * The plugin's design file has to match what Sanity Studio actually renders. Sanity publishes no
 * token values on its UI docs site, and its Figma kits are no longer maintained. The values exist
 * in one place: the theme in the installed `@sanity/ui` package, the same copy the plugin ships
 * with and the one Studio renders from. This script reads them from that package, so the Figma
 * foundations library is generated from code rather than measured or copied, and re-running it
 * after a `@sanity/ui` upgrade shows what changed.
 *
 * RUN
 *   node scripts/figma-tokens.mjs                 # manifest to stdout, summary to stderr
 *   node scripts/figma-tokens.mjs --out file.json # manifest to a file
 *
 * OUTPUT
 * One JSON document, deterministic (no timestamps), so two runs can be diffed:
 *   generatedFrom  the @sanity/ui and @sanity/color versions read
 *   palette        every @sanity/color hue and tint, plus black and white
 *   colors         curated theme colors, each with a light and a dark value; `palette` names
 *                  the palette entry when the value is an exact, opaque match, so Figma can
 *                  alias it instead of repeating the hex
 *   scales         space, radius, container widths, card border and focus ring widths
 *   type           every size of the four type roles (text, heading, label, code)
 *   textStyles     curated text styles, named after the component API (Text/1/Regular is
 *                  Text size={1} weight=regular)
 *
 * WHAT THE COLORS ARE
 * @sanity/ui colors every surface the same way: a Card of a given tone, a hovered or selected
 * item, a button in a given state each set the same `--card-*` CSS variables to their own values
 * (`cardColorVariables` in @sanity/ui's dist). So each color here is one of those variables read
 * on one surface. `cssVar` is the variable components read, and `context` is the surface that
 * gives it this value. Form inputs are the exception: they set `--input-*` variables, and two of
 * their colors are written straight into styles, so those have a null `cssVar` and a `note`
 * saying where they are drawn. The full theme holds about 80,000 colors per scheme, so SURFACES
 * below is a deliberate selection, not an export of everything.
 *
 * EXTEND
 * To add colors, add a surface to SURFACES or a role to one of the role groups. To add a text
 * style, add a weight to TEXT_STYLE_WEIGHTS. Every path is checked against the theme, and the
 * script fails naming the missing path if @sanity/ui changes shape.
 *
 * NOT HERE
 * Values with no theme source, such as the plugin's measured row geometry. Those are measured
 * from the running plugin and live in the design file's own collection.
 */
import {writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {parseArgs} from 'node:util'

import {buildTheme, parseColor} from '@sanity/ui/theme'

const require = createRequire(import.meta.url)
// The palette comes from the copy of @sanity/color that @sanity/ui itself depends on. It is not a
// dependency of the plugin, and the theme's colors are built from exactly this copy.
const requireFromUi = createRequire(require.resolve('@sanity/ui'))
const sanityColor = requireFromUi('@sanity/color')
const uiVersion = requireFromUi('@sanity/ui/package.json').version
const colorVersion = requireFromUi('@sanity/color/package.json').version

const theme = buildTheme().v2
const SCHEMES = ['light', 'dark']

// --- Curation ------------------------------------------------------------------------------------
// A role is [name, path within a surface, CSS variable, note?]. The `--card-*` variables match
// `cardColorVariables`; a null variable means the color is written straight into a style.

const CARD_TONES = [
  'default',
  'transparent',
  'neutral',
  'primary',
  'suggest',
  'positive',
  'caution',
  'critical',
]

/** The tones of badges, buttons and states: the card tones without `transparent`. */
const STATE_TONES = ['default', 'neutral', 'primary', 'suggest', 'positive', 'caution', 'critical']
const STATES = ['enabled', 'hovered', 'pressed', 'selected', 'disabled']
const BUTTON_MODES = ['default', 'ghost', 'bleed']
/**
 * The theme has `selected` button colors, but nothing renders them: Button draws its selected state
 * with the pressed colors, and neither @sanity/ui 4.4.16 nor Studio 7 reads `button.*.*.selected`.
 * A selected button in Figma takes the pressed colors.
 */
const BUTTON_STATES = STATES.filter((state) => state !== 'selected')
const INPUT_MODES = ['default', 'invalid']
const INPUT_STATES = ['enabled', 'hovered', 'readOnly', 'disabled']

/** What any surface sets: grounds, text, rules and icons. */
const CORE = [
  ['bg', ['bg'], '--card-bg-color'],
  ['fg', ['fg'], '--card-fg-color'],
  ['muted-bg', ['muted', 'bg'], '--card-muted-bg-color'],
  ['muted-fg', ['muted', 'fg'], '--card-muted-fg-color'],
  ['accent-fg', ['accent', 'fg'], '--card-accent-fg-color'],
  ['link-fg', ['link', 'fg'], '--card-link-fg-color'],
  ['border', ['border'], '--card-border-color'],
  ['icon', ['icon'], '--card-icon-color'],
  ['code-bg', ['code', 'bg'], '--card-code-bg-color'],
  ['code-fg', ['code', 'fg'], '--card-code-fg-color'],
]

/** The subset that changes between the states of an interactive item. */
const STATE_CORE = CORE.filter(([name]) =>
  ['bg', 'fg', 'muted-fg', 'border', 'icon'].includes(name),
)

/** What a Button state sets that the button draws with: its ground, border, label and icon. */
const BUTTON_CORE = CORE.filter(([name]) => ['bg', 'fg', 'border', 'icon'].includes(name))

/**
 * What a form input state sets: TextInput, TextArea and Select read the first three, and Checkbox,
 * Radio and Switch draw with all five.
 */
const INPUT = [
  ['bg', ['bg'], '--card-bg-color'],
  ['fg', ['fg'], '--input-fg-color'],
  ['placeholder', ['placeholder'], '--input-placeholder-color'],
  ['border', ['border'], null, 'Drawn as an inset box shadow, inside --input-box-shadow'],
  [
    'muted-bg',
    ['muted', 'bg'],
    null,
    'The checked fill of Checkbox, Radio and Switch, and the border of an invalid one',
  ],
]

const BADGE = STATE_TONES.flatMap((tone) =>
  ['bg', 'fg', 'dot', 'icon'].map((part) => [
    `badge/${tone}/${part}`,
    ['badge', tone, part],
    `--card-badge-${tone}-${part}-color`,
  ]),
)

const KBD = ['bg', 'fg', 'border'].map((part) => [
  `kbd/${part}`,
  ['kbd', part],
  `--card-kbd-${part}-color`,
])

const SKELETON = ['from', 'to'].map((end) => [
  `skeleton/${end}`,
  ['skeleton', end],
  `--card-skeleton-color-${end}`,
])

/** Set from the Card itself, never from a state: the focus ring, the backdrop, the shadows. */
const BASE = [
  ['focus-ring', ['focusRing'], '--card-focus-ring-color'],
  ['backdrop', ['backdrop'], '--card-backdrop-color'],
  ...['outline', 'umbra', 'penumbra', 'ambient'].map((part) => [
    `shadow/${part}`,
    ['shadow', part],
    `--card-shadow-${part}-color`,
  ]),
]

/**
 * The surfaces exported. `path` is within `theme.color.<scheme>`. Every button mode and tone is here,
 * in every state a Button renders, so a Figma Button component set can be built from them. Left
 * out: avatar colors, and the selectable states of tones other than default (a MenuItem with a tone
 * reads those).
 */
const SURFACES = [
  {
    name: 'card/default',
    path: ['default'],
    context: 'Card tone=default',
    roles: [...CORE, ...BADGE, ...KBD, ...SKELETON, ...BASE],
  },
  ...CARD_TONES.filter((tone) => tone !== 'default').map((tone) => ({
    name: `card/${tone}`,
    path: [tone],
    context: `Card tone=${tone}`,
    roles: CORE,
  })),
  // `selectable` is what Card as=button or as=a, MenuItem and TreeItem use for their states, and
  // what Studio's own pane items use.
  ...STATES.map((state) => ({
    name: `selectable/${state}`,
    path: ['default', 'selectable', 'default', state],
    context: `selectable item on a default Card, state ${state}`,
    roles: state === 'selected' ? [...STATE_CORE, ...BADGE] : STATE_CORE,
  })),
  ...BUTTON_MODES.flatMap((mode) =>
    STATE_TONES.flatMap((tone) =>
      BUTTON_STATES.map((state) => ({
        name: `button/${mode}/${tone}/${state}`,
        path: ['default', 'button', mode, tone, state],
        context: `Button mode=${mode} tone=${tone}, state ${state}`,
        roles: BUTTON_CORE,
      })),
    ),
  ),
  ...INPUT_MODES.flatMap((mode) =>
    INPUT_STATES.map((state) => ({
      name: `input/${mode}/${state === 'readOnly' ? 'read-only' : state}`,
      path: ['default', 'input', mode, state],
      context: `form inputs${mode === 'invalid' ? ', invalid' : ''}, state ${state}`,
      roles: INPUT,
    })),
  ),
]

/**
 * The weights exported as text styles, by type role. Every size of each role is exported. Text
 * includes bold because the plugin renders top-concept labels as Text weight=bold.
 */
const TEXT_STYLE_WEIGHTS = {
  text: ['regular', 'medium', 'semibold', 'bold'],
  heading: ['regular'],
  label: ['regular'],
  code: ['regular'],
}

/** The component each type role belongs to, and what it adds beyond the font scale. */
const ROLE_COMPONENTS = {
  text: {component: 'Text', textCase: 'none'},
  heading: {component: 'Heading', textCase: 'none'},
  label: {component: 'Label', textCase: 'upper'}, // Label sets text-transform: uppercase
  code: {component: 'Code', textCase: 'none'},
}

// --- Build ---------------------------------------------------------------------------------------

function getPath(root, path, label) {
  let node = root
  for (const key of path) {
    node = node?.[key]
    if (node === undefined) {
      throw new Error(`${label}.${path.join('.')} is missing: has @sanity/ui changed shape?`)
    }
  }
  return node
}

const hex2 = (n) => Math.round(n).toString(16).padStart(2, '0')

function toColor(value, label) {
  const parsed = typeof value === 'string' ? parseColor(value) : undefined
  if (!parsed) throw new Error(`${label} is not a color: ${JSON.stringify(value)}`)
  return {hex: `#${hex2(parsed.r)}${hex2(parsed.g)}${hex2(parsed.b)}`, alpha: parsed.a ?? 1}
}

function buildPalette() {
  const entries = []
  for (const hue of sanityColor.COLOR_HUES) {
    for (const tint of sanityColor.COLOR_TINTS) {
      entries.push({name: `${hue}/${tint}`, hex: sanityColor[hue][tint].hex.toLowerCase()})
    }
  }
  entries.push({name: 'black', hex: sanityColor.black.hex.toLowerCase()})
  entries.push({name: 'white', hex: sanityColor.white.hex.toLowerCase()})
  return entries
}

function buildColors(palette) {
  const byHex = new Map(palette.map((entry) => [entry.hex, entry.name]))
  const colors = []
  for (const surface of SURFACES) {
    for (const [role, rolePath, cssVar, note] of surface.roles) {
      const path = [...surface.path, ...rolePath]
      const values = {}
      for (const scheme of SCHEMES) {
        const label = `color.${scheme}`
        const color = toColor(
          getPath(theme.color[scheme], path, label),
          `${label}.${path.join('.')}`,
        )
        const match = color.alpha === 1 ? byHex.get(color.hex) : undefined
        values[scheme] = match ? {...color, palette: match} : color
      }
      colors.push({
        name: `${surface.name}/${role}`,
        cssVar,
        context: surface.context,
        themePath: `color.{scheme}.${path.join('.')}`,
        ...(note ? {note} : {}),
        ...values,
      })
    }
  }
  return colors
}

function buildType() {
  const type = {}
  for (const [role, font] of Object.entries(theme.font)) {
    type[role] = {
      family: font.family,
      weights: font.weights,
      sizes: font.sizes.map((size, index) => ({size: index, ...size})),
    }
  }
  return type
}

function buildTextStyles(type) {
  const styles = []
  for (const [role, weights] of Object.entries(TEXT_STYLE_WEIGHTS)) {
    const {component, textCase} = ROLE_COMPONENTS[role]
    for (const {size, ...metrics} of type[role].sizes) {
      for (const weight of weights) {
        const fontWeight = getPath(type[role].weights, [weight], `font.${role}.weights`)
        styles.push({
          name: `${component}/${size}/${weight[0].toUpperCase()}${weight.slice(1)}`,
          api: `${component} size={${size}} weight=${weight}`,
          fontFamily: type[role].family,
          fontWeight,
          textCase,
          ...metrics,
        })
      }
    }
  }
  return styles
}

const palette = buildPalette()
const colors = buildColors(palette)
const type = buildType()
const manifest = {
  generatedFrom: {'@sanity/ui': uiVersion, '@sanity/color': colorVersion},
  palette,
  colors,
  scales: {
    space: theme.space,
    radius: theme.radius,
    container: theme.container,
    cardBorderWidth: theme.card.border.width,
    focusRing: theme.card.focusRing,
  },
  type,
  textStyles: buildTextStyles(type),
}

// --- Output --------------------------------------------------------------------------------------

const {values: args} = parseArgs({options: {out: {type: 'string'}}})
const json = `${JSON.stringify(manifest, null, 2)}\n`
if (args.out) writeFileSync(args.out, json)
else process.stdout.write(json)

const aliased = colors.filter((color) => SCHEMES.every((scheme) => color[scheme].palette)).length
const byFamily = {}
for (const color of colors) {
  const family = color.name.split('/')[0]
  byFamily[family] = (byFamily[family] ?? 0) + 1
}
const bySurface = Object.entries(byFamily)
  .map(([family, count]) => `${family} ${count}`)
  .join(', ')
console.error(
  [
    `@sanity/ui ${uiVersion}, @sanity/color ${colorVersion}`,
    `palette: ${palette.length}`,
    `colors: ${colors.length} (${aliased} match the palette in both schemes)`,
    `  ${bySurface}`,
    `text styles: ${manifest.textStyles.length}`,
    args.out ? `wrote ${args.out}` : '',
  ]
    .filter(Boolean)
    .join('\n'),
)
