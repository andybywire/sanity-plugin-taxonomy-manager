# AutoTag kickoff, session 5

*Written 2026-12-17, at the end of session 4.*

You're continuing **AutoTag**: tagging with Sanity's dataset embeddings, built into this plugin.
Sessions 1–3 made the decisions D0–D46 and built the engine. Session 4 built D46's engine, a
drafts path for Studios without Content Releases, staging rounds, and the first part of piece 3:

| | What | Issue |
|---|---|---|
| D47 | Selecting on demand: a run holds what selection needs, and selects per setting | #260 |
| D48 | The panel's counts: Tag overview, histogram, each field's single-line bar, the Preview | #262 |
| D49 | Thresholds from a precision level | #264 |
| D50 | Floors measured at every full pass | #266 |
| D51 | Held settings and thresholds on the scheme record; `levelDrift` | #267 |
| D52 | The config after strictness: `autoTag.rules` keeps three rules | #268 |
| D53 | Staging to drafts where releases aren't available | #270 |
| D54 | The drafts writer | #271 |
| D55 | Undo and publish for drafts | #272 |
| D56 | Rounds of at most 1,000 documents, to a release or to drafts | #273 |
| D57 | A run's record writes split under 4 MB; `calibrate`'s stack overflow fixed | #274 |

**Why drafts:** Sanity told Andy that creating releases through the API on non-enterprise plans is
a bug, not a feature. AutoTag stages to a release where Studio offers releases, and to drafts
otherwise (D53). The dev project (`zw90ihi2`) has no `contentReleases`, so it stages to drafts.

## Before anything else

- **The branches are stacked.**
  - **PR #269** (`test/266-floors` into `feat/embeddings-tagging`) carries D49–D52, eight commits.
    It was still open at the end of session 4. Merging is Andy's.
  - **`test/270-draft-staging`** sits on top of it, with D53–D57 in eleven local commits, plus this
    prompt if Andy had it committed. **None of it is pushed.** Keep building there.
- **Confirm the gate is green:** `pnpm test && pnpm typecheck && pnpm build && pnpm lint`. At the
  end of session 4 it was 97 files and 1,299 tests. From `studio/`, typecheck with
  `../node_modules/.bin/tsc --noEmit -p .`.
- **If #269 has merged,** pull `feat/embeddings-tagging` and check that `test/270-draft-staging`
  still sits on it cleanly (`git log --oneline origin/feat/embeddings-tagging..HEAD` should show
  only D53 onward). Then delete `test/266-floors`, local and remote, once Andy says so.

## Read first, in this order

1. **`CLAUDE.md`.**
2. **`docs/development/embeddings-tagging/session-1-decisions.md`:** the answers table, then D43,
   D44, D46 and D47 in full for the next piece, then D47–D57. Earlier entries as a question needs
   them.
3. **`capacity.md`, same folder:** cost, storage and limits, updated through D57, with a section on
   staging to drafts.
