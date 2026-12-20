# AutoTag kickoff, session 8

*Written 2026-12-19, at the end of session 7.*

You're continuing **AutoTag**: tagging with Sanity's dataset embeddings, built into this plugin.
Sessions 1–6 made the decisions D0–D74 and built the engine and the panel's top three sections.
Session 7 merged that batch, designed staging in batches with Andy, and built 3. Tag:

| | What | Issue |
|---|---|---|
| D75 | The setup re-check: settings and coverage read again on open, after runs, and on tab focus while they stop a run | #291 |
| — | **Batch PR #292 merged** into `feat/embeddings-tagging` (D53–D75) | #292 |
| — | `client.request` sends `url`, not the deprecated `uri`, on `main` (6.5.2) | #293, PR #294 |
| D76 | **Staging in batches, and the drafts list:** Andy's design, built in C3 | — |
| D77 | **C1: 3. Tag's rows, bars and status icons;** `HelpTip`, axe in the DOM tests | #295 |
| D78, D79 | Andy's reviews: ten tags span a full row (`BAR_SPAN`); an icon only when a row has something to say; 2. Tune's info icons a size smaller | #295 |
| D80 | Posts and pages in the `autotag` corpus | #296 |
| D81 | A finished run leaves nothing changed (a stale warning); the chart's axes titled; its tick column 20px | #295, #288 |

**C2, the Staging Preview, is designed and approved below.** Build it first.

## Before anything else

- **The branch:** `feat/295-tag-rows`, cut from `feat/embeddings-tagging` after #292 merged. 13
  commits, this kickoff's included; **none of it is pushed.** Keep building there. This batch is
  C1 to C3 and the small items below; ask Andy where it ends before opening its PR.
- **Andy has an uncommitted edit to `studio/schemaTypes.tsx`** (AutoTag on `dev`'s Subjects
  field). Leave it alone, and out of every commit. When you change that file yourself, stage only
  your part: write HEAD's file plus your change to a scratch file, then
  `git update-index --cacheinfo 100644,$(git hash-object -w <file>),studio/schemaTypes.tsx`.
  Session 7 did this for D80.
- **`autotag` now has 5 posts and 3 pages** (D80). Andy named them in the projection, imported
  them with `--missing`, and refreshed matches from the panel. **Run `pass.ts --check`** (0
  searches; it reads articles only): expect 73 of 73. It hasn't run since the import.
- **Confirm the gate is green:** `pnpm test && pnpm typecheck && pnpm build && pnpm lint`. At the
  end of session 7 it was 105 files and 1,518 tests. From the root, typecheck the Studio with
  `./node_modules/.bin/tsc --noEmit -p studio`; `pnpm --filter studio build` is the headless
  integration check, worth running for every panel piece.
- **`main` has #294's fix, which `feat/embeddings-tagging` doesn't.** Merging `main` into the
  feature branch is Andy's call; ask when the batch PR is near.

## Read first, in this order

1. **`CLAUDE.md`.**
2. **`docs/development/embeddings-tagging/session-1-decisions.md`:** the answers table, then D76
   to D81 in full, then D46, D47 and D48 again for C2. Earlier entries as a question needs them.
3. **`notices-and-alerts.md` and `best-practices-notes.md`, same folder:** message wording lives
   in the first, not in Figma; update both in each piece's `docs:` commit. 3. Tag's status icons
   and the approved Filter and sort tooltips are there.
