# AutoTag kickoff, session 6

*Written 2026-12-18, at the end of session 5.*

You're continuing **AutoTag**: tagging with Sanity's dataset embeddings, built into this plugin.
Sessions 1–4 made the decisions D0–D57 and built the engine and the drafts path. Session 5 finished
piece 3 and found, measured and worked around a limit Sanity doesn't document:

| | What | Issue |
|---|---|---|
| D58 | Each document keeps its best 12 within each branch its fields use; branches shortlisted too | #275 |
| D59 | The embedding-model check: self-matches compared for free, `modelShift` held until a calibration | #276 |
| D60 | Field warnings: `tags-embedded`, `branch-missing`, `branch-empty` | #277 |
| D61 | Documents the projection leaves out are read again whole and fingerprinted whole | #278 |
| D62 | **One semantic search scores at most 200 documents** (measured) | #279 |
| D63 | A score of 0 is no score; `RunOutcome.unscored` | #280 |
| D64 | Forward searches in groups of 199; the search cap's default is 1,000; checked live | #281 |
| D65 | The narrowed forward path, back: the plan picks the cheapest of three paths | #282 |

**D62 is the one to understand first.** A semantic search scores only the 200 documents nearest
its query, the concept's own among them. Every other document in scope comes back with
`_score: 0`, and no error. A forward search ranks documents for one concept, but a tag ranks
concepts for one document, so the cap limited how many documents any concept could tag to 199.
In the dev corpus, Dendrochronology tags 27% of articles. Since D64, every forward search goes in
groups of 199 and the concept's own, so every document is scored. A first pass now costs one
search per concept for every 199 documents (216 at 1,000 documents and 36 concepts; 936 at
5,000), and Andy wants users told early that large collections and large taxonomies, and above
all both, need more searches.

## Before anything else

- **The branches are stacked.**
  - **PR #269** (`test/266-floors` into `feat/embeddings-tagging`) carries D49–D52. It was still
    open at the end of session 5. Merging is Andy's.
  - **`test/270-draft-staging`** sits on top of it: D53–D65 and both kickoff prompts, 31 local
    commits. **None of it is pushed.** Keep building there.
- **Confirm the gate is green:** `pnpm test && pnpm typecheck && pnpm build && pnpm lint`. At the
  end of session 5 it was 97 files and 1,360 tests. From `studio/`, typecheck with
  `../node_modules/.bin/tsc --noEmit -p .`.
- **If #269 has merged,** pull `feat/embeddings-tagging` and check that `test/270-draft-staging`
  still sits on it cleanly (`git log --oneline origin/feat/embeddings-tagging..HEAD` should show
  only D53 onward). Then delete `test/266-floors`, local and remote, once Andy says so. The batch
  PR from `test/270-draft-staging` follows; ask where the batch ends.

## Read first, in this order

1. **`CLAUDE.md`.**
2. **`docs/development/embeddings-tagging/session-1-decisions.md`:** the answers table, then D62
   to D65 in full, then D24, D25, D41, D57 and D63 again for the next piece. Earlier entries as a
   question needs them.
3. **`capacity.md`, same folder:** costs, run time and limits, updated through D65.
4. **`notices-and-alerts.md` and `best-practices-notes.md`, same folder,** started in session 5 at
   Andy's request (below).
