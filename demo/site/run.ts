import {spawnSync} from 'node:child_process'
import {join} from 'node:path'

import {siteUrl, sites} from './settings.ts'

/**
 * Builds and starts one package's site, each on its own port, so they can all run at once.
 *
 *   node run.ts <site|dev|build|start> [package]   Patient Education, unless another is named
 */
const [task, name = 'health'] = process.argv.slice(2)
const steps = {site: ['build', 'start'], dev: ['dev'], build: ['build'], start: ['start']}[task]
if (!steps || !Object.hasOwn(sites, name)) {
  console.error(
    `Usage: node run.ts <site|dev|build|start> [package]\nPackages with a site: ${Object.keys(sites).join(', ')}`,
  )
  process.exit(1)
}
const settings = sites[name as keyof typeof sites]

// A site that reads its package's own files needs them gathered first.
if ('readsFrom' in settings && settings.readsFrom === 'package') {
  const {status} = spawnSync(process.execPath, [`checks/${name}/make-fixture.ts`], {
    cwd: import.meta.dirname,
    stdio: 'inherit',
  })
  if (status !== 0) process.exit(status ?? 1)
}

for (const step of steps) {
  const port = step === 'build' ? [] : ['--port', String(settings.port)]
  if (step !== 'build') console.log(`${settings.name}: ${siteUrl(settings)}`)
  const {status} = spawnSync(join(import.meta.dirname, 'node_modules/.bin/next'), [step, ...port], {
    cwd: import.meta.dirname,
    stdio: 'inherit',
    env: {...process.env, DEMO_PACKAGE: name},
  })
  if (status !== 0) process.exit(status ?? 1)
}
