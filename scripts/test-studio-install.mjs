#!/usr/bin/env node
/**
 * Install smoke test. Packs the plugin, then installs the resulting tarball into
 * a throwaway Studio for **every Sanity version the peer range claims**, on
 * React 19, with **npm and with pnpm 10**. Fails if any install errors or the
 * plugin's own peers go unmet — i.e. it verifies a real consumer can install the
 * published package cleanly.
 *
 * It also asserts the plugin **shares the Studio's own copy** of `@sanity/ui`,
 * `@sanity/icons` and of each of its peers: the plugin and `sanity` resolve the
 * *same* install, and the plugin carries no copy nested under itself. This is the
 * check a plugin dev Studio structurally cannot make: in a pnpm workspace (and in
 * Vite's dev dep-optimizer) a single bare specifier is shared app-wide, so a
 * duplicate-major bug is invisible locally while breaking real installs. That is
 * exactly how 5.0.0 shipped with a v3 `@sanity/ui` nested under the plugin next to
 * the Studio's v4 — see docs/development/decisions/0004-sanity-ui-v4.md.
 *
 * Why pnpm 10 too: Sanity's own tree carries a `@sanity/ui` v5 alpha, and pnpm 10
 * satisfied the plugin's old `@sanity/ui: ^4` *peer* with it, giving the plugin a
 * different copy from its Studio's. npm, and pnpm 12, didn't, so an npm-only test
 * passed while pnpm 10 users ran two copies (#231). Sanity's v7 reporter installs
 * with pnpm 10, which is how it surfaced.
 *
 * It does not ask for one copy in the whole tree. Sanity's own dependencies carry
 * copies of their own — at 6.9.2, an old `@sanity/icons` under `@sanity-labs/ui-poc`
 * — which the plugin neither brings nor uses. Under npm those are counted in the
 * output, not failed (#216). Nor does it fail on Sanity's own peer warnings, which
 * pnpm prints under `sanity`: at 6.9.2, its CLI wants a newer `sanity`.
 *
 * `@sanity/types` is not checked, because the plugin takes none: its Studio types
 * come from `sanity` itself (`src/types.tsx`). As a peer spanning Studio 6 and 7,
 * npm installed 7.0.0 for the plugin beside a Studio 6's own copy (#216).
 *
 * Scope: dependency resolution only. It does **not** assert Node `engines`
 * (`npm install` only warns on EBADENGINE unless engine-strict is set), and it
 * does not run the Studio: this catches the *shape* of the install, not runtime
 * behavior.
 *
 * Run from the repo root:  node scripts/test-studio-install.mjs
 * (or: pnpm test:studio-install)
 */
import {execSync} from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import {createRequire} from 'node:module'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PKG = 'sanity-plugin-taxonomy-manager'

// The packages the plugin must share with the Studio, and why a copy of its own
// matters — the reason differs, so the failure output should too.
const SHARED_PACKAGES = [
  {
    name: '@sanity/ui',
    why:
      `Two copies mean two React contexts: the plugin's hooks won't see\n` +
      `            the Studio's providers (useToast no-ops, theming falls back).\n` +
      `            @sanity/ui is a dependency on the Studio's major (#231): if the\n` +
      `            Studio has moved to another, move the range with it.`,
  },
  {
    name: '@sanity/icons',
    why:
      `Icons are stateless SVGs — no React context — so a duplicate is\n` +
      `            bundle bloat and version skew rather than breakage. It means the\n` +
      `            Studio has moved past our declared range: bump the @sanity/icons\n` +
      `            dependency to match.`,
  },
]

// The plugin's peers. A peer the plugin resolves differently from its Studio is a
// second copy of it, whatever any warning says.
const PEER_PACKAGES = ['sanity', 'react', 'react-dom', 'styled-components'].map((name) => ({
  name,
  why:
    `A peer is the Studio's own copy by definition. Two of ${name} means the\n` +
    `            plugin runs against a different one from its Studio's.`,
}))

