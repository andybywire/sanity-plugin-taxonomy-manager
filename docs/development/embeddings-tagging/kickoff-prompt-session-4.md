# AutoTag kickoff, session 4

*Written 2026-12-16, at the end of session 3.*

You're continuing **AutoTag**: tagging with Sanity's dataset embeddings, built into this plugin.
Session 1 made the decisions D0–D30 and built the engine. Session 2 built D31–D38, including the
panel's first piece. Session 3 reworked the model with Andy, through live sketches and his Figma
redesign, and built five engine pieces:

| | What | Issue |
|---|---|---|
| D39 | Concepts shared by several schemes: `keptBy` on each score, `scoredFor` on each record | #251 |
| D40 | Sticky and excluded are now **Pinned** and **Blocked** (UI and docs; code keeps the old names) | |
| D41 | Strictness tuned at staging: precision levels set the thresholds, no run needed | decided |
| D42 | Every run covers every field; the field selection only narrows staging | #253 |
| D43 | Existing tags keep their scores, so re-evaluating works from stored scores | #254 |
| D44 | A branch-filtered field takes only its branch's terms | #256 |
| D45 | Selection fills by room, so strong can fill first; existing tags take room | #258 |
| D46 | The panel's controls, from Andy's Figma: precision, existing tags, min, max, matches | decided |

**D46 supersedes parts of D41:** min and max replace the strong and good counts, and good is 85% of
strong rather than taken from each document's third-best match.

## Before anything else

- **The branch is `feat/embeddings-tagging`.** Its last merge was #259 (`684a604`), then one local
  `docs:` commit with D46 and this prompt, if Andy had it committed. Push it if he hasn't.
- **Confirm the gate is green:** `pnpm test && pnpm typecheck && pnpm build && pnpm lint`. At the
  end of session 3 it was 93 files and 1,162 tests.
- **Merged branches may still be on the remote:** `test/254-…`, `test/256-…`, `test/258-…`. Andy
  has had them deleted before when asked; list them and ask.

## Read first, in this order

1. **`CLAUDE.md`.**
2. **`docs/development/embeddings-tagging/session-1-decisions.md`:** the answers table, then D39 to
   D46 in full, D41, D45 and D46 above all. Earlier entries as a question needs them.
3. **`capacity.md`, same folder:** cost, storage and limits, updated through D43.
4. **The design, in Figma:** file `oj9UKChycjNovpdObXgB0J`. "Auto Tag — New Use, Happy Path 3"
   (`555:10797`) and "… 5" (`578:16337`, the refresh-cost state), and "Staging Preview"
   (`571:15474`). Read them with `get_design_context` after loading the `figma-design-to-code` skill
   (`skill://figma/figma-design-to-code/SKILL.md`), and read the Figma notes in memory first. Andy
   keeps revising copy and descriptions, so read the frames again rather than trusting D46's quotes.
5. **ADRs 0001** (the pure core and the data port), **0007** and **0008**.

## Ground rules

Unchanged from sessions 1–3:

- **This plugin and Andy's consulting site are separate projects.** Work only in this repo's dev
  Studio: project `zw90ihi2`, datasets `dev` and `autotag`.
- **Semantic searches cost money.** Say how many a step will spend, and wait for the go-ahead.
  Writes to `autotag` also need a go-ahead.
- **Seams are Andy's to decide,** with your recommendation: the public API, configuration, record
  shapes, where things sit in Studio, and staging.
- **Measure, don't derive.**
- **One reviewable piece at a time,** then stop for Andy: a sub-issue of #183, assigned to @me and
  linked as a sub-issue; a `test/<n>-<slug>` branch from a freshly pulled `feat/embeddings-tagging`,
  built test-first, gate green; a D-entry; two commits when Andy asks (`docs:` for the D-entry, then
  `test:`, or `feat:` for user-visible changes he approves, with `Closes #N`); a PR into the feature
  branch. Commit, push and merge only when he asks.
- **Visual checks are Andy's.** American spellings.

Learned in session 3:

- **Prove engine behavior before claiming it.** A throwaway vitest file in the scratchpad that
  imports `src/core/autoTag/*` by absolute path runs with
  `./node_modules/.bin/vitest run --root <dir> --environment node`. It spends nothing, and session 3
  used it for every finding (the three shared-concept gaps, the existing-tag gap, the cost table, the
  good-threshold comparison).
