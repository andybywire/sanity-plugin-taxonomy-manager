// Release configuration. CommonJS (`.cjs`) because the package is `"type": "module"`
// and `@sanity/semantic-release-preset` is CommonJS — a plain `.js` file here would be
// parsed as ESM, where `require` does not exist.
//
// This patches the preset rather than restating it: every plugin and option still comes
// from `@sanity/semantic-release-preset`, so upstream changes keep flowing through, and
// only the two things below are ours. `extends` could not do this — semantic-release
// merges plugin options as `{...rootOptions, ...pluginOptions}`, so the preset's own
// `changelogTitle` would always win over one set at the root.

const preset = require('@sanity/semantic-release-preset')

// Must match the top of CHANGELOG.md byte for byte. `@semantic-release/changelog`
// strips the existing title only when `currentFile.startsWith(changelogTitle)`; on a
// mismatch it keeps the old title and prepends this one, leaving two title blocks
// interleaved with the new entries. Change this and CHANGELOG.md in the same commit.
const changelogTitle = `<!-- markdownlint-disable --><!-- textlint-disable -->

# Changelog

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.`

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
      {type: 'docs', section: 'Documentation'},
      {type: 'build', hidden: true},
      {type: 'chore', hidden: true},
      {type: 'ci', hidden: true},
      {type: 'refactor', hidden: true},
      {type: 'style', hidden: true},
      {type: 'test', hidden: true},
    ],
  },

  plugins: preset.plugins.map((plugin) =>
    Array.isArray(plugin) && plugin[0] === '@semantic-release/changelog'
      ? ['@semantic-release/changelog', {...plugin[1], changelogTitle}]
      : plugin,
  ),
}
