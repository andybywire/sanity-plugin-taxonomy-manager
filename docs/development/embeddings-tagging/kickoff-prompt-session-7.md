# AutoTag kickoff, session 7

*Written 2026-12-18, at the end of session 6.*

You're continuing **AutoTag**: tagging with Sanity's dataset embeddings, built into this plugin.
Sessions 1–5 made the decisions D0–D65 and built the engine. Session 6 finished saving partial
runs, built the panel's top three sections from Andy's Figma, and fixed what Andy's first real
runs on `dev` turned up:

| | What | Issue |
|---|---|---|
| D66 | Searches go round by round; `roundsWrite` works out what a partial save writes | #283 |
| D67 | The run holder saves every ~200 searches, at a stop, and before its whole write | #284 |
| D68 | Panel A1: Getting Started, its setup checklist, the first run's cost and progress | #285 |
| D69 | Panel A2: 1. Match, its three tiles, the advised cost card, Recalibrate's confirmation | #286 |
| D70 | Fix: a run that fails says why (`UnmatchedRunError`) | #287 |
| D71 | Panel B: 2. Tune, from `storedOutcome` while a refresh waits; max 8; the chart | #288 |
| D72 | Andy's review: the cost card holds its place while a plan is remade; Tune tightened | #286, #288 |
| D73 | Published concepts only, with a note and a confirmation before any run that leaves some | #289 |
| D74 | **The projection must name the tagged types and the concepts; D19 superseded** | #290 |

**D74 is the one to understand first.** Andy's first runs on `dev`'s Subjects scheme failed with
nothing to calibrate from. Three searches showed why: `dev`'s projection names only `skosConcept`,
and its articles score 0, in the `published` and `drafts` perspectives alike, as Sanity's docs say
of a type a projection leaves out. D19 had measured the opposite on `autotag`, so a left-out type
only warned. Now a tagged type or the concepts left out stop a run, with a required line on the
setup checklist. The panel's `drafts` perspective is not a problem: concepts score there.

## Before anything else

- **The branch:** `test/270-draft-staging`, 49 commits on `origin/feat/embeddings-tagging`
  (D53 onward). **None of it is pushed.** Keep building there. The batch PR from it waits on Andy
  saying where the batch ends: ask.
- **Andy has an uncommitted edit to `studio/schemaTypes.tsx`** (AutoTag on `dev`'s Subjects
  field). Leave it alone, and out of every commit.
- **D74 is confirmed on `dev`:** Andy added `article` to `dev`'s projection with the CLI command in
  the best-practices notes, and the first run on Subjects worked. He had to reload the Studio
  before the panel showed the new projection: piece 1 below.
- **Confirm the gate is green:** `pnpm test && pnpm typecheck && pnpm build && pnpm lint`. At the
  end of session 6 it was 103 files and 1,467 tests. From `studio/`, typecheck with
  `../node_modules/.bin/tsc --noEmit -p .`; `pnpm --filter studio build` is the headless
  integration check, and worth running for every panel piece.
- **`pass.ts --check` didn't compare tags at the end of session 6:** `autotag` has a draft edit
  of "Stories Older Than the Shoreline" (21:47 UTC, 2026-12-18) from Andy's eyeballing, so its plan
  holds one edited article. Ask Andy before discarding it.

## Read first, in this order

1. **`CLAUDE.md`.**
2. **`docs/development/embeddings-tagging/session-1-decisions.md`:** the answers table, then D66
   to D74 in full, then D46, D47 and D48 again for C1. Earlier entries as a question needs them.
3. **`notices-and-alerts.md` and `best-practices-notes.md`, same folder:** message wording lives in
   the first, not in Figma; update both in each piece's `docs:` commit.
4. **The code C1 changes:**
   - `components/autoTag/AutoTagPanel.tsx`: the layout (Getting Started, 1. Match, 2. Tune, then
     the old field rows).
   - `components/autoTag/SelectDocuments.tsx`: the old step 1 rows C1 replaces, with their
     selection, per-type messages and limits.
   - `hooks/useAutoTagPanel.tsx`: the selection (`toggleField`, `toggleType`, `typeState`,
     `isSelected`), and `tune`: one selection, its `overview`, settings, thresholds.
   - `core/autoTag/overview.ts`: `overviewOf`, whose `FieldSummary` holds each field's cap, part
     totals and averages (the single-line bar, removed left of 0), changed, empty and rows.
   - `components/autoTag/TuneSection.tsx` and `TagsPerDocumentChart.tsx`: the chart conventions
     to reuse.