- **The corpus's stored scores, exported**, made the sketches and comparisons real: a read-only
  `sanity exec` script writing each article's anchored best 12. A `sanity exec` script must sit
  inside `studio/` to resolve `sanity/cli`; copy it in, run it, delete it.
- **`pass.ts --check`** (`pnpm --filter studio exec sanity exec fixtures/auto-tag-corpus/pass.ts
  --with-user-token -- --check`) is the no-search integration check after any engine change: 0
  searches, and the first pass's tags on 73 of 73 articles.
- **GROQ returns `null` for a missing field,** not `undefined`. A dry run caught it in session 3.
- **commitlint reads `D40:` at a line's start as a footer,** as it does `word:`. Check messages with
  `grep -nE '^[A-Za-z0-9-]+: '`.
- **Studio's own `tsc` shim is broken** (it points at a TypeScript 6.0.3 that isn't installed). From
  `studio/`, typecheck with `../node_modules/.bin/tsc --noEmit -p .`.
- **The app's merge note** says the PR branch is merged: start the next piece on a new branch from
  the freshly pulled feature branch, never on the merged one.

## What's next, in order

### 1. Selecting on demand (engine)

D46's controls need selection to run whenever a control changes, from scores already assembled,
instead of the six combinations a run precomputes now (D31).

- **The inputs:** the precision level, existing tags, min, max, and the matches option (`strong`,
  `strong-and-good`, `every-field`). The min applies only with `every-field`.
- **The rules carry an explicit `max`,** capping a field's total with its own limit. The
  `'beyond-stored'` check tests `max` and the minimum against 12; today it sums two bands of `max`
  slots each.
- **Bands become `[strong, good]`,** with thresholds named rather than held by position, so the
  default order can change (D45).
- **Everything the panel shows comes from one selection:** the Tag overview tiles, the "tags per
  document" histogram, each field's summary bar, and the Staging Preview's per-document rows, all
  narrowed with `narrowOutcome` (D42).
- It may split in two: re-selecting on demand, then the thresholds.

### 2. Strictness: thresholds from the level (engine)

- **Strong:** the level's share of documents' best matches (D41). **Good:** 85% of strong (D46).
  **Floors,** from a full pass's whole matrix: strong never below the top 8% of all pairs, good never
  below the top 20%. Those numbers are first guesses.
- **The scheme record holds the floors,** and the last settings used (D46), and the thresholds,
  worked out again only when the level changes (D12).
- **Open:** a calibration made before floors existed has none. `autotag`'s does, in the evidence
  file, but a user's wouldn't until its next full pass. Choose a fallback, such as the held
  calibration's minimums.

### 3. Smaller engine pieces

- **Branch fields in a rebuild:** keep each document's best within each branch its fields use, as
  D43 did for existing tags (D46).
- **Splitting the record write** under the 4 MB request limit, with `lastRun` last (capacity.md).
  More urgent now that updates often become full passes (D42).
- **Recalibration advice:** keep "thin", and add the embedding-model check (D3, D41).
- **Readiness warnings:** an embeddings projection that includes a tag field (D41), and a branch no
  concept carries (D44).

### 4. The panel, from Andy's Figma

Concept Matches, Matching Behavior, Document Staging, the Staging Preview, the refresh cost card
and modal, and the tooltips. Step 1's current copy is out of date (D42).

### 5. Later

Staging rounds, the New release dialog with release metadata, the waiting-for-embeddings countdown
(after the `updating` test on `autotag`, which needs a go-ahead), Health signals including concepts
with no matches, and the renames ("Auto Tag" to "AutoTag", sticky and excluded to pinned and
blocked).

## Open questions to carry

- **The max's cap:** 6 or 8 (D46).
- **The floors:** 8% and 20% are first guesses (D41).
- **Two Studios running different schemes over a shared concept at once** (D39, with D30's lock).
- **Releases on smaller plans:** Andy has asked Sanity. Anonymous bundles: one data point (D36).
- **A document with an unpublished draft at staging** needs a test write to `autotag`
  (capacity.md).
- **Settled in session 3:** the quota counts one read per search (capacity.md).

## Start by

Confirm the branch, the merge state and the gate. Read the above. Propose the shape of piece 1,
selecting on demand, with its choices, and stop for Andy.