4. **The code the next piece changes:** `assembleRun` in `src/core/autoTag/run.ts` (where each
   document's `keep` set is built, around "What each document's records keep"),
   `core/autoTag/branch.ts` (`branchMembers`), `RETAINED_PER_DOCUMENT` in `records.ts`, and
   `selectionRulesProblems`' `beyond-stored` check in `selection.ts`.
5. **ADRs 0001** (the pure core and the data port), **0007** and **0008**.

The Figma file (`oj9UKChycjNovpdObXgB0J`) matters again only for the panel work after piece 3.

## Ground rules

Unchanged:

- **This plugin and Andy's consulting site are separate projects.** Work only in this repo's dev
  Studio: project `zw90ihi2`, datasets `dev` and `autotag`.
- **Semantic searches cost money.** Say how many a step will spend, and wait for the go-ahead.
  Writes to `autotag` also need a go-ahead.
- **Seams are Andy's to decide,** with your recommendation: the public API, configuration, record
  shapes, where things sit in Studio, and staging.
- **Measure, don't derive.**
- **Visual checks are Andy's.** American spellings.

**Changed in session 4: one PR per batch, not per piece.** Andy found a PR per piece slowed the
work. For each piece:

- A sub-issue of #183: `gh issue create --assignee @me`, then link it with
  `gh api -X POST repos/andybywire/sanity-plugin-taxonomy-manager/issues/183/sub_issues -F sub_issue_id=<id>`,
  where `<id>` is the issue's numeric `id` from `gh api .../issues/<n>`, not its number.
- Built test-first on the working branch, the gate green, a D-entry with an answers-table row.
- **Two commits, made locally when the piece is done:** `docs:` for the D-entry, then `test:` (or
  `feat:` for user-visible changes Andy approves), each ending `Closes #N` where it finishes the
  issue. Don't push.
- **Then stop for Andy's review** before the next piece.
- **One PR into `feat/embeddings-tagging` when a batch is done,** carrying every `Closes #N`. Ask
  where the batch ends if it isn't clear. The next one is everything on `test/270-draft-staging`,
  once #269 has merged.

Learned in session 4:

- **Prove engine behavior offline first.** A throwaway vitest file in the scratchpad that imports
  `src/core/autoTag/*` by absolute path runs with
  `./node_modules/.bin/vitest run --root <dir> --environment node`. It spends nothing. Session 4
  used it for timing selection at 10,000 documents and for D57's request sizes, and that measure
  found a real crash.
- **Never spread a collection into a call.** `Math.min(...pairs)` overflowed the stack at about
  124,000 arguments in Node (D57). Use a loop for anything that grows with documents × concepts.
- **`pass.ts --check`** (`pnpm --filter studio exec sanity exec fixtures/auto-tag-corpus/pass.ts
  --with-user-token -- --check`) stays the no-search integration check after any engine change:
  0 searches, 73 of 73 articles.
- **`FakeDataPort`:** `releaseSupport` defaults to releases being available; `null` means still
  loading. Its `writeRecords` records each call in `recordWrites` but doesn't update
  `config.records`. A run now writes at least two requests: the concept records, then the scheme
  record (D57).
- **Prettier reflows code after an edit,** so a scripted find-and-replace can miss its second
  match. Re-read the block before retrying.
- **Check commit messages before committing:** `grep -nE '^[A-Za-z0-9-]+: '` (commitlint reads
  such lines as footers) and no body line over 100 characters. Commit with `git commit -F <file>`.

## What's next, in order

### 1. Branch fields in a rebuild (piece 3, next)

**The gap (D44, D46, D47):** a branch-filtered field draws only on its branch's members, but each
document keeps scores for only its best 12 concepts scheme-wide (`RETAINED_PER_DOCUMENT`), plus its
existing tags (D43). A branch whose members rank 13th or lower for a document leaves that field
short or empty. Since D47, a fresh run selects from what the records keep too, so the gap shows in
every run, not only in a rebuild.

**The fix, as D46 named it:** keep each document's best within each branch its fields use, as D43
kept existing tags. Choices to propose to Andy, with a recommendation:

- **How many to keep per branch:** 12, or as many as the max can ask for. The max's cap is still
  open (6 or 8, D46).
- **Which branches:** those of the document's own fields, read from each field's `branchId`.
- **Where scores exist to rank:** a full pass scores every pair. An update on the shortlist path
  scores a changed document only for its shortlist (15 concepts by default), its existing tags and
  any re-queried concepts, so a branch member outside those has no fresh score. Decide whether that's acceptable,
  costs more searches, or makes such an update a full pass. Prove what happens offline first.
- **The `beyond-stored` check** tests the max and the minimum against 12 scheme-wide. Say what it
  means for a branch field.
- **The cost:** more kept scores per document make bigger records. Measure it offline against
  `capacity.md`'s sizes and D57's request sizes.

**Test to pin:** a fresh run and a rebuild from its records select the same tags for a branch
field whose branch members rank below a document's best 12. D44 measured `dev`'s scheme `f3deba`
and its Subjects branch (`25f826`) with plain reads. `autotag`'s articles have no branch fields,
so `pass.ts --check` should still show nothing changed.

### 2. The rest of piece 3

- **The embedding-model check** for `recalibrationAdvice` (`calibration.ts`), beside "thin": a
  concept's self-match moving beyond run-to-run noise means Sanity changed its model (D3). D20
  measured that noise at 0.0023, so the threshold sits well above it, say 0.01.
- **Readiness warnings** (`readiness.ts`, `readinessReport`): an embeddings projection that
  includes a tag field, since tagging would then change what's embedded (D41); and a branch no
  concept carries, which leaves its field nothing to propose (D44).

### 3. Measuring the semantic-search cap

Sanity doesn't document how many documents one semantic search scores, and nothing has been
measured past `autotag`'s 73. It needs a larger dataset and searches, so it needs Andy's go-ahead
and a plan for what it spends.

### 4. The panel, from Andy's Figma

Left over from D47 and D48:

- Document titles in the Staging Preview, each linking to its document and opening it in a pane to
  the right. A run doesn't read titles yet, which changes the run-documents query.
- Concept names on hover.
- Step 1's "max N tags" from `fieldCap`, not `fieldLimit`.

Then the rest of D46's panel: Concept Matches, Matching Behavior, Document Staging, the refresh
cost card and modal, the tooltips, and the drafts path's undo and publish controls (D55). Read the
frames again rather than trusting quoted copy: Andy keeps revising it.

### 5. Later

The New release dialog with release metadata; the waiting-for-embeddings countdown (after the
`updating` test on `autotag`, which needs a go-ahead); Health signals, including concepts with no
matches; and the renames ("Auto Tag" to "AutoTag", sticky and excluded to pinned and blocked).

## Open questions to carry

- **The max's cap:** 6 or 8 (D46). Piece 1 may need it settled.
- **The floors:** 8% and 20% are first guesses (D41, D50).
- **Two Studios running different schemes over a shared concept at once** (D39, with D30's lock).
- **The semantic-search cap,** unmeasured (above).
- **A drafts round waits until the last is settled** (D56): a draft AutoTag created and nobody
  publishes or undoes holds up the next round. Andy chose this; watch whether it chafes in use.

## Start by

Confirm the branch, #269's state and the gate. Read the above. Prove the branch-field gap offline,
with a fixture whose branch members rank below a document's best 12. Then propose the shape of the
piece, with its choices, and stop for Andy.