// How each package manager installs, and how its output names the plugin's own
// peer problems.
const MANAGERS = [
  {
    name: 'npm',
    install: 'npm install 2>&1',
    peerProblems: (out) => out.match(/.*(?:unmet peer|ERESOLVE|could not resolve|peer dep).*/gi),
    countsOtherCopies: true,
  },
  {
    // Pinned to pnpm 10: see the header. Scripts aren't run, as Sanity's reporter
    // doesn't run them: this checks resolution, and pnpm 10 would otherwise only
    // warn that it skipped them.
    name: 'pnpm 10',
    install: 'npx -y pnpm@10 install --ignore-scripts 2>&1',
    peerProblems: pnpmPluginPeerProblems,
    countsOtherCopies: false,
  },
]

// Minimal but realistic Studios — carrying the deps a real `sanity` studio has
// and nothing padded, so a genuinely missing peer surfaces.
//
// Both ends of each major the peer range claims. 6.9.2 is the floor: it is where
// `sanity` moved to @sanity/ui v4 (6.9.1 → ^3.5.1, 6.9.2 → ^4.0.1). It is pinned
// exactly, because `^6.9.2` installs the newest 6.x and would never test the floor
// at all. Sanity 5 and Studio 6.0–6.9.1 ship UI v3 and are served by the 5.x line,
// so they are deliberately not tested here — adding them would assert support we
// don't claim. Studio 7 joined the range in #216.
const STUDIOS = [
  {
    name: 'Sanity 6.9.2 / React 19',
    deps: {
      react: '^19.2.0',
      'react-dom': '^19.2.0',
      sanity: '6.9.2',
      'styled-components': '^6.1.0',
    },
  },
  {
    name: 'Sanity 6, newest / React 19',
    deps: {
      react: '^19.2.0',
      'react-dom': '^19.2.0',
      sanity: '^6.9.2',
      'styled-components': '^6.1.0',
    },
  },
  {
    name: 'Sanity 7 / React 19',
    deps: {
      react: '^19.3.1',
      'react-dom': '^19.3.1',
      sanity: '^7.0.0',
      'styled-components': '^6.7.0',
    },
  },
]

function run(cmd, opts = {}) {
  return execSync(cmd, {encoding: 'utf8', stdio: 'pipe', ...opts})
}

function findTarball() {
  return readdirSync(root)
    .filter((f) => f.startsWith(`${PKG}-`) && f.endsWith('.tgz'))
    .map((f) => path.join(root, f))
}

// pnpm prints peer problems as a tree of the packages that declare them:
//
//   └─┬ sanity-plugin-taxonomy-manager 6.5.0
//     └── ✕ unmet peer @sanity/ui@^4: found 5.0.0-alpha.30
//
// Only the lines directly under the plugin are its own. Sanity's packages report
// theirs under `sanity`, and those aren't the plugin's to fix.
function pnpmPluginPeerProblems(out) {
  const lines = out.split('\n')
  const at = lines.findIndex((line) => line.includes(`─┬ ${PKG} `))
  if (at === -1) return null
  const column = lines[at].search(/[├└]/)
  const problems = []
  for (const line of lines.slice(at + 1)) {
    const c = line.search(/[├└]/)
    if (c === -1 || c <= column) break
    if (c === column + 2 && line.includes('✕')) problems.push(line.trim())
  }
  return problems.length ? problems : null
}

// Every copy of `pkgName` in an installed tree, including ones nested under a
// package's own node_modules — which is exactly where a mis-declared dependency
// puts its private second copy.
function findCopies(nodeModulesDir, pkgName, found = []) {
  const direct = path.join(nodeModulesDir, ...pkgName.split('/'), 'package.json')
  if (existsSync(direct)) found.push(direct)

  let entries
  try {
    entries = readdirSync(nodeModulesDir, {withFileTypes: true})
  } catch {
    return found
  }
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name === '.bin') continue
    // Scoped packages nest one level deeper than unscoped ones.
    const pkgDirs = entry.name.startsWith('@')
      ? readdirSync(path.join(nodeModulesDir, entry.name), {withFileTypes: true})
          .filter((d) => d.isDirectory())
          .map((d) => path.join(nodeModulesDir, entry.name, d.name))
      : [path.join(nodeModulesDir, entry.name)]
    for (const dir of pkgDirs) {
      const nested = path.join(dir, 'node_modules')
      if (existsSync(nested)) findCopies(nested, pkgName, found)
    }
  }
  return found
}

