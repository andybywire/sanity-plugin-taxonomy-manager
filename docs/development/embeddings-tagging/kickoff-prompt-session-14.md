# AutoTag kickoff, session 14

*Written 2026-12-24, at the end of session 13.*

You're continuing **AutoTag**: tagging with Sanity's dataset embeddings, built into this plugin. The
**document search UI** (#304) works end to end. What's left of it is **piece 3, what stops a search**, then
**"Needs review"** (#305), then its PR. Read **D98** and **D99** first, then "A document's search" in
`notices-and-alerts.md`. Session 9's kickoff still holds for the ground rules.

## 1. State

- **The branch:** `feat/304-document-search`, cut from `feat/embeddings-tagging`. **Nothing on it is
  pushed.** Commit each piece locally; push and open the PR only when Andy asks.
- **Andy's uncommitted edit to `studio/schemaTypes.tsx`** stays out of every commit. Stage by naming
  files, and check `git diff --cached --name-only`.
- **The gate:** 126 files, 1,838 tests. The two shards run side by side in about 25 seconds
  (`pnpm vitest run --shard=1/2` and `2/2`); then typecheck, lint, build and the Studio's build
  together. Not all at once: beside the builds, the panel's first tests time out.
- **Semantic searches are billed.** Spend none without Andy's go-ahead. Ordinary queries are free.

## 2. Built in session 13

| Part | What |
|---|---|
| `core/autoTag/documentFooter` | Every state the footer has, in words. Piece 3 extends it |
| `components/autoTag/DocumentSearchFooter` | Draws it. `Line` has the icon that details will open from |
| `components/autoTag/DocumentSearch` | One search around the open dialog, for the footer and the tree |
| `core/autoTag/matchChips`, `interactions/MatchChip` | The chips, with their own colors on a selected row |
| `core/autoTag/storedMatches` | A document's matches from saved scores, so most cost nothing (D99) |
| `core/autoTag/shortlist` | At most 8 concepts to refine a document, stopping after 3 misses |
| `components/autoTag/studioButton` | The size of every AutoTag text button: Studio's own, 25px |

**On screen, refining is "Rank matches"** (Andy). The code and the decisions still say refine.

**An undone edit was a trap:** refining a document leaves other concepts' scores of its older text, and they
passed for current when the edit was taken back. `leftoverClear` and `scoredTexts` settle it.

## 3. Next: piece 3, what stops a search

The wording is settled, in `notices-and-alerts.md`, "What stops a search". Tests first, then stop for
Andy's review with steps to check in Studio.

1. **Rank's line when the countdown ends:** "Rank matches based on dataset embeddings for more detailed
   recommendations. Uses {queries}". The countdown keeps its line. A small first change.
2. **No text, and no concepts.** `action.blocked` has both. A field whose branch has no concepts isn't
   told apart yet: a search is offered. The no-text line names the content fields by their schema titles.
3. **Not available.** Only a scheme that couldn't be read is, today. Add embeddings off, embeddings in
   error, and a projection that leaves out the document's type or the concepts. `DocumentWatch` already
   reads the type's coverage, and `readiness` has the rules: with no projection nothing is left out, and
   settings that can't be read don't stop a search (D17). Matches still current say so instead.
4. **A failed search:** the hook returns `error`. The button stays, to try again.
5. **Matches not saved:** the hook returns `saveError`. Two messages, by cause:
   - **The role can't write the records.** Check first how Sanity reports it, and whether Studio can say
     beforehand. It comes from the docs, not from trying it as a Contributor.
   - **Anything else,** with **Save matches**: `refined.result.mutations` are still held, so it writes them
     again with no search. `DocumentMatchProvider` needs a way to do that.
6. **Details,** in `DetailsPopover`, for 3, 4 and 5. Escape has to close the box and not the dialog: check it.

## 4. Then: "Needs review" (#305), in this PR

A yellow chip on a found match that refining scored low, or couldn't score. Both tooltips are worded, and
the colors are in session 13's kickoff. **Ask Andy first:**

- **How the tooltip shows.** The chip is inside the row's button, which has a tooltip of its own.
- **Whether it lasts.** What was found isn't saved, only scores, so the chip would go on a reload.
- **What of a found match refining never reached,** having stopped after 3 misses? It has no score.

`scores` and `leftOut` come from this session's refining alone, not from saved scores.

## 5. The PR

One PR for the whole branch, into `feat/embeddings-tagging`, when Andy asks: merge commit, `Closes #304`
and `Closes #305` in its body. The issues stay open until the feature reaches `main`.

## 6. Later

- **#312:** the scheme page's cost card when Recalibrate is checked, and tiles that shift as counts change.
- **Pin and Block (#306).** Before AutoTag ships: the docs pages (#309) and agent prompts (#310).
- **The retest:** Dendrochronology, Migration, Museums and Warfare have only labels, on purpose. Give them
  definitions and measure again; `evidence/match-probe.json` is the before.
- **Unmeasured:** whether release versions are embedded, and opening the dialog on a large scheme, which
  reads every concept's record.

## Worth knowing

- **To see it without Studio or searches:** a scratch Vite page on fake data. The memory note on the panel
  harness says where session 13's is: copy it to your scratchpad, correct the paths in
  `vite.config.mjs`, link `node_modules`, and start it through a temporary entry in
  `.claude/launch.json`. Restore that file and remove the link after. `?scored`, `?edited`, `?weak`,
  `?static`, `?panel` and `?dark` choose the state.
- **Figma:** file `oj9UKChycjNovpdObXgB0J`; `742:16112` is the dialog, `726:12464` the scheme page. Andy edits
  it as he reviews, so read it again before each piece. Notices are the exception: their wording lives in
  `notices-and-alerts.md`.
- **Andy reviews on real data, and finds what tests don't.** When he reports something odd, look at the
  stored records with an ordinary query before explaining it.

## Start by

Check `get_usage`, the branch and the gate. Read D98 and D99, then the settled wording. Build piece 3,
tests first, and stop for review.
