# AutoTag kickoff, session 11

*Written 2026-12-22, at the end of session 10.*

You're continuing **AutoTag**: tagging with Sanity's dataset embeddings, built into this plugin.
Session 10 fixed the forced refresh (D94 in `session-1-decisions.md`), and Andy has reviewed it.
Session 9's kickoff still holds for the ground rules, the code map and Andy's preferences; this one
says what changed and what's next.

## 1. State

- **The branch:** `feat/295-tag-rows`, nothing pushed. Run
  `git log origin/feat/embeddings-tagging..` for the batch: 44 commits with this one.
- **Andy's uncommitted edit to `studio/schemaTypes.tsx`** stays out of every commit. Stage by naming
  files, and check `git diff --cached --name-only`.
- **The gate:** 107 files, 1,635 tests. Run its parts at the same time, in one command.
- **Weekly usage** was at 93% when last read, resetting 2026-12-23 04:00 UTC. Andy wants no paid
  usage: check `get_usage` before each piece.

## 2. Changed in session 10 (D94)

- **A refresh never holds staging back.** Edited documents and concepts keep their last scores; new
  ones are left out until a refresh; 1. Match says "Matches are stale" and counts both. Whether to
  refresh is always the user's to decide.
- **Document types opening unchecked** is fixed: Studio draws the view before the scheme document
  loads, and the panel took "no fields" as the choice. Reproduced in a test only. Andy is watching
  whether types still uncheck between batches; if they do, there's a second cause.

## 3. First: the remaining `uri` calls to `url`

Sanity's client warns that `uri` will be removed. Every Studio in the peer range accepts `url`
(session 9's kickoff). No searches, and no writes to a dataset.

- **`src/seams/StudioDataAdapter.ts`:** the embeddings settings read (469), `/features` (529), and
  two actions calls (751, 1036). **Leave the one at 447,** in `useApplyConceptPlan`: `main` has
  already fixed it, so it comes with the merge.
- **`src/seams/StudioDataAdapter.autoTag.test.tsx`:** the assertions at 47, 79, 367, 663, 689 and 696.
  Change these first, and see them fail.
- **`studio/fixtures/auto-tag-corpus/`:** `pass.ts` (316), `scale-probe.ts` (75, 165) and
  `stage-check.ts` (57, 87). Outside the gate: `pass.ts --check` spends no search and exercises its
  one. `stage-check.ts` posts actions, so don't run it without Andy's go-ahead.

## 4. Then: the batch PR

From `feat/295-tag-rows` into `feat/embeddings-tagging`, carrying each `Closes #N`: #288, #295, #296,
#297, #298, #299, #300. Check that list against the commits.

- **Ask Andy first** where the batch ends, and whether to merge `main` into the feature branch before
  it: `main` is 3 commits ahead. An earlier trial merge conflicted only in
  `StudioDataAdapter.test.tsx`. After it, the header comment in `StudioDataAdapter.autoTag.test.tsx`
  calling the other test's client "an empty object" is out of date.
- **Pushing and opening the PR** wait for Andy's go-ahead.

## 5. Later

- **C3c's leftovers:** the Clear staged release dialog's wording is a draft, and "Open release" has
  never been followed in a real Studio.
- **Scoring one document from its input, and one concept from its own AutoTag pane** (Andy's plans).
  D94 says what each needs recorded.
- Session 9's kickoff lists the rest, with the open questions.

## Start by

Check `get_usage`, the branch and the gate. Read D94. Then do section 3, and stop for Andy's review.