// The installed version at a package.json path, read from disk. Not through
// `require`, which caches what it loads by path: read from disk, a version can
// never be one an earlier install left behind.
function versionAt(packageJsonPath) {
  return JSON.parse(readFileSync(packageJsonPath, 'utf8')).version
}

// Where `pkgName` resolves from the package installed at `node_modules/<from>`.
// Through the package's real path: pnpm links it in, and resolving from the link
// would look beside the link rather than beside the package.
function resolveFrom(nm, from, pkgName) {
  const fromPackageJson = realpathSync(path.join(nm, from, 'package.json'))
  return realpathSync(createRequire(fromPackageJson).resolve(`${pkgName}/package.json`))
}

// Assert the plugin shares the Studio's copy of `pkgName`: it carries none nested
// under itself, and the plugin and the Studio actually resolve the same file. Same
// version can still be two installed copies, so compare realpaths rather than
// trusting the version alone. Copies elsewhere in the tree are other packages'
// own, and are counted rather than failed.
function checkShared(dir, pkgName, countsOtherCopies) {
  const nm = path.join(dir, 'node_modules')

  if (existsSync(path.join(nm, PKG, 'node_modules', ...pkgName.split('/'), 'package.json'))) {
    return {ok: false, detail: `the plugin installed a copy of ${pkgName} nested under itself`}
  }

  let pluginCopy, studioCopy
  try {
    pluginCopy = resolveFrom(nm, PKG, pkgName)
    studioCopy = resolveFrom(nm, 'sanity', pkgName)
  } catch (e) {
    return {ok: false, detail: `could not resolve ${pkgName} from both sides: ${e.message}`}
  }
  if (pluginCopy !== studioCopy) {
    return {
      ok: false,
      detail:
        `plugin and Studio resolve different ${pkgName} installs:\n` +
        `            plugin: ${versionAt(pluginCopy)}  ${path.relative(dir, pluginCopy)}\n` +
        `            studio: ${versionAt(studioCopy)}  ${path.relative(dir, studioCopy)}`,
    }
  }
  const others = countsOtherCopies
    ? findCopies(nm, pkgName).filter((p) => realpathSync(p) !== studioCopy).length
    : 0
  const elsewhere = others
    ? `; ${others} other ${others === 1 ? 'copy' : 'copies'} nested in other packages`
    : ''
  return {
    ok: true,
    detail: `${pkgName} ${versionAt(studioCopy)}, shared by plugin and Studio${elsewhere}`,
  }
}

// Install the packed plugin into a throwaway studio with one package manager, and
// report whether it installed cleanly with none of the plugin's own peers unmet,
// sharing the Studio's copy of each shared package and peer. Cleans up its folder
// on every path.
function installStudio(studio, manager, tarball, testDir) {
  mkdirSync(testDir, {recursive: true})

  const pkg = {
    name: 'test-studio',
    private: true,
    dependencies: {...studio.deps, [PKG]: `file:${tarball}`},
  }
  writeFileSync(path.join(testDir, 'package.json'), JSON.stringify(pkg, null, 2))
  // Keep npm's audit and funding summaries out of the captured output, so a real
  // failure isn't buried.
  writeFileSync(path.join(testDir, '.npmrc'), 'audit=false\nfund=false\n')

  console.log(`\nInstalling into a throwaway ${studio.name} Studio with ${manager.name}…`)
  let ok = false
  let out
  try {
    out = run(manager.install, {cwd: testDir})
    ok = true
  } catch (e) {
    out = e.stdout || e.stderr || e.message || ''
  }

  const peerProblems = ok ? manager.peerProblems(out) : null
  // Inspect the tree before tearing it down; only meaningful if install worked.
  const shared = ok
    ? [...SHARED_PACKAGES, ...PEER_PACKAGES].map((p) => ({
        ...p,
        isPeer: PEER_PACKAGES.includes(p),
        result: checkShared(testDir, p.name, manager.countsOtherCopies),
      }))
    : []
  rmSync(testDir, {recursive: true, force: true})
  return {ok, peerProblems, shared, out}
}