5. **The design, in Figma:** file `oj9UKChycjNovpdObXgB0J`. 3. Tag is the "Apply Tags" card in
   "Auto Tag — New Use, Happy Path 3" (`569:15054`), "4" (`574:15743`, after staging) and "5"
   (`578:16499`). Read the Figma notes in memory first.
6. **ADRs 0001, 0007 and 0008.**

## Ground rules

Unchanged:

- **This plugin and Andy's consulting site are separate projects.** Work only in this repo's dev
  Studio: project `zw90ihi2`, datasets `dev` and `autotag`.
- **Semantic searches cost money.** Say how many a step will spend, and wait for the go-ahead.
  Writes to `autotag` or `dev` need a go-ahead too.
- **Seams are Andy's to decide,** with your recommendation: the public API, configuration, record
  shapes, where things sit in Studio, and staging.
- **Measure, don't derive.** Visual checks are Andy's. American spellings.

**For each piece:** a sub-issue of #183 (`gh issue create --assignee @me`, then
`gh api -X POST repos/andybywire/sanity-plugin-taxonomy-manager/issues/183/sub_issues -F sub_issue_id=<id>`,
the issue's numeric `id`, not its number); built test-first, the gate green; a D-entry with an
answers-table row; two local commits, `docs:` then `feat:` (panel pieces, Andy's approval) or
`fix:`, each ending `Closes #N`; not pushed. Then stop for Andy's review, with eyeball steps.
Surface design choices before code.

Learned in session 6:

- **Figma:** `create_session` first; load `skill://figma/figma-design-to-code/SKILL.md` before
  `get_design_context`. `get_metadata` on a whole page overflows: it's saved to a file, so parse
  the direct children by indentation. Screenshots come as URLs: `curl` them into the scratchpad
  and Read them. Some of Figma's content is placeholder: Tune's chart was a pasted image, and its
  description repeated 1. Match's. Ask, or propose.
- **Measure the theme rather than guess** (`buildTheme()` from `@sanity/ui/theme`, run from a
  throwaway `.mjs` in the repo root, deleted after). Figma's colors have matched the theme every
  time: the primary tone's `#f5f8ff` / `#d2dfff`, the primary badge's `#e5edff`, the bleed primary
  button's `#2927aa`. A `tone="primary"` card turns muted text purple, so Getting Started keeps the
  default tone and takes only the primary background and border (`usePrimaryOutline`).
- **Charts follow the `dataviz` skill:** read it first, and run its validator. Gains `#2A78D6` and
  Loses `#fa6412` pass in light and on Studio's dark `#13141b`; the theme's dark-mode steps don't.
  3. Tag's bars (Kept, New strong, New good, New next best, Removed) need a sequential blue ramp
  for strength, validated the same way, and Removed in the same orange.
- **The commit hook runs prettier,** which reflows code: a script editing by exact text fails after
  a commit. Read the current text first.
- **DOM tests:** a test port must hand out the same function on every render (a new one each
  render loops the status read). Text that appears twice makes `findByText` print the whole DOM on
  each retry and time out: find the duplicate. Tooltip text is in the DOM before any hover.
- **Reads without the Sanity MCP:** a throwaway `sanity exec` script in `studio/`, run with
  `--with-user-token`, deleted after. The MCP disconnected late in session 6.
- **Check commit messages, and let the check stop the commit:** no body line starting `word: `,
  none over 100 characters, `git commit -F`. It caught one in session 6.

## Andy's preferences, from session 6

- **Published concepts only,** as the field input offers only published concepts (D73).
- **Confirm before a run that leaves something out,** in one dialog, never two stacked.
- **No layout shift:** a card holds its place, dimmed, while what it shows is remade (D72).
- **The controls and their effect on one 14-inch screen** (D72).

## What's next, in order

### 1. The setup re-check (first, small)

**The problem (Andy, 2026-12-18):** after changing `dev`'s projection with the CLI, the panel kept
showing the old setup until he reloaded the Studio. The embeddings settings are read once per
Studio load, by the run holder (D25, `useEmbeddingsSettings`), and the projection's coverage once
too (`useTypeCoverage`); the rest of the status is read when the panel opens and after each run
(D29), and `useAutoTagStatus`'s `refresh()` has no caller.

**Recommended in session 6, for Andy to confirm:**

- **Read the settings and the coverage again whenever the panel opens:** two ordinary requests,
  no search. Leaving the tab and coming back is then enough.
- **While a required setup line is unticked, read them again when the browser tab regains
  focus:** the user switches to a terminal, runs the CLI, comes back, and the checklist updates.
- **Optionally, a small "Check again" link** under the checklist while something required is
  unticked. Andy didn't rule on it.
- **The limit to say, not solve:** the status reads `ready` while documents are still being
  embedded (D62), so a re-read can tick the projection line before the documents are in the
  index. The best-practices notes' `--wait` covers it.

These reads go through the data port (ADR 0001), as the others do; no listeners (D29).

### 2. C1: 3. Tag's rows and bars

Replace the old field rows (`SelectDocuments`) with 3. Tag, from the "Apply Tags" frames:

- **The heading and description:** "3. Tag", "Staging tag matches will add them to the documents
  selected above in a staging release. You will be able to review each staged document before any
  change is made to your content." Read the frames again: copy moves.
- **A legend:** Kept, New strong, New good, New next best, Removed.
- **A row per type,** with its checkbox, its name in bold, its field ("Field: Themes · max 6
  tags", the max from `fieldCap`, left from D47 and D48), its document count, and a status icon
  with a tooltip. A type with several fields is "Post 3 Fields", its checkbox mixed when only some
  are chosen, each field a row of its own. A field AutoTag can't write is disabled.
- **A chosen field shows its single-line bar** (`FieldSummary.averages`, removed left of 0, an
  axis to the cap), and below it "{average} average · {n} new · {n} removed" and "{changed} of
  {documents} {type}s change · {empty} with no tags", with Preview (C2) to its right.
- **D47's rule stands:** what's chosen in 3. Tag never narrows 2. Tune's Tag overview; it decides
  only what's staged.
- **Messages move into the rows' status icons:** a type left out of the projection (D74's "Not
  embedded"), "Edited since the last refresh" (D46: those documents can't be tagged until
  refreshed, and `storedOutcome` leaves them out), field warnings (D60: `tags-embedded`,
  `branch-missing`, `branch-empty`), AutoTag off on a field.

**To propose before building:** the bar's construction to the dataviz rules and its colors; what
each status icon means and its priority, as 1. Match's tiles do (D69); how the per-type changes
box (`Changes since last matching run`) folds into the icons; and whether the Stage button arrives
here or with C3. Figma: "Stage changes to drafts" in Happy Path 3, "Stage selected documents" in 4
and 5, disabled with nothing chosen.

### 3. C2: the Staging Preview

`571:15474`: a row per document, its title opening the document in a pane to the right (D48:
this changes the run-documents query), its bar on the same axis, and concept names on hover.
Sorting, "changed only", and paging or virtualizing for large collections (D46).

### 4. C3: staging

Stage, then "Clear staged documents" and "Write staged documents" (D55's undo and publish for
drafts; the release path's own). **Open:** whether staging can use `storedOutcome`, the unchanged
documents only, while a refresh is pending (D71), and how a release-path staging reads in Figma.

### 5. Later

The New release dialog with release metadata; the waiting-for-embeddings countdown (the status
stays `ready` while documents embed, D62); Health signals, including concepts with no matches;
the renames ("Auto Tag" to "AutoTag", sticky and excluded to pinned and blocked); sending a few
searches at once (D24).

## Open questions to carry

- **Are drafts and release versions embedded?** About 4 searches would tell. It decides whether a
  release's view could evaluate the release's versions of concepts, as the field input offers them
  (D73), and whether an article with unpublished edits is scored on its published text while its
  fingerprint follows the draft.
- **Why `autotag`'s left-out types were embedded and `dev`'s weren't** (D74): perhaps documents
  written after embeddings were turned on. Republishing one `dev` article and one search would
  test it. The rule no longer depends on it.
- **The floors:** 8% and 20% are first guesses (D41, D50).
- **Two Studios running different schemes over a shared concept at once** (D39, with D30's lock).
- **A branch filter changed after a run** leaves its field short until its documents are scored
  again (D58, parked).
- **Shared concepts and the model check** (D59).

## Start by

Confirm the branch and the gate. Read the above. Confirm piece 1's choices with Andy, build it,
and stop for his review. Then read the "Apply Tags" frames, propose C1's choices, and stop for
Andy before code.
