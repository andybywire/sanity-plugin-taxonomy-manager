# AutoTag kickoff, session 9

*Written 2026-12-20, at the end of session 8.*

You're continuing **AutoTag**: tagging with Sanity's dataset embeddings, built into this plugin.
Sessions 1–7 made the decisions D0–D81 and built the engine, the panel's first three sections and
3. Tag's rows. Session 8 built the rest of 3. Tag: the Staging Preview and staging itself.

| | What | Issue |
|---|---|---|
| D82 | **C2: the Staging Preview**, inline under a field's bar; `RunDocument.createdAt`/`updatedAt` and `AutoTagStatus.conceptNames` | #297 |
| D83, D84 | Andy's reviews of C2: the close icon hugs its icon; documents left with no tags listed after the rest; a row's concepts on keyboard focus; the Preview button's tooltip; Escape closes the Preview from its own pane | #297 |
| D85 | **C3a: Filter and sort, and staging a batch**; `core/autoTag/batch` (`planStaging`, shared by the button's count and the run holder); no staging while a refresh waits; a type that publishes on edit refused under drafts (`canStage`) | #298 |
| D86, D87 | Andy's reviews of C3a: labels on one line, Selects sized by a box, batch sizes from 10 largest first, Figma's spacing | #298 |
| D88 | **C3b: Tagged drafts, Publish and Discard**; `DraftedRecord.eligible`; the panel plans again after staging, publishing and discarding | #299 |
| D89 | Andy's review of C3b: the drafts watched live (`useWatchDraftRevisions`, a port member); a line explaining a draft that was there before AutoTag | #299 |
| D90 | **C3c: a staged release**, Clear staged documents and Open release; `stagingWaits` | #300 |

**C3 is complete.** Next is Andy's review of C3c, then the batch's last items and its PR.

## Before anything else

- **The branch:** `feat/295-tag-rows`, cut from `feat/embeddings-tagging` after #292 merged. 31
  commits before this kickoff, 18 of them from session 8; **none of it is pushed.** The batch is
  C1 to C3 and the small items below; ask Andy where it ends before opening its PR.
- **Andy has an uncommitted edit to `studio/schemaTypes.tsx`** (AutoTag on `dev`'s Subjects
  field). Leave it alone, and out of every commit. Session 8 staged by naming files, never `git
  add -A`; run `git diff --cached --name-only` before every commit.
- **Andy's weekly usage was at 90%** when session 8 ended, resetting 2026-12-23. Check
  `get_usage` at the start, say what each piece will cost, and keep pieces small.
- **`autotag` holds an embedding-model change** (D59): after D80's projection change, 30 of 36
  concepts' scores against their own documents moved, by a median of 0.053. The panel advises
  Recalibrate, a full pass of 36 searches: Andy's call. `pass.ts --check` plans 0 searches but
  matches the Dec 7 evidence on 0 of 73 articles; it's a regression check again only once its
  evidence is re-baselined from stored scores (0 searches, a flag to add to `pass.ts`), after any
  recalibration. Notes in `best-practices-notes.md` and D82.
- **`autotag` may have AutoTag drafts waiting** from Andy's review of C3b (10 staged; two edited;
  "Tracing a Looted Temple Statue" had a draft before). Read the scheme record's `drafted` before
  assuming staging is open; Discard is Andy's to click.
- **Confirm the gate is green:** `pnpm test && pnpm typecheck && pnpm build && pnpm lint`: 107
  files and 1,603 tests at the end of session 8. Typecheck the Studio with
  `./node_modules/.bin/tsc --noEmit -p studio`; `pnpm --filter studio build` is the headless
  integration check.
- **`main` has #294's fix, which `feat/embeddings-tagging` doesn't.** Merging `main` into the
  feature branch is Andy's call; ask when the batch PR is near.

## Read first, in this order

1. **`CLAUDE.md`.**
2. **`docs/development/embeddings-tagging/session-1-decisions.md`:** the answers table, then D82
   to D90 in full. D76 is the staging design they build on; earlier entries as a question needs
   them.
3. **`notices-and-alerts.md` and `best-practices-notes.md`, same folder:** message wording lives
   in the first, not in Figma; update both in each piece's `docs:` commit.
4. **The code staging lives in:**
   - `core/autoTag/batch.ts`: sort orders, `batchSizes`, `planStaging`, labels, `releaseTitle`.
   - `core/autoTag/rounds.ts`: `taggedDrafts`, `taggedDraftsLine`, `priorDraftsNote`.
   - `core/autoTag/preview.ts` and `components/autoTag/StagingPreview.tsx` (with
     `useOpenDocument`, `useRowFill`, `useEscapeToClose`).
   - `components/autoTag/StageControls.tsx`, `TaggedDrafts.tsx`, `ReleaseActions.tsx`.
   - `components/SchemeRunProvider.tsx`: `apply` (the batch, `remaining`), `settleDrafts`,
     `clear`.
   - `hooks/useAutoTagPanel.tsx` (`staging`, `taggedDrafts`, `stagedRelease`, `stagingWaits`,
     the `settles` replan) and `hooks/useAutoTagStatus.tsx` (the live draft watch).
   - `test/FakeDataPort.ts`: keeps written `drafted` and `staged`, counts `runDocumentsReads`,
     and `editDraft` drives the live watch.
