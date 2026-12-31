# AutoTag kickoff, session 3

*Written 2026-12-12, at the end of session 2.*

You're continuing **AutoTag**: tagging with Sanity's dataset embeddings, built into this plugin.
Session 1 made the decisions (D0–D30) and built the engine with no UI. Session 2 built:

- D30's six engine changes (D31–D36);
- a recalibration signal (D37);
- the panel's first piece: the AutoTag view, step 1, and a header shared with the Editor tab
  (D38);
- capacity notes for large collections (`capacity.md`).

This session builds three more engine pieces Andy decided at the end of session 2, then goes on to
step 2 of the panel.

**The feature is "AutoTag", one word, in the UI** (Andy). Code identifiers and older docs still say
"Auto Tag"; a rename is a separate chore.

## Before anything else

- **The branch is `feat/embeddings-tagging`.** Check you're on it. Its last merge was #250
  (`34556ec`), then one local `docs:` commit holding the capacity notes and this prompt. Push it if
  Andy hasn't.
- **Confirm the gate is green:** `pnpm test && pnpm typecheck && pnpm build && pnpm lint`. At the
  end of session 2 it was 92 files and 1,130 tests.
- **Merged branches may still be on the remote:** `test/235-…` through `test/249-…`. Deleting
  remote branches is refused by the permission check, so list them for Andy.

## Read first, in this order

1. **`CLAUDE.md`.**
2. **`docs/development/embeddings-tagging/session-1-decisions.md`:**
   - the answers table at the top;
   - D30 to D38 in full, since session 2's decisions all build on D30;
   - earlier entries as a question needs them.
3. **`capacity.md`, same folder.** What a run costs and stores, the Sanity limits that apply, and
   the staging decision. It's also the source for the user docs: users ask whether AutoTag works on
   large collections.
4. **`panel-brief.md`,** sections 1–5. Section 6 is superseded by D30.
5. **The design, in Figma:** file `oj9UKChycjNovpdObXgB0J`, page "🔌 Plugin".
   - **"Auto Tag — Subjects First Run" (`365:4213`) is the pane, and its styles are canonical.**
     Step 3 now has three cards. The copy `419:6214` no longer exists.
   - **"Auto Tag — draft states for review" (`415:692`)** holds the error and info messages. Take
     copy from it, but styles from `365:4213`.
   - **Read Figma with `get_design_context`** after loading the `figma-design-to-code` skill
     (`skill://figma/figma-design-to-code/SKILL.md`). Read the Figma notes in memory first.
6. **ADRs 0001** (the pure core and the data port), **0007** and **0008** (releases).

## Ground rules

Unchanged from sessions 1 and 2:

- **This plugin and Andy's consulting site are separate projects.** Work only in this repo's dev
  Studio: project `zw90ihi2`, datasets `dev` and `autotag`.
- **Semantic searches cost money.** Say how many a step will spend, and wait for the go-ahead.
  Writes to `autotag` also need a go-ahead.
- **Seams are Andy's to decide,** with your recommendation: the public API, configuration, record
  shapes, where things sit in Studio, and staging.
- **Measure, don't derive.** Check GROQ with `explain=true`. For Studio's own behavior, read its
  code in `node_modules/sanity/lib`.
- **One reviewable piece at a time,** then stop for Andy:
  - a sub-issue of #183, assigned to @me, linked as a sub-issue;
  - a `test/<n>-<slug>` branch, built test-first, with the gate green;
  - a D-entry;
  - two commits when Andy asks: `docs:` for the D-entry, then `test:` (or `feat:` for user-visible
    changes, which Andy approves) with `Closes #N`;
  - a PR into `feat/embeddings-tagging`.
- **Commit, push and merge only when Andy asks,** with merge commits only.
- **Visual checks are Andy's.** Give him concrete eyeball steps.
- **American spellings.**

Learned in session 2:

- **CI runs on every PR into the feature branch** (gate, Studio 6.9.2 floor, Consumer install on two
  Node versions), and takes about two to three minutes. A PR read right after creation shows no
  checks yet; that's not a pass.
  - Before merging, run `gh pr checks <n>`. If checks are pending, say so and stop: don't poll.
  - Merge with `gh pr merge <n> --merge --match-head-commit <full SHA>`.
- **Run `git diff --cached --stat` before every commit.** A `git rm` made earlier stays staged, and
  slid into the wrong commit once.
- **A commit body line starting `word:` reads to commitlint as a footer.** Check messages for
  `^[A-Za-z-]+: `.
- **Studio 7 draws its own chrome with a private `@sanity/ui` v5, aliased `ui5`.** The plugin uses
  v4. Where the plugin must look like Studio, as `SchemeHeader` does, reproduce Studio's CSS from
  its code. Moving the plugin to v5 waits for a breaking release for Studio 7.

## What's next, in order

### 1. Calibrate on all fields (engine)

