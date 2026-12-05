# Auto Tag kickoff

*Supersedes the stream 3 kickoff of 2026-11-24, which is in this file's git history. Paste this
whole to start the first session.*

You're starting **Auto Tag**: tagging with Sanity's dataset embeddings, built into this plugin in
three scenarios: tagging a resource from its field, a set of content from a scheme, and the
documents a concept describes. It takes several phases and sessions. This first one sets it up
well: decisions and the first piece's shape, not code.

The work happens on the feature branch `feat/embeddings-tagging`. Check you're on it before
anything else. It is behind `main` (releases 6.4.1 to 6.4.3 landed after it was cut), so the first
step is to merge `main` into it: a merge commit, never a rebase. Then confirm the gate is green.

## Read first, in this order

1. `CLAUDE.md`: how this repo works. Pure core behind the data port, TDD, the gate, merge commits,
   the six public exports pinned by `src/index.test.ts`, and the traps it lists.
2. In `docs/development/decisions/`:
   - **0001**, the pure core and the data port
   - **0002**, the semantic recommendations Auto Tag replaces
   - **0007**, the hierarchy input and its browse dialog, where Scenario 1 lives
   - **0008**, releases: the two seeding conventions, the version watch, the listener URL limit, and
     its notes for a tagging pass staged as a release
   - **0006**, the Stats view, for the panel Scenario 2 sits beside and its listener measurements
3. `docs/development/embeddings-tagging/auto-tag-direction.md`: **the decisions of 2026-12-05.**
   Where it differs from the README, it wins.
4. `docs/development/embeddings-tagging/README.md`: the starting document. It covers what the
   research established, the prototype's lessons, the design it started from, and how to validate.
5. `evidence/README.md` and `prototype/README.md` in the same folder.
6. In `research/plan.md`: "Where things stand", "The tagger", "The reverse direction", and Specs →
   Tagger. Skim the rest only as a question needs it.
7. `docs/development/feature-backlog.md`, for where this sits among the other work.

## Ground rules

- **This plugin and Andy's consulting site are separate projects.** Experiment and test in this
  repo's dev Studio (`studio/`, project `zw90ihi2`, dataset `dev`). Never read from or write to
  the site's datasets. If `dev` needs content to tag, propose how to create it or copy some in,
  and Andy decides. Whatever lands there becomes the dev Studio's own.
- **Semantic searches cost money.** Each one is a read of the organization's `embeddings-reads`
  metric, 1,000 a month on the Free plan, and **overage is billed**, not refused. Before any step
  that runs searches, say how many it will spend, and wait for the go-ahead.
- **Seams are Andy's to decide.** That covers:
  - the public API, including removing `semanticSearch`, a breaking change
  - the plugin and field configuration surface
  - the score record's type and shape, and how its registration is gated
  - where each scenario sits in the Studio
  - how changes are staged: a Release, or the review screen

  Surface each as a decision with a recommendation before building past it. Components, tests,
  queries and plumbing are yours to draft.
- **Measure, don't derive.** GROQ claims are checked with `explain=true` (ADR 0006 explains how to
  read it). Studio and Content Lake behavior is observed in the dev Studio before it's relied on;
  every release bug in ADR 0005 and ADR 0008 was found that way, not by the suite.
- **Reviewable pieces.** One coherent piece, then stop so Andy can look. TDD as this repo does it,
  and the gate (`pnpm test && pnpm typecheck && pnpm build && pnpm lint`) green before a piece is
  done. Commit and push only when Andy asks.
- **`evidence/` and `prototype/` are frozen copies.** Port from them; don't edit them.
- **The old suggestions are not a starting point.** They're being removed. Reuse a prop name only
  if it fits the new design.

## This first session: decisions, not code

Merge `main` and confirm the gate. Then read the above, and come back with four things, and stop
for Andy's answers:

1. **The first piece, with its shape.** Andy expects the golden test: port the tagger's pure
   selection into `src/core/` and prove that, given `evidence/v5-matrix.json` and the config in
   `evidence/v5-tags.json`, it reproduces v5's tags exactly. No Studio, no network, no searches.
   Selection should be configurable from the start, since every rule is a user option with the
   research's values as defaults. Say if the code suggests a better first piece.
2. **An inventory, per scenario,** of what Auto Tag must ask the user, what it must check before it
   runs, and what it shows. Andy designs each scenario's interaction from this, so it's the main
   input to his UI work. Keep it to inputs, validations and outputs, not layouts.
3. **The decisions that block later pieces,** each with a recommendation. At least:
   - **The dev corpus,** and whether embeddings are enabled on `dev` with a projection that includes
     concepts and content types and excludes the score records.
   - **The readiness check without searches:** how to learn which document types are indexed
     without spending reads.
   - **The score record:** type name, shape and size bound (a document's top scores, or a
     concept's?); what each fingerprint hashes; and gating the type's registration behind the
     plugin config.
   - **The configuration surface:** the field component's options (`contentFields` defaulting to
     `body`, Auto Tag on or off), and whether bands and selection rules are set per scheme or
     project-wide.
   - **Reading `Rule.max`** from a field's validation.
   - **The strength scale:** tiers such as strong, good and weak, and how they map from the anchored
     scale.
   - **The write path for staging,** which seeds from the draft as Releases do, unlike the
     plugin's structural edits. Plus the review screen for plans without Releases.
   - **Removing the old suggestions:** what goes, and when within the branch.
   - **How pieces land:** PRs into `feat/embeddings-tagging`, and a GitHub issue for the stream, as
     the repo's issue-to-branch loop expects.
4. **A short plan of pieces after the first,** checked against the phases in
   `auto-tag-direction.md`. Keep it short; it will be revised as the work goes.
