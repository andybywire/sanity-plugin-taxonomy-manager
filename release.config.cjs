// Release configuration. CommonJS (`.cjs`) because the package is `"type": "module"`
// and `@sanity/semantic-release-preset` is CommonJS — a plain `.js` file here would be
// parsed as ESM, where `require` does not exist.
//
// This patches the preset rather than restating it: every plugin and option still comes
// from `@sanity/semantic-release-preset`, so upstream changes keep flowing through, and
// only the three things below are ours. `extends` could not do this — semantic-release
// merges plugin options as `{...rootOptions, ...pluginOptions}`, so the preset's own
// `changelogTitle` would always win over one set at the root.

const {execFileSync} = require('node:child_process')

const preset = require('@sanity/semantic-release-preset')

// Must match the top of CHANGELOG.md byte for byte. `@semantic-release/changelog`
// strips the existing title only when `currentFile.startsWith(changelogTitle)`; on a
// mismatch it keeps the old title and prepends this one, leaving two title blocks
// interleaved with the new entries. Change this and CHANGELOG.md in the same commit.
const changelogTitle = `<!-- markdownlint-disable --><!-- textlint-disable -->

# Changelog

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.`

// `docs:` covers the user's pages and the contributors' records alike, and only the first are news
// to someone installing the plugin. A commit is listed if it changed the README or a page of the
// docs site; one that only changed `docs/development/`, CLAUDE.md or comments isn't.
const DOCS_SECTION = 'Documentation'
const isUserPage = (path) =>
  path === 'README.md' || (path.startsWith('docs/') && !path.startsWith('docs/development/'))

function changedUserPage({hash}) {
  try {
    const paths = execFileSync(
      'git',
      ['diff-tree', '--no-commit-id', '--name-only', '-r', '--root', hash],
      {encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']},
    )
    return paths.split('\n').some(isUserPage)
  } catch {
    // Listing one too many is better than a release that fails.
    return true
  }
}

// The writer's last step before it renders. The preset leaves it unset, so this replaces nothing.
// Breaking changes are in `noteGroups`, which this doesn't touch.
const withoutInternalDocs = (context) => ({
  ...context,
  commitGroups: context.commitGroups
    .map((group) =>
      group.title === DOCS_SECTION
        ? {...group, commits: group.commits.filter(changedUserPage)}
        : group,
    )
    .filter((group) => group.commits.length > 0),
})

// Ours, by plugin, over the preset's options.
const pluginOptions = {
  '@semantic-release/changelog': {changelogTitle},
  '@semantic-release/release-notes-generator': {
    writerOpts: {finalizeContext: withoutInternalDocs},
  },
}

module.exports = {
  ...preset,

  // The `conventionalcommits` defaults hide `docs`, so documentation work never
  // reached the changelog. Un-hiding it only affects what is rendered — the commit
  // analyzer still reports no release for a docs-only push, so `docs:` cannot cut a
  // version on its own. Overriding `types` replaces the default table wholesale, so
  // every type we want is listed here.
  presetConfig: {
    types: [
      {type: 'feat', section: 'Features'},
      {type: 'fix', section: 'Bug Fixes'},
      {type: 'perf', section: 'Performance Improvements'},
      {type: 'revert', section: 'Reverts'},
      {type: 'docs', section: DOCS_SECTION},
      {type: 'build', hidden: true},
      {type: 'chore', hidden: true},
      {type: 'ci', hidden: true},
      {type: 'refactor', hidden: true},
      {type: 'style', hidden: true},
      {type: 'test', hidden: true},
    ],
  },

  plugins: preset.plugins.map((plugin) =>
    Array.isArray(plugin) && pluginOptions[plugin[0]]
      ? [plugin[0], {...plugin[1], ...pluginOptions[plugin[0]]}]
      : plugin,
  ),
}