5. **The code the next piece changes:**
   - `core/autoTag/run.ts`: `planRun` (the three paths), `firstSearches` (the order searches go
     in), `assembleRun` (pools, `retained`, the record writes, calibration, floors).
   - `core/autoTag/drive.ts`: `driveRun`, `sendForward`, `mergeForward`.
   - `core/autoTag/recordWrites.ts`: `scoresWrite` (sets a record's `scores` whole),
     `recordBatches`, and `markWrite` (the append-and-unset patches by `_key`).
   - `core/autoTag/search.ts`: `forwardGroups`, `isScored`, `SCORED_PER_SEARCH`.
   - `components/SchemeRunProvider.tsx`: the run flow (`driveRun`, then `assemble`, then
     `recordBatches` written in order) and `announce`, the run's toasts.
6. **ADRs 0001** (the pure core and the data port), **0007** and **0008**.

## Ground rules

Unchanged:

- **This plugin and Andy's consulting site are separate projects.** Work only in this repo's dev
  Studio: project `zw90ihi2`, datasets `dev` and `autotag`.
- **Semantic searches cost money.** Say how many a step will spend, and wait for the go-ahead.
  Writes to `autotag` also need a go-ahead. The organization (shared with the consulting site)
  had used about 81 of its 1,000 for December at the end of session 5.
- **Seams are Andy's to decide,** with your recommendation: the public API, configuration, record
  shapes, where things sit in Studio, and staging.
- **Measure, don't derive.**
- **Visual checks are Andy's.** American spellings.

**For each piece:**

- A sub-issue of #183: `gh issue create --assignee @me`, then link it with
  `gh api -X POST repos/andybywire/sanity-plugin-taxonomy-manager/issues/183/sub_issues -F sub_issue_id=<id>`,
  where `<id>` is the issue's numeric `id` from `gh api .../issues/<n>`, not its number.
- Built test-first on the working branch, the gate green, a D-entry with an answers-table row.
- **Two commits, made locally when the piece is done:** `docs:` for the D-entry, then `test:` (or
  `feat:` for user-visible changes Andy approves), each ending `Closes #N` where it finishes the
  issue. Don't push.
- **Update `notices-and-alerts.md` and `best-practices-notes.md` in the piece's `docs:` commit**
  whenever it adds, changes or removes a message, or finds a way to get poor results (Andy,
  2026-12-18). Figma is the source of truth for the panel's copy, except notices and alerts:
  their wording is drafted and tuned in `notices-and-alerts.md` while it settles.
- **Then stop for Andy's review** before the next piece. Surface design choices before code.

Learned in session 5:

- **Anything at scale gets an offline check against Sanity's cap.** A fake forward search that
  returns the 200 highest-scoring rows in scope and 0 for the rest (D64's offline check) runs
  synthetic passes through the real `driveRun` and `assembleRun`, for 0 searches. A throwaway
  vitest file in the scratchpad that imports `src/core/autoTag/*` by absolute path runs with
  `./node_modules/.bin/vitest run --root <dir> --environment node --disableConsoleIntercept`.
- **Live checks use `studio/fixtures/auto-tag-corpus/scale-probe.ts`:** `--status`,
  `--seed <n>`, `--clean` spend nothing; `--measure`, `--narrow <n>` and `--grouped` spend
  searches. Probes are a type of their own in `autotag`, deleted afterward. **The embeddings
  status stays `ready` while new documents are embedded,** so wait about five or six minutes
  after seeding before searching. Run `pass.ts --check` before and after.
- **GROQ can't compare objects:** `{} == {}` is `false` (D61).
- **A document's score moves with the size of the search's scope:** up to 0.081 between a
  search over 1,500 and one over 199 (D64), where narrowing within 200 moved it 0.003 to 0.0097.
  AutoTag's searches all cover 200 or fewer now, so the scores it compares are alike.
- **`pass.ts --check`** (`pnpm --filter studio exec sanity exec fixtures/auto-tag-corpus/pass.ts
  --with-user-token -- --check`) stays the no-search integration check after any engine change:
  0 searches, 73 of 73 articles.
- **Check commit messages, and let the check stop the commit:** `grep -nE '^[A-Za-z0-9-]+: '`
  (commitlint reads such lines as footers) and no body line over 100 characters, then
  `git commit -F <file>`. In session 5 the check flagged a line starting `removed:` and the
  commit went ahead anyway in the same command; it had to be amended.
- **zsh expands unquoted globs:** quote `grep --include='*.ts'`.
- **Never spread a collection into a call** (D57): use a loop.

## What's next, in order

### 1. Saving partial runs (next)

**The problem (D64):** a run writes its records only once every search has finished (D24, D57).
A long run, minutes at scale, stopped near its end by a cancel, a failure or a closed tab loses
every search it paid for.

**Andy approved the approach (2026-12-18): search round by round.** Today a run sends each
concept's groups in turn. Instead, send group 1 for every concept, then group 2 for every
concept, and so on. When a round finishes, its 199 documents have been scored by every concept:
a complete slice, so their best 12 are exact and their scores can be saved for good. A stopped
run's next refresh then needs no resume logic: the documents of unfinished rounds have no current
scores, so `planRun` already finds them stale, and D65's narrowed path scores just them, for
about what the rest of the pass would have cost.

**The choices, as recommended. Andy approved the approach, not each one, so confirm the first
two before building:**

1. **Round by round,** for a full pass, a changed concept and the narrowed path.
2. **Two pieces:** first the order and a partial assembly (offline-proven), then saving during
   the run and the messages. **Confirm.**
3. **Save every ~200 searches,** about a minute (D64: about 0.27 s a search). A stopped run loses
   at most that. Runs under ~200 searches write once at the end, as now.
4. **Saves append only the new rounds' scores** (patches, as `markWrite` uses), rather than
   rewriting whole records each time: at 10,000 documents, about 100 MB written over a run against
   about 20 MB. The final write at completion stays as it is. Appends leave `scores` out of
   document order until then; check nothing relies on it. **Confirm.**
5. **A stopped first pass calibrates from the rounds it finished:** a sample of documents, which
   D37 found stable, held like any calibration. Without it, the next refresh starts over. D63
   already makes `calibrate` leave out unscored pairs and count only scored documents.
6. **A concept whose text changed is saved only when all its rounds finish.** A record answers
   one query (`queryFingerprint`), so its new scores can't sit beside the old ones, and marking it
   current part-way would leave the documents of unfinished rounds without its score for good
   (they stay kept by other records, so they aren't stale). A stopped run searches it again, one
   search per 199 documents.
7. **Not saved mid-run:** the shortlist path (a handful of searches) and floors (D50: measured
   when a full pass completes; until then the calibration's minimums stand in).
8. **`lastRun`** is updated at each save with the searches spent so far.
9. **Messages,** drafted in `notices-and-alerts.md`: a canceled or failed run says what was kept
   ("N searches' scores were saved; the next refresh picks up the rest"), and the long-run
   messages change from "closing the tab saves nothing" to "keeps everything up to the last
   minute or so".

**Tests to pin, offline against the cap:** a run stopped after k rounds, then the next plan's
narrowed path, ends with the same tags as one unstopped run; a stopped first pass leaves a
calibration from its finished rounds; a changed concept is written only when complete.

### 2. The panel, from Andy's Figma

The engine now raises far more than the panel shows. Read the frames again rather than trusting
quoted copy, and take message wording from `notices-and-alerts.md`:

- The refresh cost card and modal (D46), with **a time estimate** and that the user can work
  elsewhere in Studio but must keep the tab open (D64, Andy).
- The run's progress, held above the panel (D25).
- Documents not scored (D63), field warnings (D60), recalibration advice including `model`
  (D59), and "this level would now give different thresholds" (D51).
- Left from D47 and D48: document titles in the Staging Preview, each opening its document in a
  pane to the right (this changes the run-documents query); concept names on hover; step 1's
  "max N tags" from `fieldCap`.
- The rest of D46's panel: Concept Matches, Matching Behavior, Document Staging, the tooltips,
  and the drafts path's undo and publish controls (D55).

### 3. Later

The New release dialog with release metadata; the waiting-for-embeddings countdown (the status
stays `ready` while documents embed, D62, so it can't drive one); Health signals, including
concepts with no matches; the renames ("Auto Tag" to "AutoTag", sticky and excluded to pinned and
blocked); and sending a few searches at once, since a 936-search pass takes about four minutes
one at a time (D24).

## Open questions to carry

- **The max's cap:** 6 or 8 (D46). D58 keeps 12 per branch, so nothing waits on it.
- **The floors:** 8% and 20% are first guesses (D41, D50).
- **Two Studios running different schemes over a shared concept at once** (D39, with D30's lock).
- **A drafts round waits until the last is settled** (D56). Watch whether it chafes in use.
- **A branch filter changed after a run** leaves its field short until its documents are scored
  again (D58, parked): recording each field's branch in `lastRun` would let a plan search the new
  branch's members.
- **Shared concepts and the model check** (D59): one scheme's run can hide a model change from
  another scheme that shares the concept.
- **`documents::semanticSimilarity()`,** new in Sanity on 2026-12-16, scores against a
  document's stored embedding. Not cheaper for tagging (D64), but worth knowing for related
  content.

## Start by

Confirm the branch, #269's state and the gate. Read the above. Confirm choices 2 and 4 with
Andy. Then build the first piece of saving partial runs, the round-by-round order and the
partial assembly, proven offline against the cap, and stop for Andy.