4. **The code C2 builds on:**
   - `components/autoTag/TagSection.tsx` and `FieldBar.tsx`: the rows, `StatusIcon`, the bar
     (pieces placed as a share of the row), its ticks, the summary and its hidden table.
   - `core/autoTag/tagRows.ts`: `BAR_SPAN`, `barScale`, `barSegments`, `barTicks`,
     `summaryLines`, `rowStatus`.
   - `core/autoTag/overview.ts`: `FieldSummary.rows`, each a `DocumentRow` (its concepts by part,
     and `changed`), in the order the run read them.
   - `components/autoTag/HelpTip.tsx`: the focusable tooltip trigger; `test/axe.ts`.
   - `views/ConceptUseView.tsx` and `views/ConceptUseRow.tsx`: a list of tagged documents, each
     drawn from Studio's preview store and opened in the pane to the right with
     `handleEditReference`. C2's rows reuse both.
   - `components/interactions/useSelectedStyle` and `core/activeConcept`: the selected row.
   - `core/autoTag/runQueries.ts` and `core/ports.ts` (`RunDocument`): the run's documents query,
     today `order(_id)`, with no dates.
   - `hooks/useAutoTagPanel.tsx`: `tune` (the overview), `changes`.
5. **The design, in Figma:** file `oj9UKChycjNovpdObXgB0J`. "Staging Preview" (`571:15474`); the
   Preview button beside the bar in "Auto Tag — New Use, Happy Path 3" (`555:10797`); the drafts
   list for C3 in `655:18523`. Read the Figma notes in memory first.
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
the issue's numeric `id`); built test-first, the gate green; a D-entry with an answers-table row;
two local commits, `docs:` then `feat:` (panel pieces) or `fix:`, the code commit ending
`Closes #N`; not pushed. Then stop for Andy's review, with eyeball steps, a keyboard and VoiceOver
pass among them. Surface design choices before code.

Learned in session 7:

- **`cd` into a subfolder moves the session's working directory.** Use absolute paths, or `cd` back
  to the root in the same command. It happened three times.
- **A `git rm` or `git mv` stays staged.** Run `git diff --cached --name-only` before every commit
  and stop on anything unexpected: C1's first `docs:` commit carried a deletion and had to be redone.
- **Tooltip content isn't reliably in the DOM for a trigger drawn after the panel's reads.**
  `HelpTip` gives its button a hidden description of its own; the test setup ignores `[hidden]` in
  text queries, so that description doesn't match `getByText` twice. Test a description with
  `toHaveAccessibleDescription`.
- **Run `axeViolations` on every new section** (`test/axe.ts`; contrast and landmarks are off).
- **A test fixture with no concepts finishes its plan free,** so nothing ever waits to search.
  For anything that needs a waiting plan, use scored records: `TagSection.test.tsx`'s "a field's
  bar" fixture, with new documents added.
- **`toFixed` rounds 2.65 down,** its binary value being just under: round to tenths first.
- **zsh expands `--include=*.ts` and fails when nothing matches;** quote it.
- **Check the context with `get_usage`.** Near 75% before a big piece, offer a kickoff.

## Andy's preferences, from session 7

- **Keep the pane short:** one Preview at a time; a scrolling field rather than a long list; the
  control that closes something stays near it.
- **No duplicated text:** a status icon shows only when its row has something of its own to say.
- **Secondary icons weigh less:** 2. Tune's info icons are a size smaller than 1. Match's.
- **Accessibility is part of every piece:** keyboard reach, screen-reader descriptions, axe.
- **Bars:** ten tags span a full row, and every bar keeps that scale (D79). He likes where they
  landed: keep their proportions and behavior.

## What's next, in order

### 1. C2: the Staging Preview (approved, Andy, 2026-12-19)

**What it is:** a field's documents as staging would change them, each with its own bar, opened
from 3. Tag. Record it as **D82**.

**Approved:**

- **Inline, under the field's bar.** The Preview button sits **to the right of the bar**, as in
  Figma's Happy Path 3, at **"size one"**: smaller than the panel's other buttons. Measure Figma's
  Preview button for its font size and padding. The bar gets narrower by the button and keeps its
  proportions and behavior otherwise.
- **Open, the Preview button becomes a close icon in place,** and the Preview sits directly under
  the bar. **The summary lines move below the Preview,** so the close icon stays beside the bar.
  No header of its own: the row above already names the type and field, and the section has the
  legend.
