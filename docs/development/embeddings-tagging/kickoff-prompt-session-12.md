# AutoTag kickoff, session 12

*Written 2026-12-23, at the end of session 11.*

You're continuing **AutoTag**: tagging with Sanity's dataset embeddings, built into this plugin.
Next is bringing the scheme's panel in line with Andy's Figma revision (**D97**), then the document
search UI (**D96**). Session 9's kickoff still holds for the ground rules, what was learned, and
Andy's preferences; this one says what changed and what's next.

## 1. State

- **The branch:** `feat/308-panel-revision`, cut from `feat/embeddings-tagging` after #307 merged.
  It holds D97 and this kickoff, not pushed.
- **Andy's uncommitted edit to `studio/schemaTypes.tsx`** stays out of every commit. Stage by naming
  files, and check `git diff --cached --name-only`.
- **The gate:** 114 files, 1,713 tests. Run its parts at once, the tests in two shards
  (`pnpm vitest run --shard=1/2` and `2/2`), beside typecheck, lint, build and the Studio's build.
- **Usage** reset on 2026-12-23. Andy wants no paid usage: check `get_usage` before each piece.
- **`autotag`** was recalibrated on 2026-12-23: floor 4.8, 78 documents, no model change held.

## 2. Built in session 11

- **D95 (#303):** a refresh that costs a full pass recalibrates; Recalibrate starts checked when it's
  advised, and is checked and disabled when a refresh includes it (`calibrationIncluded`).
- **D96 (#304), all but its UI:** Find matches and Refine matches for one document. The hook for the
  UI is `hooks/useDocumentMatches`; `DocumentMatchProvider` holds the results; `DocumentWatch` sits
  in each AutoTag field. D96 has the measurements.

## 3. Next: the panel revision (#308, D97)

**Read D97 first,** then the Figma. In order, each piece reviewed by Andy before the next:

1. **Shared parts, built and reviewed once:** `CollapsiblePanel`; `core/autoTag/panels` and
   `useOpenPanels`; `InfoLabel`, underlined with dots; `DetailsPopover`. D97 has the detail.
2. **Configuration, and the first run in Match, built,** waiting for Andy's review.
3. **Match.** Left: the yellow card for a run over the cap.
4. **Tune.** Left: the matches options' names, and Reset to default off at the defaults.
5. **Tag.** Left: "Last edited", Untagged documents only off with none, the rows' right edge.

**Figma:** file `oj9UKChycjNovpdObXgB0J`. Load the skills the Figma notes in memory name.

| Node | What |
|---|---|
| `726:12464` | The section, "AutoTag — Scheme" |
| `692:2103` | Configuration, still named "Getting Started": closed, config passes, config needed |
| `695:2625` | Match, named "Find Matches": eight states |
| `726:9681`, `726:10103` | Tune and Tag, each with an "unmatched" state |
| `712:3326`, `712:3381` | The card, blue and yellow; the details box |
| `725:4153` | Match Messages: the details' wording |
| `545:2348`, `726:12054`, `726:10351`, `726:12591` | The whole pane in each state |

Read annotations with a read-only `use_figma` script over `node.annotations`; `get_design_context`
doesn't collect them. `node.screenshot()` returns at most five images a call.

**Measured from Figma:** panels 32px apart, now 20 (Andy); a panel's header 20px above, now 12, and
8px left, its chevron 21px, its title 16px bold; its body 12px above, 32px at the sides, 20px below,
its blocks 52px apart. A card: 12px padding, 12px between lines, a 17px icon, 13px medium title. Andy fixed some stray frame
widths on 2026-12-23, so read Figma again rather than an earlier render. **The cards
are `Card`'s own primary and caution tones,** with no styles of our own; Figma's blue card now takes
the primary tone's tokens. `usePrimaryOutline` exists to avoid the purple text the new design asks
for. The details box is 280px wide.

**The code it changes:** `components/autoTag/` (`AutoTagPanel`, `ConfigurationSection`, `FirstRun`,
`MatchSection`, `RunControls`, `TuneSection`, `TagSection`, `StageControls`), and
`core/autoTag/` (`configuration`, `runText`, `match`, `tagRows`, `batch`'s labels).

**Watch for:**

- **`@sanity/ui`'s Popover hides itself in jsdom:** draw its content only while open.
- **A label with a tip has to take the keyboard's focus,** and be described to screen readers, as
  `InfoLabel`'s button is (D77).
- **Messages keep their wording's home in `notices-and-alerts.md`.** Figma's Match Messages are
  Andy's newer wording: move them there as each piece lands.
- **`concepts` on `autotag`** will show a caution once severity flips: four have only a label.

## 4. Then: the document search UI (#304, D96)

A block at the bottom of the tree's dialog that doesn't scroll: Find matches with its cost, the
countdown, Refine matches; the pills Match, Strong, Good. Andy's Figma for it is still to come. Then
"Needs review" (#305), and Pin and Block (#306).

## 5. Later

- **Before AutoTag ships:** the docs pages and their links (#309). Agent prompts (#310).
- **The retest:** Dendrochronology, Migration, Museums and Warfare have only labels, left so on
  purpose. Give them definitions and examples once the UI is built, and measure again;
  `evidence/match-probe.json` is the before.
- **Unmeasured:** whether release versions are embedded.
- **Issues were closed early:** Andy had the finished AutoTag issues closed on 2026-12-23, against
  D9. Leave new ones open until the feature reaches `main`.
- Session 9's and 11's kickoffs list the rest.

## Start by

Check `get_usage`, the branch and the gate. Read D97 and the Figma section. Then build piece 1, tests
first, and stop for Andy's review.