Decided by Andy, recorded in `capacity.md`, not built.

- **A run that calibrates covers every field AutoTag can tag, whatever step 1 selects.** That's the
  first run, or a run with Recalibrate checked. A subset can skew a calibration and never improves
  one, and it costs no extra searches.
- **The selection still decides** what a run covering only changes spends on, and what's staged.
- **Step 1 shows everything selected and locked during a calibrating run,** with a note. The copy is
  Andy's.

Shape to propose:
- separate the run's scope from the selection;
- filter the summary, the step 3 cards and staging by the selection;
- how the panel knows a run will calibrate before it prepares (no calibration, or Recalibrate
  checked);
- how this meets the free rebuild (D33): after a full pass every document is scored, so selection
  changes cost nothing.

### 2. Split the record write (engine)

Decided by Andy, not built.

- **A run that calibrates writes every concept record in one request** (`useWriteRecords`).
  Sanity's mutation body limit is 4 MB, which a full pass passes around 2,500 documents (about
  1.5 KB stored per document).
- **Split the mutations into requests under a safe size,** and send `lastRun` last, only after every
  record has landed. D32 kept records and `lastRun` together.
- **Decide what a partial failure reports.** Records already written stay, and the next run
  re-searches only the concepts whose records are missing.
- **Consider scoping a full pass's searches by type,** `_type in $types`, rather than sending every
  document id (`_id in $ids`). Proving the results identical needs searches, so ask first.

### 3. Staging rounds (engine, then step 3's copy)

Decided by Andy, recorded in `capacity.md`, not built.

- **A round stages up to 1,000 documents,** or fewer when they'd pass a release's 100 MB first. The
  panel says how many remain.
- **Once the release is published, archived or cleared,** Stage is available again, and the rebuilt
  matches give the rest.
- **Still one release at a time (D36).** Rounds survive closing the window, since nothing about
  later rounds is held in the browser.

Open:
- the order documents go into rounds (the run's order, or untagged first);
- how to keep a round under 100 MB (the adapter reads each seed before staging it, so it can add up
  sizes as it goes);
- **to measure, with a go-ahead for a write to `autotag`:** a document with an unpublished draft is
  staged from the draft (D7). If publishing the release leaves the draft without the new tags, the
  panel, which reads drafts, would propose it again next round.

### 4. Then the panel: step 2, Find Matching Tags

The engine has everything step 2 shows:

| What step 2 shows | Where the data comes from |
|---|---|
| Tag Calibration | the status's calibration, `summary.recalibration` advice (D37), Recalibrate |
| Concepts missing definitions or examples | the status's concept counts |
| Concepts edited or added | `plan.changes.concepts` (D34) |
| The estimate, and the over-cap message | the plan |
| Find matches, Refresh matches, and Cancel | `useSchemeRun` |
| Progress | the running state |
| Busy, and the blocks and warnings | `busy`, readiness; copy in `415:692` |
| Most recent matches | the tier chips, concepts with no matches, `fieldsEmpty`; the date and searches from `lastRun` |

Then:
- **step 3:** existing tags, the three cards, the Stage buttons gated by the open release and
  `busy`, staging progress and its outcomes, "View staged documents" (`RELEASES_INTENT`), and Clear
  with a confirmation;
- **the New release dialog:** release time, title and description. The engine change is a
  release's metadata at creation;
- **the waiting-for-embeddings countdown,** after the `updating` test on `autotag`, which needs a
  go-ahead;
- **later:** a review screen, Scenario 1 (the field dialog), Scenario 3, validation, user docs, an
  ADR.

## Open questions to carry

- **D30's open items:** the "2 documents not tagged" label (`fieldsEmpty` now gives a true count),
  "2 included tags had not yet", and whether staging gets a Cancel. Rounds make a Cancel more useful.
- **D38's Figma departures, awaiting Andy:** a type with several fields lists every field beneath it.
  Also the Reset link, read-only fields, and the loading and error states, which Figma doesn't show.
- **A scheme with no bound fields** needs its own message and lockup (Andy, later).
- **Releases on smaller plans.** Sanity's docs describe Content Releases as available on certain
  Enterprise plans, with the active-release count set by plan. Andy has asked Sanity.
- **Anonymous bundles.** One data point: on `dev`, Content Agent's `agent-7qg5Tc` is an ordinary
  published release document.
- **How the quota counts searches.** The research recorded one read per search, and Sanity's docs
  don't say. The organization's usage history for 2026-12-07 could confirm it at no cost.
- **Carried from session 1:** what the index scores under the drafts perspective (D23); the
  fingerprint ping-pong when an editor can't read the settings (D24); a lock for runs in other
  Studios (D30).

## Start by

Confirm the branch, the merge state and the gate. Read the above. Then propose piece 1, calibrating
on all fields, with its shape and any choices it needs, and stop for Andy.
