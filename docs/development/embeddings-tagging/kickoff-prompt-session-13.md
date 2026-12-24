# AutoTag kickoff, session 13

*Written 2026-12-23, at the end of session 12.*

You're continuing **AutoTag**: tagging with Sanity's dataset embeddings, built into this plugin. Next is
the **document search UI** (#304): finding tags for one document from its own input. Everything beneath
it is built and tested (D96); this is the footer, the chips and what joins them to the tree. **Read D98
first,** then D96. Session 9's kickoff still holds for the ground rules.

## 1. State

- **The branch:** `feat/304-document-search`, cut from `feat/embeddings-tagging` after #311 merged. It
  holds the "Needs review" tooltips, D98 and this kickoff, not pushed.
- **Andy's uncommitted edit to `studio/schemaTypes.tsx`** stays out of every commit. Stage by naming
  files, and check `git diff --cached --name-only`.
- **The gate:** 121 files, 1,766 tests. Run the tests in two shards (`pnpm vitest run --shard=1/2` and
  `2/2`), then typecheck, lint, build and the Studio's build together. **Not all at once:** with the
  builds beside them, the first test of each panel file times out.
- **Semantic searches are billed.** Find matches and Refine matches have never run in a Studio, and
  pressing either spends. Spend none without Andy's go-ahead.

## 2. Built in session 12

**D97 (#308), merged in PR #311:** the scheme panel's revision. Reuse from it:

| Part | For |
|---|---|
| `InfoLabel` | A tip with nothing to act on: a label underlined with dots |
| `DetailsPopover`, `DetailsIcon` | A warning whose details open on a click |
| `RunProgress` in `RunControls` | The title, count, bar and Cancel. Figma's footer puts Cancel on the button's row |
| `core/autoTag/runText` | Costs in words |

## 3. Next: the document search UI (#304, D98)

**Figma:** file `oj9UKChycjNovpdObXgB0J`. Load the skills the Figma notes in memory name.

| Node | What |
|---|---|
| `742:16112` | The section, "AutoTag — Document" |
| `726:12465`, `739:14439` | Find matches; finding matches |
| `742:14760`, `742:14888`, `742:15020` | Waiting to refine; ready to refine; up to date |
| `742:14635`, `742:15981` | Not calibrated; not available |
| `742:15207` | The chips |

**Measured:** the footer has a border above it and is padded 20px; with a line alone it's 42px, padded 12
and 20. Searching, it's padded 32 above, with the bar 32px above the buttons. Its icons are 17px, 4px
before 13px text. The buttons are the default tone, 16px, as in the scheme's panel.

| Chip, 10px text | Fill | Text |
|---|---|---|
| strong match | `button/default/positive/enabled/bg` | `card/positive/fg` |
| good match | `card/default/badge/positive/bg` | `card/default/badge/positive/fg` |
| match | `card/default/bg`, bordered `card/positive/border` | `card/default/badge/positive/fg` |
| needs review | `card/default/badge/caution/bg` | `card/default/badge/caution/fg` |

**Suggested pieces,** each stopping for Andy's review:

1. **The footer:** what each state says, as a pure function in `core/autoTag/` over the hook's `action`,
   `busy` and errors; then the component, in the dialog.
2. **The chips,** and the branches that open to show them.
3. **What stops it:** setup that isn't available, no text, no concepts, a failed search, scores that
   couldn't be saved. Draft the wording in `notices-and-alerts.md` for Andy first.
4. **"Needs review" (#305):** its chip and both tooltips are ready, and the hook already returns
   `scores` and `leftOut`. Ask Andy whether it joins this PR.

**The code it joins:**

- `hooks/useDocumentMatches` returns `action`, `canRun`, `run`, `cancel`, `busy`, `matches`, `scores`,
  `leftOut`, `error` and `saveError`. Nothing calls it yet. It reads the scheme and its records when it
  mounts, so mount it inside the open dialog, not the field.
- `components/inputs/HierarchyInput` has the `Dialog` and `autoTagged`, which says whether the field has
  AutoTag. `@sanity/ui`'s `Dialog` takes a `footer`, which should stay put while the content scrolls:
  check it.
- `components/inputs/InputHierarchy` draws the tree. `InputSelectionContext` is the pattern for handing
  the matches to the rows.
- `components/interactions/ConceptSelectLink` is the row's button, where the chip goes. The Tree View's
  move picker draws the same rows and must show none.
- `core/tree/revealSelected` flags branches to open.

**Watch for:**

- **A row reads that flag only when it mounts** (`ConceptRow`'s `levelVisibility`), so matches arriving
  later open nothing yet. Open on arrival, once per set of results, or a branch the user closed would
  reopen at each render.
- **The hook doesn't know whether embeddings are on,** or whether the type and the concepts are in the
  projection. `DocumentWatch` reads the settings from `SchemeRunContext` and the type's coverage; "not
  available" needs both, and the concepts' coverage too.
- **After Find matches on an uncalibrated scheme** the action is `refine`, blocked `not-calibrated`.
- **`Badge` wraps its text in one that sets `--card-fg-color`:** set the variable, not `color`.
  `useSelectedStyle` does this for the chips on a selected row; the new ones need their own colors there.
- **`Text` draws an icon in `--card-icon-color`,** whatever the color around it.
- **The countdown ticks every second.** Don't announce each tick to a screen reader; say when it's ready.
- **A chip has to reach screen readers** without making the row's name unstable.
- **A single-reference field's dialog closes on a pick.** The matches are held above the Studio, so they
  should be there when it opens again: test it.

**To see it without Studio or searches:** the memory note on the panel harness: a scratch Vite page over
`createFakeDataPort`, with `@sanity/ui/styles.css`. Check dark mode there, since Andy named it.

## 4. Later

- **"Needs review" (#305),** if it isn't in this PR, then **Pin and Block (#306).**
- **Before AutoTag ships:** the docs pages and their links (#309); agent prompts, and more in
  Configuration's (#310).
- **The retest:** Dendrochronology, Migration, Museums and Warfare have only labels, left so on purpose.
  Give them definitions and examples once this UI is built, and measure again;
  `evidence/match-probe.json` is the before.
- **Unmeasured:** whether release versions are embedded.
- **Issues stay open until the feature reaches `main`.** The commits' `Closes #N` closes them then.

## Start by

Check `get_usage`, the branch and the gate. Read D98 and D96, then the Figma section. Raise D98's
assumptions with Andy, then build piece 1, tests first, and stop for review.
