# Auto Tag kickoff, session 2

*Written 2026-12-10, at the end of session 1. Paste this whole to start the next session.*

You're continuing **Auto Tag**: tagging with Sanity's dataset embeddings, built into this plugin.
Session 1 made the decisions (D0–D30) and built Scenario 2's engine, data reads, run holder and
staging writer, all without UI. This session builds what D30 decided, then the scheme panel to
Andy's Figma design.

The work happens on `feat/embeddings-tagging`. Check you're on it, or on the branch Andy names,
before anything else. **`main` (Studio 7 support, 6.5.0 and 6.5.1) was merged in on
`chore/merge-main-studio-7`**, via a PR into the feature branch. If that PR isn't merged yet, ask
Andy before starting. Then confirm the gate is green.

## Read first, in this order

1. **`CLAUDE.md`,** as updated for Studio 7. Since the merge, lint refuses `@sanity/types` in
   `src/`. Studio types come from `sanity`, through `src/types.tsx`, and CI also typechecks and
   tests against the Studio 6.9.2 floor.
2. **`docs/development/embeddings-tagging/session-1-decisions.md`.**
   - **The answers table at the top** lists every decision.
   - **Read D20–D30 in full:** what was measured, the engine, and the panel's workflow. D30 is
     the latest and governs the panel.
   - **Read earlier entries** as a question needs them.
3. **`panel-brief.md`,** in the same folder: sections 1–5. Section 6 is superseded by D30.
4. **The design, in Figma:** file `oj9UKChycjNovpdObXgB0J`, page "🔌 Plugin".
   - **"Auto Tag — Subjects First Run"** (node `365:4213`) is the pane. Andy is laying out a copy
     (`419:6214`), so ask which is current.
   - **"Auto Tag — draft states for review"** (`415:692`) holds the staging, busy, and blocked or
     warned states.
   - **Figma is canonical for layout and copy.** Read your Figma notes in memory before using the
     Figma tools.
5. **ADRs 0001** (the pure core and the data port), **0007** (the hierarchy input, where Scenario
   1 lives) and **0008** (releases). `auto-tag-direction.md` covers the background.

## Ground rules (unchanged from session 1)

- **This plugin and Andy's consulting site are separate projects.** Work in this repo's dev
  Studio: project `zw90ihi2`, datasets `dev` and `autotag` (the corpus, D18). Never touch the
  site's datasets.
- **Semantic searches cost money.** Each is one billed read of the organization's
  `embeddings-reads`, and overage is billed. Before any step that searches, say how many searches
  it will spend and wait for the go-ahead. Writes to `autotag` also need a go-ahead.
- **Seams are Andy's to decide,** with a recommendation from you: the public API, the
  configuration surface, record shapes, where things sit in Studio, and staging.
- **Measure, don't derive.** Check GROQ with `explain=true`, and observe Studio and Content Lake
  behavior before relying on it.
- **Reviewable pieces.** One coherent piece, then stop for Andy.
  - **The loop:** an issue (a sub-issue of #183, assigned to @me), a `test/<n>-<slug>` branch,
    TDD, the gate green, and a D-entry. Then two commits when Andy asks: `docs:` for the
    D-entry, and `test:` or `feat:` with `Closes #N`. Then a PR into `feat/embeddings-tagging`.
    **Commit, push and merge only when Andy asks;** merge commits only.
  - **Never make a merge commit Andy didn't ask for.** Use `--no-commit`, and ask.
- **Free checks on `autotag`:**
  - `studio/fixtures/auto-tag-corpus/pass.ts --check` spends no searches and should rebuild the
    first pass's tags on 73 of 73 articles.
  - `stage-check.ts` writes a test release and deletes it, so it needs a go-ahead.
- **American spellings,** and Andy's other standing preferences, in memory.

## What's built (all merged into the feature branch)

| PR | Piece |
|---|---|
| #185 | The golden test: the ported tagger reproduces v5's tags |
| #187 | The old semantic suggestions removed (`feat!:`) |
| #189, #191, #193 | Selection with existing tags and marks; calibration and strength tiers; the chunker and shortlist |
| #196, #199, #203 | Score records' pure layer; the `autoTag` plugin option; Auto Tag per field and readiness's pure layer |
| #205, #207 | Through the port: the embeddings settings and type coverage; the searches and record reads and writes |
| #209 | The first full pass over the dev corpus, with its evidence (D21) |
| #211, #213, #215 | The run engine and the search cap; a run's inputs read through the port; the driver and `useSchemeRun` |
| #218 | The run held above the panel: `SchemeRunProvider`, mounted through `studio.components.layout` (D25) |
| #220 | Both matches options' outcomes from one run, and `core/autoTag/summary` (D26) |
| #222, #224 | The staging writer (checked live on `autotag`, D27); applying through the holder (D28) |
| #227 | The panel's status data: `core/autoTag/status`, document counts, `useAutoTagStatus` (D29) |

**Not built:** the panel UI.

## What's next: D30, in this order

1. **The engine changes D30 needs, with no UI,** in a few reviewable pieces:
   - **Three matches options:**
     - selection's minimum top-up runs only for "every field";
     - the option values are renamed;
     - existing tags moves from `prepare` to apply;
     - the holder assembles every combination (3 × 2) from the same searches;
     - the summary gives each option's counts.
   - **`lastRun` on the scheme record** (`at`, `spent`, the field configuration), written when a
     run finishes, read by the status, and enough to reset the selection to it.
   - **A free rebuild:** when the plan costs 0, assemble from stored scores without a click, on
     open and when the selection changes.
   - **Added versus edited,** for documents (with their type) and concepts, for the info boxes.
   - **Read-only fields skipped at staging:** a `readOnly` function is run per document with the
     current user, and skipped documents are listed.
   - **One release at a time:** "Clear staged documents" deletes the release (archive, then
     delete) after a confirmation.
2. **The panel:** an "AutoTag" view on the scheme document, beside Tree View, Stats and Editor.
   - **Built from standard `@sanity/ui` elements,** to Figma.
   - **The plugin's own New release dialog** with Studio's fields: release time, title,
     description. Studio's dialog isn't public.
   - **"View staged documents"** opens the release through Studio's public `RELEASES_INTENT`.
   - **Visual checks are Andy's.** Give him the steps.
3. **Two tests on `autotag`, each waiting for a go-ahead:**
   - whether adding a concept makes the embeddings settings report `updating`, which the waiting
     state with its countdown depends on;
   - whether a plugin can write an "anonymous bundle", the release-free versions Content Agent
     uses.
4. **Later:**
   - a review screen, only if Releases and bundles both prove unusable;
   - Scenario 1, the field dialog, which follows "Stage …" naming;
   - Scenario 3;
   - validation, user docs and an ADR.

## Open questions to carry

- **From D30's "Open":**
  - the "2 documents not tagged" label;
  - the unfinished "2 included tags had not yet";
  - whether staging gets a Cancel.
- **Whether Releases stay available through the API on smaller plans.** Andy has asked Sanity.
  The anonymous bundle questions are part of that.
- **What the index scores under the drafts perspective** (D23), and the fingerprint ping-pong
  when an editor can't read the settings (D24).
- **Detecting runs in other Studios:** a lock in the scheme record, kept on the radar (D30).

## Start by

Confirm the branch, the merge and the gate. Read the above. Then propose the first piece of step
1 with its shape and any choices it needs, and stop for Andy.
