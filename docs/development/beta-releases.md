# Beta releases

How to put unreleased work on npm for people to try, without touching what everyone else installs. Follow
it top to bottom each time. Stable releases are in [CLAUDE.md](../../CLAUDE.md), and their setup is in
[ADR 0003](decisions/0003-5.0.0-platform-modernization.md).

**Pushing to `beta` publishes to npm.** So does merging a PR into it. A version number can never be used
again, even if it's unpublished.

## How it works

| Branch | What a push does | Who gets it |
| --- | --- | --- |
| `main` | Publishes a stable version, such as `7.0.0` | Everyone: npm's `latest` |
| `beta` | Publishes the next beta of it, such as `7.0.0-beta.1` | Only people who ask for `@beta` or the exact version |
| The feature branch | Nothing | Nobody |

semantic-release picks the version from the commits, as it does for `main`.

**Merges go one way: `main` → feature branch → `beta`.** `beta` is a disposable branch for publishing from,
and is never merged into anything. Each beta commits its version and changelog entry to it. Kept there, they
never reach `main`, whose changelog gets one entry for the stable version. If `beta` is merged into `main`,
every change is listed twice.

## Before a beta

1. **Bring the feature branch up to date.** Merge `main` into it.
2. **Decide what can't be taken back.** Look hardest at option names, exports, and anything saved in users'
   datasets. Testers keep those after the beta is gone.
3. **Create `beta` if there isn't one,** from `main`, on GitHub. This publishes nothing, because `main` has
   nothing unreleased.
4. **Open a PR from the feature branch into `beta`.** Its CI is the only run of the tests before publishing:
   the release workflow checks that the package installs, but not that the tests pass.
5. **If GitHub reports a conflict, don't resolve it there.** "Resolve conflicts" and "Update branch" both
   merge `beta` into the feature branch. It happens after a stable release goes out mid-beta, in
   `CHANGELOG.md` and the version in `package.json`. Instead, cut a branch from `beta`, merge the feature
   branch into it, and open the PR from there. Keep `beta`'s changelog, and only its version line in
   `package.json`.

## Publish

1. **Merge the PR with a merge commit,** once CI is green. This is the publish.
2. **Watch the Release workflow finish.** It takes a few minutes.

## Check it

`beta` should be the new version, and `latest` should not have moved:

```bash
npm view sanity-plugin-taxonomy-manager dist-tags
```

Then install it in a real Studio, by exact version. The dev Studio can't stand in for this, because it runs
the plugin from `src/`:

```bash
npm install --save-exact sanity-plugin-taxonomy-manager@7.0.0-beta.1
```

Start the Studio, build it, and try what's new. Use a test dataset if the beta saves anything.

## Tell testers

Skip this for a quiet beta. Otherwise, have the docs for it public first, marked Beta, and one place for
feedback. Then tell people:

- **The exact version to install.** A range such as `^7.0.0-beta.1` moves them to later betas without
  asking, and to the stable version.
- **What's new,** and what to try.
- **What could change or break,** above all anything saved in their dataset. Suggest a test dataset.
- **What it could cost them,** if it uses anything billed.
- **How to go back:** install the current stable version by number.
- **Where feedback goes.**

Post again for each new beta, with what changed.

## Fix a bad one

- **A bug:** fix it on the feature branch and publish the next beta. Don't unpublish: it breaks the installs
  of anyone who has it, and doesn't free the number.
- **A harmful one:** also warn anyone who installs it.

  ```bash
  npm deprecate sanity-plugin-taxonomy-manager@7.0.0-beta.2 "Use 7.0.0-beta.3"
  ```

  If the fix will take a while, point `beta` back at the last good version:

  ```bash
  npm dist-tag add sanity-plugin-taxonomy-manager@7.0.0-beta.1 beta
  ```

- **The release failed halfway,** with a tag on GitHub but no version on npm. Running it again does nothing,
  because semantic-release reads the tag as released. Delete the tag on GitHub first. Then revert the
  `chore(release)` commit in a PR into `beta`, keeping git's default `Revert "…"` message and leaving
  `[skip ci]` out of the PR's title. CI won't run on that PR, because the reverted message has `[skip ci]`
  in it. Merging it publishes the same version again.
- **Don't delete or recreate `beta` to start over.** semantic-release would start again at `beta.1`, find
  the tag already there, and fail.

## Go stable

1. **Merge the feature branch into `main`,** not `beta`, with a merge commit. It needs its docs finished and
   its Beta labels removed. That publishes the stable version, with every change since the last one in its
   changelog.
2. **Check it** as above. This time `latest` moves.
3. **Retire the betas.** They stay on npm for good, as everyone's do, and a plain install never picks one.
   But `@beta` keeps pointing at the last one, however old it gets. Remove the tag, so that asking for
   `@beta` fails instead. The next beta puts it back:

   ```bash
   npm dist-tag rm sanity-plugin-taxonomy-manager beta
   ```

   Then deprecate the betas, so anyone still on one is told to move:

   ```bash
   npm deprecate "sanity-plugin-taxonomy-manager@>=7.0.0-beta.0 <7.0.0" "This was a beta. Use 7.0.0 or later."
   ```

4. **Tell testers to move to the stable version.**
5. **Delete the `beta` branch.** Now it's safe: the next beta has a new version number, and starts from
   `main`.

## AutoTag's beta

What's particular to this one, for 7.0.0. Delete this section once it's stable.

- **The feature branch** is `feat/embeddings-tagging`.
- **The first beta is quiet,** for Andy to test in the consulting site's Studio, on a test dataset.
- **Before anyone else is invited:** AutoTag's docs pages on `main`, marked Beta, and their six screenshots.
  The panel links to those pages.
- **Saved records are the main risk.** AutoTag keeps its scores, pins and blocks in documents with no format
  version, so the plugin can't tell when one was written by an older beta. If a beta changes the format, say
  so when it goes out: testers may have to match again, and pay for it. Matching again doesn't bring back
  pins and blocks.
- **Searches are billed** past an organization's monthly quota, so tell testers before they run one.
