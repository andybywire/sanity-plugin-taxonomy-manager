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
const run = (command: string, args: string[], env = process.env) => {
  const {status} = spawnSync(command, args, {cwd: import.meta.dirname, stdio: 'inherit', env})
  if (status !== 0) process.exit(status ?? 1)
}

// Until its tags are in the dataset, this site reads them from its package's folder.
if ('readFrom' in settings && settings.readFrom === 'files')
  run(process.execPath, [join('checks', name, 'make-fixture.ts')])

for (const step of steps) {
  const port = step === 'build' ? [] : ['--port', String(settings.port)]
  if (step !== 'build') console.log(`${settings.name}: ${siteUrl(settings)}`)
  run(join(import.meta.dirname, 'node_modules/.bin/next'), [step, ...port], {
    ...process.env,
    DEMO_PACKAGE: name,
  })
}