- **One Preview at a time:** opening another closes the first.
- **A scrolling field, five rows tall,** not "Show more" (its height to tune later). It's a preview:
  less convenient than the drafts list is fine.
- **Changed documents only,** the ones staging would give or take tags from. No toggle.
- **Each row:** the document's title with its type's icon, from Studio's preview store, as
  `ConceptUseRow` draws it; a click opens the document in the pane to the right
  (`handleEditReference`, as `ConceptUseView`), and the open row is highlighted. Beside it, the
  document's bar on one scale shared by the Preview's rows (removed left of 0, every tick, 3. Tag's
  ramp). Hovering a segment lists its concepts by name.
- **Titles from the preview store, dates from the run's query.** This refines D76, which put titles
  in the query too: each type sets its own preview title, and not every type has a `title`. Sorting
  must see every document, so `_createdAt` and `_updatedAt` join the run's documents query and
  `RunDocument` (a seam change: name it in D82). No searches.
- **Order: newest first,** C3's default batch order. C3's Filter and sort will drive it and mark
  where the batch ends.
- **Concept names:** the status already reads the scheme's concepts; expose a map of their names.
- **Accessibility:** rows reachable by keyboard, within the scrolling field too; each row's numbers
  available to screen readers; axe on the open Preview.

**To confirm at the start:**

- **Documents left with no tags that didn't change** count in the summary's "with no tags" but
  aren't in the Preview, so they can't be found there. Claude recommended leaving them out of C2;
  Andy hadn't ruled when session 7 ended.
- **"Size one":** Figma's Preview button decides it, measured.

### 2. C3: staging (D76)

Filter and sort (sort order, "Untagged documents only", batch size; tooltips approved in
`notices-and-alerts.md`); "Create {n} draft documents", or "Add {n} documents to a release" where
releases are supported; the Tagged drafts list (drafts only; Studio's array-list style, four rows
and "Show all {n} items", rebuilt since `ArrayItemsToggle` isn't exported); "Discard draft
documents" and "Publish {n} documents", each confirmed; the rows and Filter and sort disabled while
drafts wait; the Preview following the sort and marking the batch's end. **Open:** whether a
type that publishes on edit loses its checkbox where staging goes to drafts (D77 left it a
warning); whether staging can use `storedOutcome` while a refresh waits (D71).

### 3. Also in this batch

- **The AutoTag branch's remaining `uri` calls** to `url` (#293's finding; every Studio in the peer
  range accepts it): in `seams/StudioDataAdapter.ts`, the embeddings settings read, `/features`, and
  two actions calls; their assertions in `StudioDataAdapter.autoTag.test.tsx`; and the fixture
  scripts `pass.ts`, `scale-probe.ts` and `stage-check.ts`. After `main` is merged in, the
  concept-plan call is fixed too, and `StudioDataAdapter.autoTag.test.tsx`'s header comment calling
  the other test's client "an empty object" is out of date.

### 4. Later

The New release dialog with release metadata; the waiting-for-embeddings countdown (the status
stays `ready` while documents embed, D62); Health signals, including concepts with no matches; the
renames ("Auto Tag" to "AutoTag", sticky and excluded to pinned and blocked); sending a few
searches at once (D24).

## Open questions to carry

- **Are drafts and release versions embedded?** About 4 searches would tell (D73).
- **Why `autotag`'s left-out types were embedded and `dev`'s weren't** (D74).
- **The floors:** 8% and 20% are first guesses (D41, D50).
- **Two Studios running different schemes over a shared concept at once** (D39, D30's lock).
- **A branch filter changed after a run** leaves its field short until scored again (D58).
- **Shared concepts and the model check** (D59).
- **A nested field's bar is narrower by its indent,** so its zero sits right of the other rows'
  (D78, accepted by Andy).

## Start by

Confirm the branch and the gate, and run `pass.ts --check`. Read the above. Confirm C2's two open
items with Andy, then build C2 and stop for his review.