5. **The design, in Figma:** file `oj9UKChycjNovpdObXgB0J`, "Auto Tag — New Use, Happy Path 4"
   (`655:18523`). Read the Figma notes in memory first.

## Ground rules

Unchanged:

- **This plugin and Andy's consulting site are separate projects.** Work only in this repo's dev
  Studio: project `zw90ihi2`, datasets `dev` and `autotag`.
- **Semantic searches cost money.** Say how many a step will spend, and wait for the go-ahead.
  Writes to `autotag` or `dev` need a go-ahead too.
- **Seams are Andy's to decide,** with your recommendation: the public API, configuration, record
  shapes, where things sit in Studio, and staging.
- **Measure, don't derive.** Visual checks are Andy's. American spellings. In docs, name Andy
  rather than using a pronoun.

**For each piece:** a sub-issue of #183 (`gh issue create --assignee @me`, then
`gh api -X POST repos/andybywire/sanity-plugin-taxonomy-manager/issues/183/sub_issues -F sub_issue_id=<id>`);
built test-first, the gate green; a D-entry with an answers-table row; two local commits, `docs:`
then `feat:` or `fix:`, the code commit ending `Closes #N`; not pushed. Then stop for Andy's
review, with eyeball steps. Surface design choices before code.

Learned in session 8:

- **Write the DOM tests before the component.** Session 8 slipped in C2 and C3b and covered it by
  breaking each behavior on purpose to see its test fail. Do that check whenever tests come after.
- **A Studio fake must hand out one object per render** (`usePerspective`'s stack, the preview
  store): `ConceptUseRow` subscribes in an effect keyed on them, and a fresh one each render that
  answers at once loops forever.
- **`@sanity/ui`'s Popover hides itself in jsdom,** with no layout to place it. Draw its content
  only while open and test by presence. Tooltip content is in the DOM ahead of time, hidden.
- **Size a `@sanity/ui` Select with a box around it.** A width on the Select reaches only its inner
  `<select>`, and its caret drifts to the row's end.
- **A document-level listener runs after React's handlers,** so `preventDefault` in a React
  handler marks the native event handled (Escape: a row's concepts close before the Preview).
- **Edits in the next pane aren't a tab focus.** Anything that must follow them is watched live.
- **`zsh` and `cd`:** use absolute paths; a `cd` into a subfolder moves the session's directory.

## Andy's preferences, from session 8

- **The Preview stays as it is;** Filter and sort decides only what's staged.
- **Studio's own components,** sized and spaced to Figma's measurements, not rebuilt.
- **Keep the pane short and calm:** controls close to what they close, one Preview at a time,
  labels on one line, quiet notes only when something differs.
- **Accessibility in every piece:** keyboard reach, screen-reader descriptions, focus that never
  gets lost, axe.

## What's next, in order

### 1. Andy's review of C3c (D90)

Release mode can't run in these Studios, which stage to drafts: the review is D90 and its tests.
**"Open release" links to `{basePath}/releases/{name}`, built to Studio's route and unverified.**
The Clear dialog's wording is a draft in `notices-and-alerts.md`.

### 2. The AutoTag branch's remaining `uri` calls to `url`

From session 8's kickoff, unchanged: in `seams/StudioDataAdapter.ts`, the embeddings settings
read, `/features`, and two actions calls; their assertions in `StudioDataAdapter.autoTag.test.tsx`;
and the fixture scripts `pass.ts`, `scale-probe.ts` and `stage-check.ts`. Every Studio in the peer
range accepts `url`. After `main` is merged in, the concept-plan call is fixed too, and that test
file's header comment calling the other test's client "an empty object" is out of date.

### 3. The batch PR

Ask Andy where the batch ends and whether to merge `main` into `feat/embeddings-tagging` first.
Then a PR from `feat/295-tag-rows` into `feat/embeddings-tagging`, carrying each `Closes #N`
(#288, #295, #296, #297, #298, #299, #300). Pushing is Andy's.

### 4. Later

- **The New release dialog,** with release metadata, replacing D85's automatic title.
- **Recalibrate `autotag` and re-baseline `pass.ts --check`'s evidence** (Andy's call, 36
  searches, then 0).
- **Verify "Open release"** on a project with Content Releases.
- **Tune the Staging Preview's height,** five rows at a derived 49px each.
- From earlier: the waiting-for-embeddings countdown (D62); Health signals, including concepts
  with no matches; the renames ("Auto Tag" to "AutoTag", sticky and excluded to pinned and
  blocked); sending a few searches at once (D24).

## Open questions to carry

- **Did re-embedding or a model change move `autotag`'s scores?** Nothing measured tells them
  apart (D82).
- **Are drafts and release versions embedded?** About 4 searches would tell (D73).
- **Why `autotag`'s left-out types were embedded and `dev`'s weren't** (D74).
- **The floors:** 8% and 20% are first guesses (D41, D50).
- **Two Studios running different schemes over a shared concept at once** (D39, D30's lock).
- **A branch filter changed after a run** leaves its field short until scored again (D58).
- **Shared concepts and the model check** (D59).

## Start by

Check `get_usage`, confirm the branch and the gate, and read `autotag`'s scheme record for drafts
or a staged release. Read the above. Ask Andy how the C3c review went, then take the `uri` items
and the batch PR in that order.
