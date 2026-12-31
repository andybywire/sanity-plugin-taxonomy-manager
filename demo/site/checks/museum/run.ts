import {spawnSync} from 'node:child_process'
import {join} from 'node:path'

/**
 * Runs the museum site's checks, all of them or those named. All but `typed` and `elsewhere` need
 * the site running.
 *
 *   pnpm check:museum [typed|front|plan|wall|elsewhere|pages|jsonld|speed|a11y|screens …]
 */
const checks = {
  typed: 'museum/typed.ts',
  front: 'museum/front.ts',
  plan: 'museum/plan.ts',
  wall: 'museum/wall.ts',
  elsewhere: 'museum/elsewhere.ts',
  pages: 'museum/pages.ts',
  jsonld: 'museum/jsonld.ts',
  speed: 'museum/speed.ts',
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
    env: {...process.env, DEMO_PACKAGE: 'museum'},
  })
  if (status !== 0) failed.push(name)
}
if (failed.length > 0) console.log(`\nFailed: ${failed.join(', ')}`)
process.exitCode = failed.length > 0 ? 1 : 0
