import {spawnSync} from 'node:child_process'
import {join} from 'node:path'

/**
 * Runs the shop's checks, all of them or those named. All but `typed` and `next` need the site running.
 *
 *   pnpm check:shop [typed|next|sentences|scent|pages|jsonld|a11y|screens …]
 */
const checks = {
  typed: 'shop/typed.ts',
  next: 'shop/next.ts',
  sentences: 'shop/sentences.ts',
  scent: 'shop/scent.ts',
  pages: 'shop/pages.ts',
  jsonld: 'shop/jsonld.ts',
  a11y: 'accessibility.ts',
  screens: 'screens.ts',
}
const names = Object.keys(checks) as (keyof typeof checks)[]
const asked = process.argv.slice(2)
const unknown = asked.filter((name) => !names.includes(name as keyof typeof checks))
if (unknown.length > 0)
  throw new Error(`No check called ${unknown.join(', ')}: ${names.join(', ')}`)

let failed = 0
for (const name of names.filter((one) => asked.length === 0 || asked.includes(one))) {
  console.log(`\n== ${name}`)
  const {status} = spawnSync(process.execPath, [join(import.meta.dirname, '..', checks[name])], {
    stdio: 'inherit',
    env: {...process.env, DEMO_PACKAGE: 'shop'},
  })
  if (status !== 0) failed += 1
}
process.exitCode = failed > 0 ? 1 : 0
