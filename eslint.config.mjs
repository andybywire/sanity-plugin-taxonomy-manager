import studio from '@sanity/eslint-config-studio'
import globals from 'globals'
import prettier from 'eslint-config-prettier'

export default [
  {
    // Migrated from the legacy .eslintignore; flat config uses `ignores`.
    // `docs/**`: reference code kept beside the design docs and never built, such as
    // docs/development/embeddings-tagging/prototype/. eslint passes it, but it carries a
    // react-hooks warning that would sit in this repo's lint output, and fixing that would mean
    // editing copies kept byte-identical to their source.
    ignores: [
      'dist/**',
      'coverage/**',
      'studio/**',
      'demo/**',
      '_local/**',
      'v2-incompatible.js',
      'docs/**',
    ],
  },
  ...studio,
  prettier,
  {
    // Studio's types come from `sanity` itself, through `src/types.tsx`. A copy of
    // `@sanity/types` the plugin asked for can be another version than the one its
    // Studio pins, and users' fields then stop matching the plugin's options (#216).
    files: ['src/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@sanity/types',
              message: "Take Studio types from src/types.tsx, derived from 'sanity' (#216).",
            },
          ],
        },
      ],
    },
  },
  {
    // Repo tooling that runs under Node, not in the Studio bundle: it needs the
    // Node globals (`console`, `process`) the browser-oriented studio config
    // doesn't provide. Linted rather than ignored — it gates releases.
    files: ['scripts/**/*.mjs'],
    languageOptions: {globals: globals.node},
  },
  {
    // Test files and test infra: allow intentional empty stub methods (jsdom
    // matchMedia/ResizeObserver shims), `any` in fixtures/mocks, and deep
    // describe/it nesting.
    files: ['**/*.test.ts', '**/*.test.tsx', 'src/test/**', 'src/test-setup.ts'],
    rules: {
      'typescript/no-empty-function': 'off',
      'typescript/no-explicit-any': 'off',
      'max-nested-callbacks': 'off',
    },
  },
]
