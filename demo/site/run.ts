import {spawn, spawnSync} from 'node:child_process'
import {connect} from 'node:net'
import {join} from 'node:path'

import {siteUrl, sites} from './settings.ts'

/**
 * Builds and starts one package's site, each on its own port, so they can all run at once.
 *
 *   node run.ts <site|dev|build|start> [package]   Patient Education, unless another is named
 *   node run.ts all                                Builds all five, then starts them together
 */
const [task, name = 'health'] = process.argv.slice(2)
const steps = {site: ['build', 'start'], dev: ['dev'], build: ['build'], start: ['start']}[task]
if (task !== 'all' && (!steps || !Object.hasOwn(sites, name))) {
  console.error(
    `Usage: node run.ts <site|dev|build|start> [package], or node run.ts all\nPackages with a site: ${Object.keys(sites).join(', ')}`,
  )
  process.exit(1)
}

type Name = keyof typeof sites
const next = join(import.meta.dirname, 'node_modules/.bin/next')

/** What `next` needs to run one step for one site. */
const command = (step: string, site: Name) => ({
  args: step === 'build' ? [step] : [step, '--port', String(sites[site].port)],
  options: {
    cwd: import.meta.dirname,
    stdio: 'inherit' as const,
    env: {...process.env, DEMO_PACKAGE: site},
  },
})

/** Runs one step to its end, and stops here if it fails. */
function run(step: string, site: Name) {
  const {args, options} = command(step, site)
  const {status} = spawnSync(next, args, options)
  if (status !== 0) process.exit(status ?? 1)
}

const inUse = (port: number) =>
  new Promise<boolean>((resolve) => {
    const socket = connect(port, 'localhost')
    socket
      .once('error', () => resolve(false))
      .once('connect', () => {
        socket.destroy()
        resolve(true)
      })
  })

if (task === 'all') {
  const names = Object.keys(sites) as Name[]

  // A build would pull the files out from under a site that's already running.
  const running = []
  for (const site of names) if (await inUse(sites[site].port)) running.push(sites[site])
  if (running.length > 0) {
    console.error(
      `Already running, so nothing was built or started:\n${running.map((site) => `  ${site.name}: ${siteUrl(site)}`).join('\n')}\nStop them first.`,
    )
    process.exit(1)
  }

  for (const site of names) run('build', site)
  const servers = names.map((site) => {
    const {args, options} = command('start', site)
    return spawn(next, args, options)
  })
  const stop = () => servers.forEach((server) => server.kill())
  process.once('SIGINT', stop).once('SIGTERM', stop)

  console.log('\nAll five sites. Press Control-C to stop them.')
  for (const site of names) console.log(`  ${sites[site].name}: ${siteUrl(sites[site])}`)
} else {
  for (const step of steps!) {
    if (step !== 'build')
      console.log(`${sites[name as Name].name}: ${siteUrl(sites[name as Name])}`)
    run(step, name as Name)
  }
}
