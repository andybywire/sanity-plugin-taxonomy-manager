import {spawnSync} from 'node:child_process'
import {join} from 'node:path'

/**
 * Runs the travel site's checks, all of them or those named. All but `typed`, `seasons` and
 * `related` need the site running.
 *
 *   pnpm check:travel [typed|seasons|related|choices|pages|jsonld|photos|speed|a11y|screens …]
 */
const checks = {
  typed: 'travel/typed.ts',
  seasons: 'travel/seasons.ts',
  related: 'travel/related.ts',
  choices: 'travel/choices.ts',
  pages: 'travel/pages.ts',
  jsonld: 'travel/jsonld.ts',
  photos: 'travel/photos.ts',
  speed: 'travel/speed.ts',
  a11y: 'accessibility.ts',
  screens: 'screens.ts',
}
const names = Object.keys(checks) as (keyof typeof checks)[]
const asked = process.argv.slice(2)
const unknown = asked.filter((name) => !names.includes(name as keyof typeof checks))
if (unknown.length > 0)
  throw new Error(`No check called ${unknown.join(', ')}: ${names.join(', ')}`)

const failed: string[] = []
for (const name of names.filter((one) => asked.length === 0 || asked.includes(one))) {
  console.log(`\n== ${name}`)
  const {status} = spawnSync(process.execPath, [join(import.meta.dirname, '..', checks[name])], {
    stdio: 'inherit',
    env: {...process.env, DEMO_PACKAGE: 'travel'},
  })
  if (status !== 0) failed.push(name)
}
if (failed.length > 0) console.log(`\nFailed: ${failed.join(', ')}`)
process.exitCode = failed.length > 0 ? 1 : 0
