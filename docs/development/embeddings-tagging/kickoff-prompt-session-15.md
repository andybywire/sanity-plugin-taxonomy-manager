# AutoTag kickoff, session 15: the beta

*Written 2026-12-24, at the end of session 14.*

You're setting up a **beta release of AutoTag**: tagging with Sanity's dataset embeddings, built into this
plugin. Tagging from a scheme and from a document are both built, reviewed and merged. This session gets
them onto npm under `@beta`, safely. It adds no features.

**Andy's plan (2026-12-24):** a beta to test for themself; then scoring from a concept, the last piece; then
feedback from the community; then the stable major. They've published betas before without a set process, and
want one to follow.

## 1. State

- **The branch:** `feat/embeddings-tagging`, 293 commits ahead of `main`, which has nothing it lacks. PRs
  #313, #314, #316 and #317 are merged into it. Cut new branches from it, and target it.
- **Andy's uncommitted edit to `studio/schemaTypes.tsx`** in the main checkout stays out of every commit.
  Stage by naming files.
- **Other work:** `chore/demo-packages` has its own worktree and is Andy's. Leave it alone.
- **The gate:** `pnpm vitest run --shard=1/2` and `2/2` side by side, about 30 seconds; then typecheck, lint,
  build and the Studio's build together. Beside the builds, a panel test's first case can time out.
- **Issues** stay open until the work reaches `main`, though their commits say `Closes`.

## 2. How releases work here, as checked

- **`release.yml` runs on a push to `main`,** and by hand. It installs the packed plugin in throwaway Studios
  first, then runs semantic-release, publishing by OIDC with no token. `ci.yml` covers PRs and `main`.
- **A `beta` branch is already a prerelease branch.** `release.config.cjs` and its preset set no `branches`,
  so semantic-release's defaults hold, and they include it. The workflow's trigger is all that's missing, and
  GitHub reads it from the branch pushed.
- **The first version should be `7.0.0-beta.1`:** `main` is at 6.5.2, and `ad48f58` is a breaking change.
- **npm's `beta` tag points at 3.1.0-beta.2,** well behind `latest`. The first new beta moves it.
- **A trusted publisher is matched on the workflow's filename and an optional environment,** not the branch
  (npm's docs). The workflow names no environment. Only Andy can see the setting on npmjs.com.
- **A release commits the version and `CHANGELOG.md` back to its branch,** with `[skip ci]`. It comments on
  no issues or PRs: the preset turns that off.
- **Nothing protects `main`,** and there's no `beta` branch on the remote.

**Not checked:** what the changelog looks like once `beta` merges into `main`, with entries for each beta and
one for 7.0.0. Its title block is a matched pair with `changelogTitle`: see `CLAUDE.md`.

## 3. Ask Andy first

1. **A review before the first beta?** I'd do one of the whole branch: its bugs, and the names a user meets,
   since a published version can't be reused. It's large, so agree its size first.
2. **A `beta` branch apart from the feature branch?** I'd say yes: then a beta goes out when Andy merges to
   it, not at every merge.
3. **Is the first one quiet?** For Andy's own testing it can be published and not announced. The panel links
   to docs pages that aren't public yet, which is fine for that.
4. **Where will they test it?** A real Studio, such as the consulting site's, finds what the dev Studio can't.

## 4. Then build

- **The workflow:** `beta` added to `release.yml`'s branches. Weigh whether `ci.yml` needs it too.
- **A dry run,** `semantic-release --dry-run`, to see the version and notes it would publish. Find out what it
  needs to run locally without publishing before you run it.
- **A checklist in `docs/development/`,** short enough to follow each time: before a beta, publishing it,
  checking it (`npm view`, a clean install), telling testers, fixing a bad one, and going stable.
- **What testers are told:** install the exact version, what could break, and where feedback goes. AutoTag's
  saved records are the main risk: a changed format could mean matching again, and paying for it.

**Publish nothing, push no `beta` branch and move no npm tag without Andy's yes, given for that step.** A push
to `beta` publishes.

## 5. Before anyone else is invited

- **The docs pages on `main`,** marked Beta, with the `@beta` install command. The site publishes from
  `main`'s `docs/`, and a `docs:` commit releases nothing. The additions to Getting Started and Configuring
  Fields need the label too, and no code should go with them.
- **Six screenshots,** from Andy. `grep -rl image-placeholder docs` finds what's left; none should reach
  `main`.
- **One place for feedback,** such as a pinned discussion.

## 6. Not tried yet, for the test plan

- Saving matches, and setting a pin or a block, as a Contributor. The docs pages say they can't.
- The document dialog on a large scheme, which reads every concept's record as it opens.
- Whether Sanity embeds release versions.
- Deleting AutoTag's records, which the Costs page says is safe.
- The four concepts with only labels, before and after they have definitions. This one takes searches.

## 7. Later

- **Scoring from a concept,** the third scenario in #183. Design first.
- **Agent prompts (#310),** and an ADR for AutoTag, which has none.
- **`demo`'s projection** still embeds scope notes: change it before its first run (#315).
- **Figma's Tune card** needs #315's copy: "…concept examples, titles, and descriptions."

## Worth knowing

- **Semantic searches are billed.** Spend none without Andy's go-ahead. December's count was 429 of 1,000 on
  the 24th, before #315's work.
- **Decisions run to D103,** in `session-1-decisions.md`. Message wording lives in `notices-and-alerts.md`.
- **If a release half fails,** with a tag pushed and npm not published, running it again does nothing: the
  memory note on release recovery has the way out.
- **Andy works in small pieces:** stop for review after each, commit locally, and push or open a PR only when
  asked.

## Start by

Reading ADR 0003 and "Commits & releases" in `CLAUDE.md`, then `release.yml` and `release.config.cjs`. Check
that section 2 still holds. Then put section 3's questions to Andy before changing anything.
