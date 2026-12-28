import {spawnSync} from 'node:child_process'
import {join} from 'node:path'

/**
 * Runs the catalog's checks, all of them or those named. The last five need the site running.
 *
 *   pnpm check:university [search|experts|maps|pages|jsonld|a11y|screens …]
 */
const checks = {
  search: 'catalog/search.ts',
  experts: 'catalog/experts.ts',
  maps: 'catalog/maps.ts',
  pages: 'catalog/pages.ts',
  jsonld: 'catalog/jsonld.ts',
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
    env: {...process.env, DEMO_PACKAGE: 'university'},
  })
  if (status !== 0) failed += 1
}
process.exitCode = failed > 0 ? 1 : 0