function reportStudio(label, result) {
  const {ok, peerProblems, shared, out} = result
  if (!ok) {
    console.error(`\n✗ ${label}: install FAILED\n`)
    console.error(out.slice(-2500))
    return false
  }
  if (peerProblems) {
    console.error(`\n✗ ${label}: installed, but with the plugin's peers unmet\n`)
    for (const line of peerProblems) console.error(`            ${line.slice(0, 400)}`)
    return false
  }
  const broken = shared.filter((p) => !p.result.ok)
  if (broken.length) {
    for (const p of broken) {
      console.error(`\n✗ ${label}: the plugin does not share the Studio's ${p.name}`)
      console.error(`            ${p.result.detail}`)
      console.error(`            ${p.why}`)
    }
    return false
  }
  console.log(`✓ ${label}: installs cleanly, the plugin's peers met`)
  for (const p of shared.filter((s) => !s.isPeer)) console.log(`  └─ ${p.result.detail}`)
  console.log(`  └─ ${PEER_PACKAGES.map((p) => p.name).join(', ')}: shared by plugin and Studio`)
  return true
}

function main() {
  // Clean any stale tarball and pack a fresh one into the repo root. `pnpm pack`
  // runs prepublishOnly, which builds — no separate build step needed.
  findTarball().forEach((f) => rmSync(f, {force: true}))
  console.log('Building + packing the plugin…')
  run('pnpm pack --pack-destination .', {cwd: root})

  const tarballs = findTarball()
  if (tarballs.length !== 1) {
    console.error(`Expected exactly one ${PKG}-*.tgz in repo root, found ${tarballs.length}.`)
    process.exit(1)
  }
  const tarball = tarballs[0]
  console.log(`Tarball: ${path.basename(tarball)}`)

  // Each install gets its own folder, outside the repo. Outside, because pnpm
  // would otherwise find this repo's pnpm-workspace.yaml and take the throwaway
  // Studio for part of this workspace. Its own, because Node caches module
  // resolution by path for the life of the process, so a folder reused by the
  // next install would be answered from the last one's tree (#216).
  const testRoot = mkdtempSync(path.join(tmpdir(), 'stm-studio-install-'))

  // Run every studio (don't short-circuit) so one failure still reports the
  // status of the others; tidy up the shared tarball and the install folders
  // regardless of outcome.
  const failures = []
  let installs = 0
  try {
    STUDIOS.forEach((studio, index) => {
      for (const manager of MANAGERS) {
        installs++
        const label = `${studio.name}, ${manager.name}`
        const testDir = path.join(testRoot, `${index}-${manager.name.replace(/\W+/g, '-')}`)
        if (!reportStudio(label, installStudio(studio, manager, tarball, testDir))) {
          failures.push(label)
        }
      }
    })
  } finally {
    rmSync(tarball, {force: true})
    rmSync(testRoot, {recursive: true, force: true})
  }

  if (failures.length) {
    console.error(`\n✗ ${failures.length} of ${installs} installs failed: ${failures.join('; ')}`)
    process.exit(1)
  }
  const shared = [...SHARED_PACKAGES, ...PEER_PACKAGES].map((p) => p.name).join(', ')
  console.log(`\n✓ All ${installs} installs are clean, sharing the Studio's ${shared}`)
  process.exit(0)
}

main()
