# Auto Tag, session 1: the first piece, the inventory, the decisions

*2026-12-05. This answers [`kickoff-prompt.md`](kickoff-prompt.md). Nothing has been built and
nothing is committed. **No semantic searches were spent.** Every measurement below came from a
plain GROQ query, a CLI read, or offline arithmetic over `evidence/`. Andy's answers are
recorded in the next section. Where an answer differs from what I recommended, the decision's
own section has been updated to match.*

## Andy's answers (2026-12-05)

| Decision | Answer |
|---|---|
| D0. v1's scope | **As written:** the tagger plus Scenarios 2 and 1; Scenario 3 in a later release |
| First piece: the broader relation | **Every broader**, not just the first |
| D1. The dev corpus | **Write a new corpus** for dev. The projection change still waits for a go-ahead |
| D2. Settings unreadable | **Warn and let the user proceed.** Embedding status shows as unknown, and anything missing from the results is reported after the run |
| D3. The score record | **A scheme record as well as concept records.** **Two `skos`-prefixed types** (Andy), not one type with a `kind`: **`skosConceptAutoTag` and `skosConceptSchemeAutoTag`** (confirmed) |
| D4. Field configuration | **In the filter helper**, beside `expanded` and `browseOnly` |
| D5. No readable `Rule.max` | **Use the selection rules' cap, and say so** in the panel |
| D6. The strength scale | **Changed: two tiers only.** "Strong match" (green fill) and "Good match" (green outline), for matches that clear a band. No chip below a band, including on tags already present. **Chips mark only what the selection picks.** The controls are labeled to match: **"Find matches"**, **"Refresh matches"**, **"Apply strong matches"** and **"Apply all matches"** |
| D7. Staging | **The Release writer first**, then the review screen |
| D8. The old suggestions | **Removed right after the golden test**, as piece 2 |
| D9. How pieces land | **A stream issue with a sub-issue per piece**, each piece a PR into the feature branch |
| D10. Existing tags | **Removed only when bumped** by a stronger candidate for a full slot |
| D11. Top concepts | **Leaf top concepts only** by default. Configurable |
| D12. Calibration | **Hold the values until the user recalibrates.** Floor rule: **the pass's lowest raw score, rounded down to one decimal** |
| D13. Explicit marks (2026-12-06) | **Nothing is inferred from tags added or removed by hand.** Two explicit marks, per document **and field**: **sticky** on an applied tag, **excluded** on a recommended term. Both visible and undone with one click. Narrower concepts replace existing non-sticky tags; removing a sticky tag clears its mark; **applying an excluded term clears its exclusion**, so a field never holds one; the two run options apply to every field |
| D14. Calibration details (2026-12-06) | **Each band carries a target share** in the rules (defaults 15% and 5%); **calibrated minimums are rounded to two decimals**; **a pass over fewer than 20 documents is flagged thin** and the panel warns |
| D15. Chunks and the shortlist (2026-12-06) | **A split section repeats its heading in each chunk**; **the shortlist keeps 15 concepts by default**, set per scheme with the rules; **a field's existing tags are always scored forward** beside the shortlist |
| D16. Query order and the records' layer (2026-12-06) | **The research's query order** (label, definition, scope note, example) until the dev corpus measures Andy's (example first) against it; **piece 6 splits** into the pure record layer and the types' registration. The record's marks field is named `marks[]` |
| D17. The records stay unregistered (2026-12-06) | **The record types are not registered**, so they never show in a Studio's structure, search or create menus; inspect them with Vision. **`autoTag: true` or `{rules}`** turns Auto Tag on |
| D18. The corpus gets its own dataset (2026-12-07) | **The corpus lives in a private `autotag` dataset**, with its own Studio workspace at `/autotag`, so `dev`'s fixtures and field permutations stay as they are and a full pass scores exactly the corpus |
| D19. Coverage warns, never blocks (2026-12-07) | **A type the projection leaves out is still embedded, whole**, against Sanity's docs, so readiness marks it `unprojected` and **warns rather than blocks** |
| D20. The first searches through the port (2026-12-07) | **Both query shapes push their filter into the index**; the corpus's scores sit on the research's scale; **narrowing agrees within about 0.003**, run-to-run noise; records write and read as planned |
| D21. The first pass over the dev corpus (2026-12-07) | **Calibrates to floor 4.8, bands 0.36 and 0.43**; tags 58 of 72 articles with their main intended concept; **the research's held values would under-tag this corpus**: 98 tags against 206, with 17 articles on the minimum against 2 |
| D22. The run engine and its cap (2026-12-07) | **A run is capped at 100 searches by default** (`autoTag.searchCap`), and **a run over the cap is refused**, with the reason shown |
| D23. A run's inputs, checked (2026-12-07) | **Read through the port, the first pass's inputs plan 0 searches** and **reproduce its tags on 73 of 73 articles** from stored scores, with no search |
| D24. Driving a run (2026-12-07) | **Records are written when the searches finish**, before anything is staged; **a canceled or failed run writes nothing** and says what it spent; **searches go one at a time** |
| D25. Leaving mid-run (2026-12-08) | **A run keeps going while the user moves around Studio**, held above the panel; **leaving the page warns** with the browser's own dialog |
| D26. Matches are chosen at staging (2026-12-08) | **"Apply strong matches" or "Apply all matches" after the run**, with each one's counts shown, not a choice made before it |
| D27. Staging to a Release (2026-12-08) | **No which-documents filter in v1**: applying stages every document the chosen option changes; **one atomic request per document** |
| D28. Applying a run (2026-12-08) | **Applying goes through the run holder** and **a finished run can be applied again**: the other option, or another release |
| D29. The panel's status data (2026-12-08) | **Read when the panel opens, again after each run or apply, and on refresh**: no listeners |
| D30. The scheme panel's workflow (2026-12-10) | **Three ordered steps in Figma**, with **three matches options** and **both staging choices made after the run**; **`lastRun` is stored**; **one release at a time**, cleared by deleting it after a confirmation; **read-only fields are skipped** |
| D31. Both staging choices after the run (2026-12-11) | **`strong`, `strong-and-good` and `every-field`**, with the minimum top-up for `every-field` alone; **a run scores once and selects all six combinations**; **existing tags is chosen when applying**; **step 2's counts read re-evaluate with every field** |
| D32. The most recent run (2026-12-11) | **`lastRun` holds when, what it spent, and each field's identity only**; **written only by a run that searched, with its records**; **a pure reset maps it onto the current fields**; **the status carries it** |
| D33. The free rebuild (2026-12-11) | **A plan that costs nothing finishes when prepared**; **each scheme's state is kept, and only searching and staging are one at a time**; **the panel opens on the last run's fields**; **cards show only for a finished run** |
| D34. Added versus edited (2026-12-11) | **Documents added or edited, with their type, drive the info boxes**; **concepts are told apart too, at no extra cost**; **on the plan, from the records it reads, whatever the mode** |
| D35. Read-only fields at staging (2026-12-11) | **Studio's own rules, its own contexts**: the type's `readOnly` first, then the field's; **only the read-only field is skipped**, and listed; **a check that throws skips its field**; **seeds read whole only when a check needs it** |
| D36. One release at a time (2026-12-11) | **The staged release is kept on the scheme record**, recorded before staging and checked against its release on every read; **only an open release blocks Stage**; **Clear archives and deletes an active release**; **no staging into an existing release** |
| D37. When to recalibrate (2026-12-11) | **Drift, free, from the scores records keep**; **strong matches drive the advice**; **a third off target**; **advice plus its numbers**; the "new kind of content" signal goes to Scheme Health |
| D38. The panel, piece 1: the view and step 1 (2026-12-11) | **Four PRs** (step 1, step 2, step 3, the New release dialog); **the tab only with AutoTag on**; **"AutoTag" in the UI**; **no "Read more" link yet**; **changes boxes only from a plan, after a first run** |
| D39. Concepts shared by several schemes (2026-12-14) | **Each score names the schemes that kept it, `keptBy`**; **each concept record names the schemes that searched its current text, `scoredFor`**; **"scored" is per scheme**; **a changed document clears the other schemes**; **`autotag` backfilled, no fallback** |
| D40. Pinned and Blocked (2026-12-14) | **"Pin" and "Pinned" replace "sticky"**; **"Block" and "Blocked" replace "excluded"**, in the UI and the docs; **the code keeps `'sticky'` and `'excluded'`** until a separate rename; **re-evaluating replaces an existing tag with a better-scoring match unless it's pinned** |
| D41. Strictness, tuned at staging (2026-12-14) | **Every run covers every field AutoTag can tag; documents are chosen at staging**; **four strictness levels set both thresholds**, from the share of documents that land a strong match; **floors from the full matrix** keep "good" out of chance territory; **strong, good and minimum are totals per field**; **step 2 only finds matches**; **an update that costs as much as a full pass becomes one**; **recalibration only when advised**: a thin first run, or a new embedding model |
| D42. Every run covers every field (2026-12-14) | **The panel prepares every field AutoTag can tag**, and the selection only narrows staging; **`narrowOutcome`** keeps a run to the chosen fields; **`apply` stages only the fields chosen**; **an update that costs a full pass is one**, and the forward path is gone; **"Reset to the most recent run" is removed** |
| D43. Existing tags keep their scores (2026-12-15) | **Records keep each document's existing tags' scores, beside its best 12**, so re-evaluating weighs them the same from stored scores as in a run; **a run lists the existing tags it couldn't weigh** |
| D44. Branch-filtered fields (2026-12-15) | **A branch-filtered field takes only its branch's terms**, for its matches and its minimum, by `branchFilter`'s own rule; **scoring and calibration stay scheme-wide** |
| D45. Filling by room (2026-12-15) | **Each band is room**: a candidate takes the first band, in order, with room whose minimum it clears, so the strong band can come first; **existing tags take room too**, replaced only by better-scoring matches; **the minimum can exceed the slots**; **v5's golden test still holds** |
| D46. The panel's controls (2026-12-16) | **Precision, existing tags, min and max, and a matches dropdown**; **strong first, then good to the max, next best only to the min**; **good is 85% of strong**; **defaults Strict, Re-evaluate, min 1, max 4, All matches**, the last settings kept on the scheme record; **Recalibrate stays, with its cost**; **a refresh shows its cost first** |
| D47. Selecting on demand (2026-12-16) | **A run holds what selection needs, and selects once per setting of the controls**; **the settings become rules, adding only a `max`**; **thresholds from the held calibration until precision levels**; **a run holds what records keep, so it selects as a rebuild would**; **a min above the max is refused**; **step 3's checked fields don't narrow step 2's Tag overview**; **each field's bar on a single line, removed tags below 0** |
| D48. The panel's counts (2026-12-16) | **One overview of one selection**: the Tag overview, tags per document, each field's bar and the Preview's rows; **tags per document summed across a document's fields**; **gaining and losing counts as losing**; **no tags means none in any field**; **the Preview's titles open their documents in a pane to the right** |
| D49. Thresholds from a precision level (2026-12-16) | **Strong from the level's share of documents' best matches, good at 85% of it, each above a floor**; **the held calibration's minimums are the floors until floors are held**; **unrounded**; **Strict by default**; **staging defaults to the level's thresholds** |
| D50. Floors at every full pass (2026-12-16) | **Measured from every pair at each full pass, 8% and 20%, and held**; **a `floors` field of their own on the scheme record**, the calibration held apart; **the shares are constants for now**; **the calibration's minimums only where none are held**; **no backfill on `autotag`** |
| D51. Held settings and thresholds (2026-12-16) | **Held at staging, with the release**; **the panel opens on them**; **the held thresholds stand at the held level**; **"different thresholds" only when a tag would change, with tags and documents**; **one PR per batch of pieces** |
| D52. The configuration, after the strictness piece (2026-12-16) | **`autoTag.rules` keeps specificity, top concepts and the shortlist size**; **a new calibration's minimums at the floors' shares**; **D37's drift advice removed**; **v5's rules are the golden test's, not the plugin's** |
| D53. Staging to drafts where releases aren't available (2026-12-17) | **Releases through the API without Content Releases are a bug (Sanity)**; **a release where `/features` lists `contentReleases` and the workspace allows it, drafts otherwise**; **undo restores, publish covers only untouched drafts AutoTag created**; **`liveEdit` types skipped**; **before piece 3** |
| D54. The drafts writer (2026-12-17) | **One `document.edit` per document, on its draft**; **the release writer's patch, shared**; **`liveEdit` types skipped, with that reason**; **no release made, recorded or checked for drafts**; **staging waits for the check** |
| D55. Undo and publish for drafts (2026-12-17) | **A drafts staging is recorded: had a draft, fields before as JSON, revision after**; **a second staging keeps the first state**; **undo discards or restores what nobody has edited since**; **publish only untouched drafts AutoTag made, guarded by revision** |
| D56. Rounds of 1,000 (2026-12-17) | **Rounds of at most 1,000 to a release or to drafts**, in read order; **a drafts round waits until the last is settled**; **count only**; **a round stops cleanly on a repeated error** |
| D57. Record writes under 4 MB (2026-12-17) | **A run's record writes in requests under 3.5 MB, the scheme record's last**; **a failed request stops the rest**; **`calibrate` no longer overflows the stack past about 124,000 pairs** |
| D58. Each branch's best twelve (2026-12-17) | **Each document keeps its best 12 within each branch its fields use**, beside its best 12; **those of its own fields**; **each such branch shortlisted too, at the shortlist's size**; **`beyond-stored` unchanged** |
| D59. The embedding-model check (2026-12-17) | **Every run that searches compares self-matches, for free**; **more than half moved past 0.01, at least 3 compared**; **held on the scheme record, cleared by a calibration**; **records written as usual, recalibration advised**; **`model` ahead of `thin`** |
| D60. Field warnings (2026-12-18) | **`tags-embedded`, by name among the projection's output**; **a type embedded whole left to its coverage warning**; **`branch-missing` and `branch-empty`, apart**; **on each writable field the panel reads**; **engine only**; **`notices-and-alerts.md` and `best-practices-notes.md` started** |
| D61. Documents the projection leaves out, read whole (2026-12-18) | **GROQ can't tell an empty object (measured)**; **the adapter reads again, whole, the documents whose projection output was empty**; **fingerprinted as with no projection**; **no seam changes** |
| D62. A semantic search scores at most 200 documents (2026-12-18) | **Measured, 4 searches: the nearest 200, the concept's own among them; the rest score 0, no error**; **AutoTag as built is right only up to 199 documents per search**; **how the engine works within the cap is a piece of its own** |
| D63. A score of 0 is no score (2026-12-18) | **0 or below, or none, is "not scored", wherever a score is read**; **calibration leaves out unscored pairs**; **unscored documents listed**; **next: searches in groups of 199, the cap's default 1,000** |
| D64. Forward searches in groups of 199 (2026-12-18) | **Every forward search group by group, 199 and the concept's own**; **a concept's groups merged**; **the plan counts groups, and D41 weighs the grouped full pass**; **the cap's default 1,000**; **chunk searches unchanged**; **offline against the cap: the same tags as every score**; **live: 1,500 of 1,500 scored in 8 groups**; **say how long a large run takes, and to keep Studio open** |
| D65. The narrowed forward path, back (2026-12-18) | **The cheapest of shortlist, narrowed and full pass**; **a tie goes to the narrowed path**; **a document with no text narrowed, not a full pass**; **narrowing wins from a few changed documents** |
| D66. Saving partial runs, piece 1: round by round (2026-12-18) | **Searches round by round, stale documents first**; **two pieces**; **saves append by `_key`**; **a changed concept, or one not yet current, waits for completion, except on a first pass**; **a first pass calibrates from its finished rounds at every save**; **a recalibration holds the old calibration**; **a cancel or failure saves too**; **offline: a stopped run loses only its unfinished round, and tags as one that never stopped** |
| D67. Saving partial runs, piece 2: as the run goes (2026-12-18) | **A save every ~200 searches, at a round's end, waited for**; **a cancel or failure saves too**; **requests by document, so a save landing partway leaves each document whole or untouched**; **a failed save doesn't stop the run, and the next unsets what it may have landed**; **at completion, the last rounds saved first, and no whole write if that fails**; **`lastRun` at each save**; **the toasts say how many searches' scores were kept** |
| D68. The panel, piece A1: Getting Started and the first run (2026-12-18) | **The panel in six pieces: A1, A2 (1. Match), B (2. Tune), C1 to C3 (3. Tag, Staging Preview, staging)**; **Getting Started is the whole panel before the first run**; **dismissed in the browser, per user, project and dataset**; **definitions and examples ticked only when every concept has one**; **progress worded from `notices-and-alerts.md`**; **"will use", or "up to" on the shortlist path, and a link to sanity.io/pricing**; **the primary tone's background, the default tone's text** |
| D69. The panel, piece A2: 1. Match (2026-12-18) | **Three tiles, each icon refresh, then warning, then check, its tooltip saying why**; **a refresh advised when something changed or is left to search: its cost in a card, and Refresh runs it**; **nothing changed: Refresh off, "up to date"**; **with Recalibrate, a confirmation with the full pass's cost (Studio's dialog, no Figma frame)**; **the status carries the held model change** |
| D70. Why a run failed (2026-12-18) | **A first pass with nothing to calibrate from says why: no concept matched its own text, or no document was matched**; **the panel keeps the last run's failure in view until the next starts** |
| D71. The panel, piece B: 2. Tune (2026-12-18) | **Tune from stored scores while a refresh waits, leaving out what changed**; **the max capped at 8**; **the info tooltips' copy, drafted and approved**; **the drift note applies the level again**; **the chart: 0 to the max, then max+1 or more, to the dataviz rules, blue and orange validated**; **Tune's own description** |
| D72. Two refinements from Andy's review (2026-12-18) | **The cost card holds its place, dimmed, while a plan is remade**; **2. Tune's intro and controls 32 apart, and the chart's plot 120 tall, so the controls and the chart share a laptop screen** |
| D73. Published concepts only (2026-12-18) | **The published scheme's members, with their published text, whatever the panel's view**; **in a release's view too: its changes count once it's published**; **documents read as before**; **what's left out counted, in the Concepts tile and a confirmation before every run that leaves some, one dialog with a recalibration's** |
| D74. The projection must name the tagged types and the concepts (2026-12-18) | **Measured on `dev`, 3 searches: its articles, left out of the projection, score 0 in both perspectives; the concepts score; the panel's `drafts` isn't the cause**; **a tagged type or the concepts left out stop a run, D19 superseded**; **a required setup line**; **the failure names the projection**; **the run holder keeps the last failure** |
| D75. The setup re-check (2026-12-18) | **The settings and the coverage read with the rest of the status**: on open, after each run, on refresh; **again when the tab regains focus, while something the settings decide stops a run**; **one-shot port reads**; **the run holder keeps what it holds unless the answer differs**; **a changed projection plans again**; **no "Check again" link**; **this batch ends here** |
| D76. Staging in batches, and the drafts list (2026-12-19) | **Filter and sort in 3. Tag: a sort order, "Untagged documents only" and a batch size**; **counts are of documents that change**; **newest is newest created**; **sizes below the total, never over 1,000**; **the field bars show the whole field**; **a "Tagged drafts" list in Studio's array style, opening each draft to the right, no `•••` menu**; **controls disabled while drafts wait**; **confirmations for Publish and Discard**; **no drafts list where releases are supported**; **the default button tone for Create and Publish**; **C1 rows and bars, C2 the Preview and the query, C3 staging** |
| D77. The panel, piece C1: 3. Tag's rows, bars and status icons (2026-12-19) | **3. Tag replaces "1. Select Documents"**; **removed left of 0, one zero and one width per tag for every bar**; **every whole-number tick**; **a blue ramp for strength, validated**; **the summary on one line, wrapping**; **"documents", never the type's name**; **one status icon a row, its tooltip every reason**; **a help tip the keyboard reaches, retrofitted to 1. Match and 2. Tune**; **axe in the DOM tests** |
| D78. Andy's review of C1 (2026-12-19) | **The widest bar fills its row**, the others on the same zero and width per tag; **icons on their text's line**; **no icon for a row with nothing to say**: the summary isn't repeated in a tooltip |
| D79. Andy's second review of C1 (2026-12-19) | **Ten tags to a full row, every bar to that scale**; **wider only to fit a field that needs more room**; **each bar a share of its own row, nested ones narrower**; **2. Tune's info icons a size smaller** |
| D80. Posts and pages in the corpus (2026-12-19) | **A `post` with three fields AutoTag tags and a `page` with AutoTag off, in `autotag`'s workspace**; **five posts and three pages, to the corpus's rules**; **the projection names them before they're imported**; **imported with `--missing`, never `--replace`** |
| D81. Changes after a run, and the chart's axes (2026-12-19) | **A finished run leaves nothing changed**: 1. Match's tiles and 3. Tag's rows no longer read its plan's changes as still to come; **the tags-per-document chart's axes titled "Documents" and "Tags after staging"** |
| D82. The panel, piece C2: the Staging Preview (2026-12-20) | **Inline under the field's bar, opened by a smaller Preview button that becomes a close icon in place, the summary below**; **one at a time**; **changed documents only, newest created first, in a field five rows tall**; **titles from Studio's preview store, dates from the run's query: `RunDocument.createdAt` and `updatedAt`**, refining D76; **concept names from the status**; **the open row's fill on its title alone** |
| D83. Andy's review of C2 (2026-12-20) | **The close icon hugs its icon at the right edge, the bar still**; **documents left with no tags listed after those that change, under a label, in the same scrolling field, never staged**; **a row's concepts shown on keyboard focus, never on hover**; **the Preview button's tooltip, Andy's wording** |
| D84. Andy's second review of C2 (2026-12-20) | **Escape closes the open Preview while the focus is in the panel's own pane, or nowhere**; **a row's concepts close first**; **focus inside the Preview returns to its button**; **"Documents left with no tags"** |
| D85. The panel, piece C3a: Filter and sort, and staging a batch (2026-12-20) | **C3 in two: C3a Filter and sort and the stage button, C3b the Tagged drafts list, Publish and Discard**; **Filter and sort decides only what's staged: the Preview stays as it was**; **one plan for the button's count and the run holder's staging**; **no staging while a refresh waits**; **a type that publishes on edit can't be chosen under drafts**; **an automatic release title**; **defaults not kept**; **"{n} of {n} eligible documents" under Tagged drafts, with C3b** |
| D86. Andy's review of C3a (2026-12-20) | **Labels on one line**; **the help tip spaced as the others**; **each select sized by a box around it, its caret inside**; **batch sizes from 10, the default first, then largest to smallest** |
| D87. Andy's second review of C3a (2026-12-20) | **Sort order and Batch size 20px apart**; **52px above the stage button**, both Figma's |
| D88. The panel, piece C3b: the Tagged drafts list, Publish and Discard (2026-12-20) | **Tagged drafts while AutoTag's drafts wait, "{n} of {n} eligible documents" beneath it**; **the drafts still as AutoTag left them**; **the status reads their revisions**; **the eligible count recorded with the drafts**; **the panel plans again after staging, publishing and discarding**; **each confirmed**; **release mode as C3c** |
| D89. Andy's review of C3b (2026-12-20) | **A draft that was there before stays listed, and a line beneath the buttons says why Publish counts fewer**; **the drafts watched live, so an edit in the next pane shows at once** |
| D90. The panel, piece C3c: a staged release (2026-12-20) | **While AutoTag's release is open, its name, "Clear staged documents" and "Open release" in the stage button's place**; **the rows and Filter and sort off, as while drafts wait**; **Clear confirmed, then the panel reads and plans again**; **the link built to Studio's route, unverified here** |
| D91. Andy's review of C3c, and drafts with unpublished edits (2026-12-21) | **A draft someone has edited, before AutoTag or since, stays in Tagged drafts with an "unpublished edits" pill**; **a notice above Publish in place of its confirmation**; **Discard takes only AutoTag's tags out of an edited draft**; **Publish ends the batch: the list clears and staging reopens** |
| D92. Andy's second review of drafts with unpublished edits (2026-12-21) | **Thresholds always follow the matches, reversing D51: nothing to apply again after a refresh**; **"Clear draft documents" ends a batch with only edited drafts left, and the next batch waits for it, reversing part of D91**; **a draft discarded in Studio is written again with AutoTag's tags** |
| D93. Edited drafts lost their titles on coming back to AutoTag (2026-12-22) | **A bug, fixed: the results drawn from stored scores while a refresh waits keep every document's type**, those left out for having changed too |
| D94. A refresh never holds staging back (2026-12-22) | **Stale matches are said, counted and left to the user, reversing D85's item 4**; **edited documents and concepts keep their last scores**; **new ones are left out until a refresh**; **a bug, fixed: the document types could open unchecked** |
| D95. Recalibrating with a full pass (2026-12-23) | **A refresh that costs as much as a full pass recalibrates too, reversing D41's "it keeps the zero point"**; **Recalibrate starts checked while it's advised**; **checked, disabled and explained when a refresh includes it** |
| D96. Scoring one document from its input (2026-12-23, design) | **Two steps: Find matches searches from the document's text, Refine matches scores the best of them once Sanity has embedded it**; **a "Match" pill, then Strong and Good**; **a countdown between, no searches spent waiting**; **"Needs review" (#305) and Pin and Block (#306) to follow**; **a document unedited for a minute gets both steps at once**; **content fields default to `title` and `body`**; **the match threshold measured, and kept at 1.5** |
| D97. The panel's December 23 revision (2026-12-23, design) | **Four collapsible, unnumbered panels, open on load by the scheme's state**; **Getting Started becomes Configuration, and the first run moves into Match**; **a tile opens its details beside it, its icon the most severe**; **purely informational tips are labels underlined with dots**; **the Staging Preview stays inline**; **a configuration prompt to copy**; **docs links wait for the pages (#309)** |
| D98. The document search UI (2026-12-23, design) | **A footer in the tree's dialog that doesn't scroll: a line, and Find matches or Refine matches**; **chips "match", "good match", "strong match" and "needs review" at the row's right**; **none until a search**; **branches holding a match open**; **a tag already applied shows its chip**; **"AutoTag configuration is not available" only when setup stops matching** |
| D99. Stored matches in the dialog (2026-12-24) | **A document's saved scores show when its dialog opens, reversing D98's "none until a search"**; **nothing to search for while they're of its text**; **refining one document searches at most 8 concepts, and stops after 3 misses in a row** |
| D100. The recalibration's cost, and tiles that stay put (2026-12-24) | **Checking Recalibrate shows its card at once, and the card replaces the confirmation**; **Match's tiles keep their line while the changes are worked out** |
| D101. Pin and Block in the tree's dialog (2026-12-24) | **One icon button a row: Pin on a tag that's applied, Block on a match that isn't**; **only concepts with a chip can be blocked**; **the icon stays, with no chip of its own**; **the scheme's panel respects marks and doesn't show them yet** |
| D102. The docs pages, and the panel's links to them (2026-12-24) | **Three pages: Setting Up AutoTag, Tagging with AutoTag, Costs and Limits**; **links where Figma has them, and on Tag's status icons**; **a test holds each link to a heading that exists** |
| D103. Scope notes aren't matched on (2026-12-24) | **A concept's query, and the projection AutoTag suggests, are its label, definition and example, amending D16**; **both change together**; **scope notes stay where people read them**; **a projection that still has them runs as before** |
| D110. A minimum under every matches option: tried, and set aside (2026-12-26) | **The three matches options stay as D31 and D46 have them, with the minimum under All matches alone, and that the default**; **the other model hid too much for a casual user, though it raised precision**; **to come back to once others have used it** |
| D111. A document's matches rank by its best section (2026-12-26) | **A concept scores its best section, not the mean of its best two, amending D96**; **"needs review" covers Find's best match even where nothing stood out**; **the match threshold stays at 1.5** |
| D112. Precision levels that give the same tags: a message tried, and set aside (2026-12-26) | **Tune doesn't say when Precision levels give the same tags**: other controls stop mattering past some point too, and the display stays simple |
| D113. Publish leaves a draft that's out of date (2026-12-26) | **Publish guards the published document's revision as well as the draft's**; **a draft whose published document has changed since is left, and said**: discard it, then tag the document again |
| D114. Drafts are checked just before they're discarded or published (2026-12-26) | **Ten at a time, read and then sent**, since Sanity can't guard a discard by revision; **a read that fails stops there, the rest still listed**; **a record that can't be saved no longer reads as "Nothing was changed"** |
| D115. Staging keeps what authors changed since the plan (2026-12-26) | **Each ten documents, and their marks, are read just before they're written**; **a tag added since is kept beside AutoTag's**; **a field that can't be merged is skipped and counted, and the panel plans again** |
| D116. Drafts are recorded as they're written (2026-12-26) | **After every ten, not once the batch is done**, so a closed tab leaves drafts AutoTag can still publish or discard |
| D117. Matches are measured against the published concept (2026-12-27) | **A forward search goes out under `raw`, over the versions the view shows, so a concept's own score is its published document's**, as D73 meant; **looking the versions up is an ordinary read** |
| D118. Documents with no text are left out (2026-12-27) | **Never searched for, and counted on the Documents tile**; one had cost a whole refresh, every time |
| D119. A narrower concept replaces a broader tag with no score (2026-12-27) | **A grouping concept tagged by hand comes off when a narrower concept earns a place, unless it's pinned** (Andy); **a broader tag isn't dropped for a narrower one that loses its own place** |
| D120. Sanity's escapes, and saying when matches aren't saved (2026-12-27) | **Any numbered escape is read**: Sanity writes a quotation mark as `&#34;`, which read as an edit; **the footer says when ranked matches weren't saved, and why** |
| D121. Concepts with no text are left out (2026-12-27) | **Never searched for, and counted on the Concepts tile**; one had failed every run |
| D122. Stored scores are indexed (2026-12-27) | **Opening the panel over 5,000 documents took 2 to 3 seconds of a frozen tab, and takes under 0.1** |
| D123. A plan is checked again when it's started (2026-12-27) | **Made again first, which is free, unless it's under ten seconds old**; **nothing left to search spends nothing**; **a higher cost waits to be pressed again** (Andy) |
| D124. A plan belongs to its perspective (2026-12-27) | **Another perspective plans again**, and shows nothing of the last one's meanwhile; **a run still searching or staging shows in any** |
| D125. Changing what's staged takes the turn, and says so (2026-12-27) | **Publishing, discarding and putting back drafts, and clearing a release, count as busy**: nothing else is offered meanwhile, and leaving the page asks first |
| D126. A read that fails is said above the panel (2026-12-27) | **The last status stays, with Try again**; it's read again too when the tab is focused or the connection is back |
| D127. Fields ask only whether AutoTag is on (2026-12-27) | **Apart from what's held for a document**, so a field isn't drawn again at each keystroke |
| D128. Long lists are drawn a few rows at a time (2026-12-27) | **The Staging Preview and Tagged drafts draw 50 rows, and 50 more as the end comes near**; a screen reader is told the whole count |
| D129. Publishing and discarding say how far they've got (2026-12-27) | **"Publishing 20 of 1,000…" on the button pressed**, so nothing around it moves; it goes up in tens |
| D130. Two panels on a page keep to themselves (2026-12-27) | **Each names its own radio buttons**; **the keyboard's place goes to the staging controls when the button it was on goes** |
| D131. One name for what's billed, and one way to write a count (2026-12-27) | **"Searches", everywhere** (Andy), replacing Figma's "Semantic Search Embedding Queries" and the dialog's "embeddings search queries"; **thousands separated**; **errors shown without "[autoTag]"** |
| D132. A press shows at once, and progress is beside its button (2026-12-27) | **Create, Publish and Discard go off on the press and stay off until the panel shows the result** (Andy); **"Publishing 3 of 10…" beside the button, one document at a time**, in place of D129's count on the button |
| D133. Saved records say which format they're in (2026-12-27) | **`format: 1` on each concept's and scheme's record** (Andy), from the first beta; a record without it is format 1 too |
| D134. Staging to a release, tried live (2026-12-27) | **The panel says how many of the batch have unpublished edits, which go into the release** (Andy); **Clear says "Clearing…" and stays off until the release is gone**; **Open release stays in Studio** |

## Where things stand

- **The branch is current.** `feat/embeddings-tagging` already contains `main` through 6.4.5
  (`098b7e9`), so no merge was needed. The gate is green: 56 test files and 701 tests, with
  typecheck, build and lint all clean. The branch is 93 commits ahead of `origin`, so it has to
  be pushed before any PR can target it. Pushing is yours.
- **The golden test can pass as specified.** The prototype's `tagCorpus`, run on
  `v5-matrix.json` with the config from `v5-tags.json`, reproduces all 73 documents exactly:
  the same concepts, in the same order and slots, with scores equal to four places.
- **Embeddings are on in dev and `ready`, but only concepts are embedded.** The projection is
  `{ _type == "skosConcept" => { prefLabel, definition, scopeNote, example } }`. No article is
  in the index, so forward scoring has nothing to score.
- **dev's content is too thin to calibrate on.** It has 5 published articles, all
  history/anthropology, and 5 title-only `post` documents with no schema. There are 155 concepts
  in 12 schemes. The largest scheme has 25 concepts; 50 concepts have a definition and 9 an
  example.
- **dev's searches come out of the site's quota.** The dev project (`zw90ihi2`) is in the same
  organization (`oeEZWzWpk`) as the consulting site's project, and the `embeddings-reads` quota
  is per organization. 20 reads have been used so far this month.

## 1. The first piece: the golden test

**I recommend it as the kickoff describes it**, with the shape choices below. Nothing in the
code suggests a better first piece. It is the only piece with no seam decisions in it, and it
fixes the vocabulary everything after it uses: score, band, slot, tier.

**What it is.** Port the prototype's selection into `src/core/autoTag/`, a folder the way
`core/tree/` is. Its test proves that, given `evidence/v5-matrix.json` and the config in
`evidence/v5-tags.json`, the port reproduces v5's tags exactly.

**Shape**

- **Two modules.** The prototype mixes the score scale into the selection config; these keep
  them apart.
  - `scale.ts` holds `anchored(raw, self, floor)`. The floor comes from calibration. It is not a
    selection rule, so it stays out of the selection config.
  - `selection.ts` holds `selectTags(candidates, context, rules)` for one document, where
    candidates are `{concept, score}` on the anchored scale. Beside it, a thin
    `tagMatrix(matrix, floor, rules)` serves the golden test now and the scheme pass later.
- **Configurable from the start.** `SelectionRules` is `{bands, minimum, specificity}`.
  `DEFAULT_SELECTION_RULES` holds the research's values: 3 tags at ≥ 0.45, then 3 more at
  ≥ 0.54, at least one tag, and the narrower concept wins. A pure validator returns problems
  (a band minimum that falls, a count below one) instead of throwing deep inside selection, so
  a configuration UI can show what is wrong.
- **Two prototype options are dropped: `ruleOfN` and `combine`.** Neither was used from v2 on.
  The prototype throws if `ruleOfN` is set, and keeps `combine` only to reproduce old runs.
  Leaving them out means nobody has to learn options that do nothing.
- **The broader relation is every broader, not just the first.** The type is
  `broaderOf: ReadonlyMap<string, readonly string[]>`. v5's matrix records one parent per
  concept, so the golden test passes either way. SKOS has no "first" broader, and polyhierarchy
  is still open, so the type shouldn't close the question. **Decided: every broader.**
- **Slots are structured values, not strings.** A slot is `{kind: 'band', band: 1}` or
  `{kind: 'minimum'}`, with kinds for existing and sticky tags added later. The golden test maps
  them to v5's `'band 1'` and `'minimum'`.
- **The evidence stays frozen where it is**, rather than being copied into `src/`. *Corrected
  while building it:* I had planned to read it with `fs`, but this project has no Node types, so
  that fails typecheck. The test imports the JSON instead, which TypeScript 5.9 allows here
  because `module: preserve` implies `resolveJsonModule`.
- **Each rule also gets small hand-built fixtures**, because the golden test proves the whole
  and not the parts. Covered: a score exactly on a band edge, the fill stopping at the first
  miss, specificity's re-fill, and the minimum tag never landing beside another tag.

**What v5 exercises, measured.**

| Rule | In v5 |
|---|---|
| Band 1 | 190 tags |
| Band 2 | 29 tags |
| The six-tag cap | 8 documents at the cap |
| The minimum tag | 6 documents |
| Specificity | changes the tags of 19 documents |

**What v5 doesn't exercise:** existing (author) tags, sticky tags, exclusions, field limits and
single-reference fields. Those make up piece 2, because the direction changes their meaning from
the prototype's (D10).

**Not in this piece:** calibration, the strength tiers, the chunker. Each is pure and follows in
phase 1.

## 2. Inventory by scenario

For each scenario: **inputs** (what Auto Tag asks the user), **checks** (what it confirms
before it runs), and **outputs** (what it shows). No layouts.

### Scenario 2: Scheme

**Inputs**

- **Which document types to tag.** The choices are the types with a field bound to this scheme
  and Auto Tag on. Where a type has more than one such field, also which field.
- **Which documents:** all of them, only untagged ones, or only those changed since the last
  run.
- **Existing tags:** re-evaluate them, or keep them all (D13). For every field.
- **Matches:** only Strong ones, or any match, which also gives an empty field its minimum tag
  (D13). For every field. On a single-reference field, these two are the direction's "replace or
  not" and "only a strong match, or tag every field".
- **Per proposal in review:** exclude a proposed term, so it's never proposed again for that
  field; mark a kept tag sticky. Either undone with one click (D13).
- **Selection rules and bands.** They show their defaults, or this scheme's calibration, and
  they are editable if they are set per scheme (D4).
- **Where to stage the changes:** a Release (a new one with a title, or an existing one) or the
  review screen (D7).
- **Recalibration**, when a calibration already exists: keep the current floor and bands, or
  re-derive them from this pass (D12).
- **Confirming the cost.**

**Checks**

- Auto Tag is on in the plugin config.
- Embeddings are enabled, with status `ready`, not `updating` or `error`.
- **The projection fits.** It must embed `skosConcept`, since the self-match needs each
  concept's own document in the results. It must embed each type offered, and must leave the
  score record out. A type the projection doesn't embed can't be selected, and shows a
  configuration message instead.
- **Each field:** whether it is an array or a single reference, its `Rule.max`, and whether it
  is read-only.
- **The concepts.** Each has a `prefLabel`, which is already required. Concepts without a
  definition or an example are listed: they get poorer results, but they aren't blocked.
  Whether top concepts are candidates is D11.
- **Fingerprints:** which concepts and documents changed since the last run. Unchanged ones are
  skipped.
- **The cost:** estimated searches, one per concept queried, against the per-run cap.
- **When staging to a Release:** that Releases can be used here, and which documents already
  have a version in the target release. Creating a version isn't idempotent.
- **Documents with drafts:** the seed is the draft. Say so, because the draft's content then
  goes into the release.

**Outputs**

- **Progress:** searches spent, against the estimate.
- **Calibration:** the floor and each band's threshold, with the share of pairs above each. On
  a recalibration, the previous values beside them.
- **Per document:** tags added, tags bumped (and what bumped them), tags kept, each with its
  strength tier. Also documents left unchanged, and documents where the field's limit kept a
  tag out.
- **Summary:** documents changed, tags added and removed, concepts that tagged nothing, and
  documents left with only their minimum tag.
- **Problems:** concepts skipped for having no self-match (for example, one created moments ago
  and not yet embedded), and documents that failed to write.
- **Where the changes went:** the release, or the review screen.

### Scenario 1: Resource

**Inputs**

- **Find matches**, when there are none. **Refresh matches**, when the document's or a concept's
  fingerprint has changed.
- **Apply strong matches**, when some are Strong. **Apply all matches**, when there are any. The
  chips mark only what the selection picks, so both apply chips and stay within the field's
  limit and the selection rules (D6).
- **Per term**, where Auto Tag is on: apply or remove it (today's click). Mark an applied term
  sticky, or exclude a recommended one; undo either with one click (D13).
- **Confirming the cost.** A typical document costs about 16 searches, and at most about 40. A
  confirm on every Find matches may be too much friction. One option is to show the estimate on
  the control and confirm only above a threshold. Your call when you design it.

**Checks**

- Auto Tag is on for this field and in the plugin.
- **The scheme is calibrated**, meaning a Scenario 2 pass has run. I recommend making this
  required. Without it there is no floor to anchor scores to, and the research's 4.9 belongs to
  another index. The message tells the user to run the scheme pass first.
- The document's type is embedded, and embeddings are `ready`.
- **The document's fingerprint against the stored one.** If unchanged, matches come from stored
  scores and cost no searches.
- **Embedding lag.** Sanity's docs say an edit can take up to about a minute to reach the
  index, so scoring right after an edit scores the old text. Check `_updatedAt`, then wait or
  warn.
- **Which version is scored:** the draft the form shows, since drafts are embedded in their own
  right. Whether release versions are embedded at all is unmeasured.
- **The content fields have text to chunk.** The over-query rule applies: when the chunk
  queries plus the shortlist would cost at least as much as the concepts in play, every concept
  is scored forward instead.
- The field's `Rule.max` and current count, whether it is an array or a single reference, and
  whether it is read-only.
- This field's sticky and excluded marks, from the records. Removing a term by hand records
  nothing, so a removed term can come back as a match (D13).

**Outputs**

- **Strength chips on terms in the tree:** "Strong match" and "Good match", only on the concepts
  the selection picks into a band slot (D6). The tree also shows which terms are applied and
  which are sticky.
- **A stale state** when a fingerprint has changed.
- **Searches:** what the action will cost, and what it spent.
- **After Apply strong matches or Apply all matches:** what was added, and what a limit held
  back.
- **Problems:** not configured, type not embedded, scheme not calibrated, a concept skipped.

### Scenario 3: Concept

**Inputs**

- **Run for this concept**, when it is new or its text has changed.
- **Which scheme's calibration and fields**, when the concept is in more than one scheme. Its
  fields are those bound to any scheme that lists it.
- **Over a field's limit:** bump the lowest-scoring tag that isn't sticky, or leave the document
  out. Chosen per document in review.
- **Where to stage**, as in Scenario 2.

**Checks**

- **The concept's fingerprint has changed** since its last run. If it hasn't, there is nothing
  to do and nothing to spend.
- **Which version of the concept is the query, published or draft.** The self-match must come
  from that same version's own document, and a draft concept is a separate document in the
  index. Unmeasured.
- Calibration, embeddings readiness and the projection, as in Scenario 2.
- **The cost:** one search.

**Outputs**

- Documents it would tag, each with its strength tier.
- Documents where it would bump another tag, and which tag.
- Documents where re-evaluation would remove it, because its text changed and its score dropped.
- Documents over a field's limit, with the choice above.
- **A governance preview:** "would tag N, bump M, drop K".
- Where the changes were staged.

## 3. Decisions that block later pieces

Each has a recommendation. **Seam** marks the ones the ground rules make yours.

### D0. v1's scope

The direction assumes v1 is the calibrated tagger passing the golden test, plus Scenarios 2
and 1, with Scenario 3 in a later release. You didn't answer this one. **I recommend confirming
it as written.** The plan below follows it.

### D1. The dev corpus and its projection

*Refined by D18 (2026-12-07): the corpus lives in its own private dataset, `autotag`, not in `dev`.*

**The corpus.** Two options:

- **(a) Write a corpus for dev.** About 60 to 80 articles with Portable Text bodies broken by
  headings, 2,000 to 6,000 characters each, enough to exercise the chunker. They would be in a
  domain dev already covers (Educational Resources, history and anthropology), with a scheme of
  about 40 concepts that have genus–differentia definitions and examples. I draft them; you
  review the vocabulary. The content becomes dev's own, and it is a corpus independent of the
  site, which is the reproducibility test the README asks for.
- **(b) Copy in the site's 73 pieces and its Topic scheme**, from an export you make. Results
  could be compared with v5. But it isn't an independent test, it needs the site's data read
  (by you), and dev is a **public** dataset (`aclMode: public`), so anyone could read the copy.

**I recommend (a).** The golden test already proves the port faithful to v5, and stream 1
already measured how two indexes of the same content compare (rank correlation 0.95 to 0.97).

**The projection.** Make it type-conditional: concepts as now, plus
`_type == "article" => { title, shortDescription, body }`. Two things to measure first: whether
a projection can flatten Portable Text, and what the index actually embeds. The first search's
`_embeddings` metadata shows the second. Changing the projection triggers a re-embed, which is
free (`embeddings-writes`), and a short `updating` window. It is a write to the dataset's
settings, so it needs your go-ahead, or you can run
`sanity datasets embeddings enable dev --projection='…'` yourself.

**The cost of developing on it.** A scheme pass costs one search per concept, about 40 here.
Calibration work will need several passes. Expect roughly 200 to 400 reads across phases 2 and
3, each stated before it runs.

### D2. A readiness check that spends no searches

**Found: the settings endpoint answers it, at no cost.**
`GET /projects/:projectId/datasets/:name/settings/embeddings` returns
`{enabled, projection, status}`. From the Studio, that is
`client.withConfig({useProjectHostname: false}).request(…)`.

**Deciding whether a type is embedded**, without parsing GROQ in the plugin: run the projection
as an ordinary query against one document of each candidate type,
`*[_type == $type][0] <projection>`. An empty object means the type isn't embedded. The same
evaluation also yields the document fingerprint (D3).

**Three things to measure before relying on it:**

1. Whether an editor, and not only an administrator, may read the settings endpoint. If not,
   the check reports "unknown" and lets the user go on with a warning. **Decided:** a run is
   allowed, and concepts or documents missing from the results are reported afterward. *Measured
   2026-12-07 (#204): as an administrator, `/datasets/<name>/settings/embeddings` on the project
   host answers `{enabled, projection, status}` at API version `2025-02-19`, for `autotag` and
   `dev`. An editor's access is still unmeasured, and a refusal answers "unknown".*
2. Whether GROQ accepts the projection string inside a regular query. *Measured 2026-12-07: it
   does. On `autotag`, a covered type returns its fields, and a type the projection leaves out
   returns `{}`. A covered field that's empty comes back `null`, so a covered type always returns
   its keys, and one sample document per type is enough.*
3. Whether an empty projection result really means "not embedded". The docs say types left out
   of a conditional projection aren't embedded. Confirming it costs one or two searches, in
   phase 2. *Measured 2026-12-07 (#204), and it doesn't: see D19.*

### D3. The score record (seam)

**Two types, following the plugin's `skos` prefix (Andy).** One record per concept and one per
scheme. Concept and scheme ids are distinct UUIDs, so both use the id `autoTag.<owner's
published id>`, and the type tells them apart. Sanity's docs say any id containing a dot is
private in a public dataset, so scores stay out of anonymous reads. How the `published` and
`drafts` perspectives treat a prefix other than `drafts.` is undocumented, so that needs
measuring.

**Names: `skosConceptAutoTag` and `skosConceptSchemeAutoTag` (confirmed).** Each names the
feature that owns the record, and they match the `autoTag` config key and id prefix. The
alternatives considered:

- `skosConceptData` misleads, because the concept's data is `skosConcept` itself.
- `skosConceptTagScores` undersells the decisions the record also holds, and
  `skosConceptSchemeTagRules` undersells the calibration.
- `skosConceptRecord` says nothing about what is recorded.

**One caution about the prefix:** anything that later treats `skos*` types as SKOS classes,
such as a JSON-LD export or a `_type match "skos*"` filter, has to leave these two out.

**Fields.**

| Field | Holds |
|---|---|
| `concept` | The concept's published id, as a **string, not a reference** (see below) |
| `queryFingerprint`, `self`, `scoredAt` | What was queried, its self-match, and when |
| `scores[]` | `{doc, raw, docFingerprint}` per document, with `doc` as a string id |
| `marks[]` | `{doc, field, kind: 'pinned' \| 'blocked', at}`: explicit marks only (D13). Named `decisions[]` until D16 |

*Extended by D39 (2026-12-14): each score names the schemes that kept it, `keptBy`, and the record
names the schemes that have searched its current query, `scoredFor`.*

- **Why strings and not references.** A reference would make Stats and Tagged Resources count
  the record as a tagged resource, since both use `references()`. A strong reference would also
  stop anyone deleting the concept, and every scored document would list the record as
  referencing it.
- **Raw scores, not anchored ones.** Anchoring needs a scheme's floor, and a concept can sit in
  two schemes, so scores are anchored when they are read.
- **A per-scheme record, which adds to the direction (agreed).** It holds calibration (floor,
  thresholds, the share of pairs above each, when, how many pairs) and any rule overrides
  (D4), in its own type (see Names above).
- **Decisions could also carry the field's path.** That is cheap insurance without per-field
  records. It is optional, since you ruled out per-field records.

**The size bound.** Keep **each document's** top 12 concept scores (the README's "top dozen or
so"), not each concept's top K documents. A concept-side bound can drop a document's best
concept, which the minimum tag and re-evaluation both need. In the worst case, a hub concept
holds one entry per document in scope, about 1 MB for 10,000 documents. Records could be split
into pages if that ever matters. Calibration needs the full matrix only in memory during a pass,
so the full matrix is never stored.

**Fingerprints.**

- **A concept's** is a hash of the exact query text sent. Any change to the fields, their order
  or the recipe then re-queries the concept.
- **A document's** is a hash of its projection output, which is what the index embeds. With no
  projection, it falls back to the whole document minus system fields and tag fields.
- **The self-match doubles as a canary.** Store `self` and compare it on each query. A move
  beyond run-to-run noise (0.002 in the research) means Sanity has changed its embedding model,
  and recalibration is the answer.
  *Measured 2026-12-07 (D20): two queries in a row moved a self-match by 0.0023 and a document's
  score by 0.0032, so the canary's threshold needs to sit well above 0.002, say 0.01.*

**Gating.**

- The type is registered only when `taxonomyManager({autoTag: …})` is set.
- It stays out of the create menus through `newDocumentOptions`, as the concept template
  already does.
- It stays out of search through `__experimental_omnisearch_visibility: false`. To measure.
- It stays out of the projection: readiness warns when a projection would embed it, for example
  when there is no projection or it isn't type-conditional.
- **Structure is the open part.** The plugin's own tool lists only schemes and concepts. But a
  default `structureTool()` lists every document type, and Studio has no schema flag to hide
  one. Measure it in dev, which runs the default structure tool. If the type shows up, document
  the one-line structure filter, or find Studio's own convention.

*Superseded by D17 (2026-12-06): measured in the Sanity 6 bundle, the default structure does list
every schema document type, so the record types are not registered at all.*

### D4. The configuration surface (seam)

**Found: Scenario 2 can only see configuration the schema exposes.** Scenario 2 lists the
fields bound to a scheme by walking the schema with `useSchema()`. Props passed through a
wrapper component are invisible to that walk; that is how dev passes `semanticSearch` today:
`components: {field: (props) => <ReferenceHierarchyInput {...props} semanticSearch={…} />}`.
Even the field's scheme is hidden today, inside the filter's closure.

**Field options.** I recommend putting them in the filter helper, beside `expanded` and
`browseOnly`: `schemeFilter({schemeId: 'f3deba', autoTag: {contentFields: ['body']}})`.
`autoTag: true` takes the defaults; Auto Tag is off when `autoTag` is absent.

- The helper attaches its options to the function it returns. The walk can then read
  `schemeId` and `autoTag` without calling the filter, and the input reads them from the
  resolved result, as it already reads `browseOnly`.
- It is additive, and `branchFilter` works the same way.
- **The alternative is field `options.autoTag`.** That is Sanity's convention, but `defineField`
  types `options` for reference and array fields, so unknown keys are rejected without module
  augmentation. And an array's filter lives on its member, while `options` would sit on the
  field.

**Plugin options.** `taxonomyManager({autoTag: {rules?, searchCap?}})`. Setting `autoTag`
turns the feature on, which registers the record type and the panels. `rules` holds project-wide
defaults for the bands and selection rules.

**Per scheme or project-wide: both, layered.** Defaults come from the plugin config.
Calibration and any overrides are per scheme, kept in the scheme's record (D3) and edited in the
scheme's Auto Tag panel. That follows your lean toward per scheme, with project-wide defaults so
a developer can set house rules once.

**Scope:** in v1 the walk covers top-level fields of document types. Fields nested in objects
or arrays wait.

**Not blocking:** whether the concept query's field order matters. Your order is example, label,
definition, scope note. The research combined all four into one query, where order may not
matter. Testing it costs a full pass per ordering, about 40 searches each on dev.

### D5. Reading `Rule.max`

**Found: there is no public API for it.** `sanity` exports neither its `Rule` class nor
`normalizeValidationRules`. `@sanity/types` declares `Rule._rules`, where
`{flag: 'max', constraint}` lives, as `@internal` and deprecated.

**I recommend a pure reader in the core, written defensively:**

- A number is the limit.
- A field reference, a nested `all` or `either`, a function it can't evaluate, or anything else
  it can't read means "no limit found". The panel says so, and the selection rules' cap applies
  (six by default). **Decided.**
- A single-reference field's limit is 1, from its kind.

**Measure first** what a compiled field's `validation` holds by the time `useSchema()` returns
it: an array of `Rule` instances, or the original function. dev's `topics` field
(`rule.required().max(2)`) is the test case.

*Measured 2026-12-07 (#202):* a compiled schema keeps `validation` as the function written, so
there are no `_rules` to read. The reader calls the function with a stand-in rule that records
`max()` and `length()` and returns itself, so any chain completes. Rule objects that already hold
`_rules` are read too. It takes the smallest limit, and reads a warning-level `max` as the limit.
A field reference, a custom validator, or validation that throws without its context reads as
no limit.

### D6. The strength scale (seam)

**Decided (Andy): two tiers, shown only on matches that clear a band.**

| Tier | Scores | Chip |
|---|---|---|
| **Strong match** | at or above the highest band's minimum (0.54 by default) | green fill |
| **Good match** | at or above the lowest band's minimum (0.45) | green outline |
| *no chip* | below every band | nothing |

A score below every band carries no recommendation of any kind. That holds for a tag already on
the document (an author's low-scoring tag, or a minimum tag) as well as for a candidate.

- The tiers are still the bands, so there are no new numbers to calibrate, and a recalibration
  moves the tiers with the bands.
- Configuring more than two bands still gives two tiers.
- **Chips mark only what the selection picks (Andy).** A chip goes on a concept the selection
  puts in a band slot, tiered by its score. A concept that clears a band but loses out (to a
  full field, or to a narrower concept) carries no chip. Neither does a minimum tag, which sits
  below every band.
- **The controls use the same words (Andy):**
  - "Apply strong matches" applies the Strong chips.
  - "Apply all matches" applies every chip.
  - "Find matches" and "Refresh matches" replace "Generate" and "Refresh recommendations".

  Because chips follow the selection, both apply controls stay within the field's limit and
  the selection rules without any further logic.
- In v5's matrix, 3.5% of pairs are Strong and the next 10.2% are Good.

### D7. The write path for staging, and the review screen (seam)

**A pure plan first.** For each document it records the field, the tags before and after, the
seed (draft or published), and the reasons (scores and tiers). Two writers consume it, through a
new port member, `useApplyTagPlan`.

**The Release writer.**

- For each document, first check whether it already has a version in the target release.
- If it has none, create one with `sanity.action.document.version.create`, seeded from the
  draft if there is one and from published otherwise, with the new tags applied to the seed.
- If it has one, edit that version with `sanity.action.document.edit`.
- This deliberately differs from the structural planners, which seed from published
  (ADR 0005 and ADR 0008).

**The review screen.**

- **Proposals are derived, not stored.** They are the stored scores and the rules, applied to
  the current tags, so the screen can be rebuilt at any time for nothing.
- **Accepting** writes the field with `sanity.action.document.edit` on the draft. That creates
  the draft from published if needed, as the form would.
- **Rejecting** records an exclusion in the concept's record.
- **The document opens in the adjacent pane**, which is a job for the pane router, as
  `ConceptDetailLink` already does.

**Which first.** I recommend the Release writer, since dev can create releases and Studio's
release view then serves as the review for free. The review screen follows right after. Both
belong in v1, since Releases are a paid feature on most plans. How to detect whether Releases can
be used, without trying, waits on your question to Sanity.

**ADR 0008's two choices.** The seed is the draft, as the direction says. Stats in the drafts
view says nothing new for now; instead, the run's output names the release.

### D8. Removing the old suggestions (seam, breaking)

**What goes:**

- the `semanticSearch` prop on both inputs
- **`TreeView`'s `conceptRecs` and `recsError` props.** `TreeView` is a public export, so these
  are breaking too, and the direction's list doesn't name them
- the types `SemanticSearchConfig` and `ConceptRecommendation`
- `useSemanticRecommendations`: the hook, the port member, and the adapter's implementation
- `core/semanticRecommendations` and `core/tree/annotateRecommendations`
- `recommended` on tree nodes, and the chip it draws (`ConceptSelectLink`, `ConceptDetailLink`,
  `useSelectedStyle`)
- `FakeDataPort`'s support for it
- dev's two `semanticSearch` fields
- ADR 0002, marked superseded, and ADR 0001's list of port members, updated

**What stays:** `hasMatchingDescendant`, which `revealSelected` also uses.

**When:** second, as its own PR, right after the golden test.

- That is before anything touches `HierarchyInput` or the tree's chips, so Scenario 1 builds on
  a clean input instead of working around the old path.
- It is before new port members, so the port and the fake shrink before they grow.

It is one `feat!:` commit with a `BREAKING CHANGE:` footer. It ships when the branch merges,
in one major release with Auto Tag.

### D9. How pieces land

- **Issues.** One issue for the stream, assigned to you, with an issue per piece as its
  sub-issues.
- **Each piece:** a branch named `<type>/<issue#>-<slug>` off `feat/embeddings-tagging`, a PR
  into it, a merge commit, and `Closes #<piece>` in every commit body.
- **When issues close.** GitHub closes an issue only when the closing commit reaches the default
  branch. So the piece issues stay open until the feature branch merges to `main`, which is when
  the feature ships anyway. Their changelog lines appear then too.
- **Commit types.** `test:` or `refactor:` for core pieces that change nothing public, `feat:`
  for user-facing ones, and `feat!:` for the removal. They all go out in one release at the
  final merge.
- **The branch needs a push** before the first PR.

### D10. Existing tags (found)

**The direction changes what existing tags mean, compared with the prototype.** The prototype
keeps every author tag and never bumps one. The direction re-evaluates existing tags and lets a
stronger match bump one, unless it is sticky.

**I recommend the research spec's incremental bump.** An existing tag that isn't sticky stays
unless a candidate outscores it for a full slot; it is never removed just for scoring below a
band. That keeps an author's confident low-scoring tag unless something clearly better needs the
slot, and the sticky mark protects a tag absolutely. This is the core question of piece 3.
**Decided, and refined by D13.**

### D11. Top concepts (found)

**The research never let top concepts be candidates.** Its seven were grouping concepts with
children. But dev has flat schemes: Audience is three top concepts with no children, and
excluding them would leave nothing to tag with.

**I recommend:** by default, a top concept with narrower concepts in the scheme is not a
candidate, and a top concept with none is. Configurable.

### D12. Calibration drift (found; it shapes the calibration piece)

**Measured on v5's own matrix:** ≥ 0.45 covers 13.7% of pairs and ≥ 0.54 covers 3.5%, not the
15% and 5% the bands were chosen for. The bands were set from the October spike and then held
fixed while the vocabulary improved. Re-deriving them from v5's percentiles would give 0.443 and
0.519. So percentile calibration is a moving target, and it moves as definitions get better.

**Decided: calibrate on the first pass, then hold the values** until the user chooses to
recalibrate. The panel shows what today's percentiles would give.

**For the floor:** the spike's 4.9 sat 0.08 to 0.14 below the lowest raw score (4.98 then, 5.04
in v5). **Decided rule:** the pass's lowest raw score, rounded down to one decimal, tested against
both. Applied to v5's own matrix it gives 5.0, not 4.9. That doesn't touch the golden test,
which takes v5's floor as given, but the calibration piece's test should expect 5.0.

### D13. Explicit marks: sticky and excluded (2026-12-06)

*Renamed by D40 (2026-12-14): sticky is now **Pinned**, and excluded is now **Blocked**, in the UI, the
docs, and since 2026-12-24 the code and the records.*

**Decided (Andy): Auto Tag reads nothing into tags an author adds or removes by hand.** Only two
explicit marks carry intent:

| Mark | Set on | Means |
|---|---|---|
| **Sticky** | an applied tag | Auto Tag never bumps it |
| **Excluded** | a recommended term, not applied | Auto Tag never proposes it again |

- **Per document and field.** dev's article has three fields on one scheme, and a term excluded
  from Topics may still suit Primary topic. Each record entry names its field path.
- **Visible and easy to undo.** Each mark shows where its term shows, and one click undoes it.
- **Two earlier rules go.** "A removed tag is never proposed again" is replaced: removal by hand
  is just removal, and Exclude is how an author says no. The records' `added` kind is dropped.
- **Removing a sticky tag by hand clears its mark.** Re-adding the term later starts unmarked.
- **Applying an excluded term by hand clears its exclusion (Andy),** so a field never holds an
  excluded term. The term isn't made sticky; the author marks it so if they want to.
- **Both clearing rules live in the core** (`core/autoTag/marks`, `staleMarks`): the write that
  changes a field clears the marks the change made stale.

**How selection treats a field's existing tags:**

- **Sticky tags keep their places**, first.
- **Every other existing tag faces every rule except the band thresholds.** It is never removed
  for scoring low (D10). It goes only when stronger matches need the room in a full field, or
  when a narrower concept earns a place ("replaced by its narrower term").
- **An existing tag with no score in the run** (its concept is outside the scheme, say) is kept
  and never bumped, since there is nothing to compare it with.
- **The field's limit caps the total.** At the limit, Auto Tag bumps no more tags than it adds, so
  a full field only ever trades a weak tag for a stronger one. A field already over its limit
  before a run is reported, not trimmed.
- **The narrower-concept rule applies between existing tags too.** A field holding both a concept
  and its broader term loses the broader one on re-evaluation, even with nothing added. Sticky,
  or the "keep" option, keeps both.

**Two run options, for every field:**

- **Existing tags:** re-evaluate them, or keep them all.
- **Matches:** only Strong ones, or any match. Any match also lets the minimum tag fill an empty
  field.

On a single-reference field (limit 1), these two are exactly the direction's options.

### D14. Calibration details (2026-12-06)

**Decided (Andy), for piece 4:**

- **Each band carries a target share** of all concept–document pairs, in the selection rules and
  configurable like the rest: 15% for band 1 and 5% for band 2 by default. Calibration sets each
  band's minimum so that its share of pairs clears it.
- **Calibrated minimums are rounded to two decimals,** so they read as 0.45 and 0.54 did.
- **A pass over fewer than 20 documents is flagged thin.** It still calibrates, and the panel
  warns before the result is used.

**Measured on v5's own matrix:** floor 5.0 (its lowest raw score is 5.04), minimums 0.43 and
0.51, cleared by 751 and 241 of 4,964 pairs (15.1% and 4.9%). The research's 0.45 and 0.54 at its
floor of 4.9 clear 13.7% and 3.5%: the drift D12 holds calibrations against.

### D15. Chunks and the shortlist (2026-12-06)

**Decided (Andy), for piece 5:**

- **A section split across chunks repeats its heading** at the start of each, so every query
  keeps its topic.
- **The shortlist keeps 15 concepts by default,** configurable per scheme with the other rules.
  The research found 15 reproduced v5's tags on 68 of 73 documents, and 20 on 72, at about five
  more searches per document.
- **A field's existing tags are always scored forward** beside the shortlist, so re-evaluation
  compares them on the same scale as new matches.

**The plugin's own defaults**, since the research's chunking script wasn't kept:

- **Paragraphs:** list items and blockquotes count; images, code and custom blocks are skipped.
- **Plain text** splits at blank lines, and each content field opens its own section.
- **An over-long paragraph** splits at sentence ends, then at word breaks.
- **The over-query rule** counts the shortlist at its worst (a search per chunk, plus the shortlist
  and every existing tag). So it only ever falls back to scoring everything forward, and its
  count is an upper bound for the estimate shown before a run.

### D16. Query order and the records' layer (2026-12-06)

**Decided (Andy), for piece 6:**

- **The query text keeps the research's order:** label, definition, scope note, example, joined by
  blank lines, as v5 was scored. Andy's preferred order puts the example first. Whether order
  matters in one combined query is unmeasured, so phase 6 measures it on the dev corpus, at
  about 40 searches per ordering, and switches if it does better.
- **Piece 6 splits.** 6a is the pure record layer: query text, fingerprints, record ids and
  shapes, and every change a run makes to a record. 6b registers the two record types behind the
  plugin's `autoTag` option, and is checked in the dev Studio.

**Drafted in 6a, and confirmed by Andy:**

- **The concept record's mark list is named `marks[]`**, not D3's `decisions[]`, to match D13's
  vocabulary.
- **Each document keeps its 12 best concepts' scores.**
- **Stale scores are ignored when read rather than deleted** (their document fingerprint no
  longer matches), and replaced by the next run that scores that document.
- **A changed query drops all of a concept's earlier scores**, since they answered another query.
- **The hash is cyrb53,** pinned by tests.

### D17. The records stay unregistered (2026-12-06)

**Measured in the Sanity 6 bundle** (`getDocumentTypes` in the structure tool): the default
structure lists every schema document type except `sanity.imageAsset`, `sanity.fileAsset` and
types declared in `document.singletons`. Singletons are one-document settings types, not record
stores. So a registered record type would appear as an extra list in every Studio running a
default `structureTool()`, and no schema flag hides it.

**Decided (Andy):**

- **The record types are not registered.** Content Lake needs no schema to store a document. The
  records are written as documents of types the schema doesn't know, so they never show in
  structure, search or create menus, and can't be hand-edited by accident. They can still be
  inspected with Vision (GROQ). This replaces D3's "registered only when Auto Tag is on".
- **The option takes `true` or an object.** `autoTag: true` turns Auto Tag on with the default
  rules. `autoTag: {rules}` also sets project-wide rule defaults, which a scheme's record can
  override (D4). Absent or `false` is off. Rules with problems throw when the Studio starts.

**Still to measure, with the first write (piece 8):** how the `drafts` and `published`
perspectives treat an `autoTag.` id, and that a client write of an unregistered type is
accepted.

*Measured 2026-12-07 (#206, D20): the write is accepted, and `raw`, `published` and `drafts` all
return an `autoTag.` record as written.*

### D18. The corpus gets its own dataset (2026-12-07)

**Decided (Andy):** the corpus (#195) goes in the plan's third dataset, not in `dev`. This
refines D1, which assumed `dev`.

- **Calibration stays clean.** A full pass scores every document of the chosen type, so in `dev`
  it would also take in the test articles kept for vetting field permutations. On its own, the
  pass covers exactly the 73 corpus articles.
- **`dev` stays as it is:** Deep Scheme, Empty Scheme, the #173 release fixtures, and its
  concepts-only embeddings projection.
- **The dataset, `autotag`,** is private, with embeddings on and this projection, set when it was
  created on 2026-12-07:
  `{ _type == "skosConcept" => { prefLabel, definition, scopeNote, example }, _type == "article" => { title, shortDescription, body } }`.
  It leaves out `themes`, so tagging an article changes neither its embedding nor its
  fingerprint.
- **The dev Studio has two workspaces:** `dev` at `/dev`, and `autotag` at `/autotag`, whose
  `article` carries only the content fields and `themes` (#200).
- **The import** waits for its own go-ahead.

### D19. Coverage warns, never blocks (2026-12-07)

*Superseded by D74 (2026-12-18): measured on `dev`, a type the projection leaves out isn't
embedded, and every one of its documents scores 0. A tagged type or the concepts left out of a
projection now stop a run.*

**Measured on `autotag`, with Andy's go-ahead (2 reads).** The concept-scheme document is a type
the dataset's projection leaves out. Filtered to that one document, it scored **8.56** against
"archaeology and the human past", which matches its title "Human Past", and **5.98** against
"quantum chromodynamics and particle accelerator physics". The score follows the query's meaning,
so the document is almost certainly embedded from its own text. A fixed vector would also score
differently per query, but it would have no reason to favor the query matching the title. This
contradicts Sanity's documentation ("Document types not listed in the projection are not
embedded"). Most likely, a document the projection leaves empty is embedded whole.

**Decided (Andy): readiness warns, and never blocks.**

- **Coverage says how a type is embedded, not whether.** A type the projection names is
  `projected`. One it leaves out is `unprojected`: still taggable, with a warning that its
  embedding is the whole document's. The panel suggests adding the type to the projection. This
  replaces the direction's "a type that isn't in the embeddings index can't be selected".
- **The same goes for the concepts:** `concepts-not-projected` is a warning, not a problem.
- **What stops a run** is only embeddings off, updating or in error, or no field Auto Tag can
  write.

**Why it's safe:** every Auto Tag search is filtered, by type or by id, to the documents in scope
and the concept's own. A forward query scores content plus the concept's own document; a chunk
query scores the scheme's concepts. So nothing Auto Tag runs ever scores a scheme or a record,
embedded or not. **The projection still matters for quality:** it decides what text stands for a
document, and keeps tag fields such as `themes` out of the articles'.

**Still open:** whether Auto Tag's own records are embedded too, by the same fallback. It
doesn't touch Auto Tag's results, but anyone running an unfiltered semantic search would meet
them. Also, whether to report the gap between the docs and the behavior to Sanity. Both are
Andy's call.

### D20. The first searches through the port (2026-12-07)

**Measured on `autotag`, with Andy's go-ahead (5 reads).** The searches ran through the plugin's
own builders (`core/autoTag/search`) at API version `2025-02-19`, using Radiocarbon Dating and
the article written about it, "The Radiocarbon Revolution".

**Both query shapes push down,** read with `explain=true`. The forward search's filter
(`_id == $self || _type in $types`) and the chunk search's (`_id in $concepts`) each sit in a
`Fetch` with the score, the selection and the sort, so neither is a pipeline scan. `explain=true`
also returned the query's `result`, so it runs the search, and is presumably billed. It was
counted as one.

**The forward search:**

| | Value |
|---|---|
| Rows | 74: all 73 articles, plus the concept's own document |
| Self-match | 9.758 |
| Articles | 5.29 to 8.11, median 6.08: the research's scale, where a self-match was about 9.5 and documents 5 to 8 |
| The target article | 2nd, at 8.098, just behind another article on dating, at 8.109 |

**Narrowing agrees within noise, not exactly.** The same concept narrowed to the one article gave
a self-match of 9.760 (0.0023 off) and an article score of 8.095 (0.0032 off). The research found
a narrowed query's scores identical, then later called a 0.002 difference run-to-run noise. Two
queries in a row differ by that much here. Anchored, 0.003 raw is under 0.001, far finer than the
bands' two decimals, so it doesn't matter for selection. But the self-match canary (D3) needs a
threshold well above the noise, about 0.01.

**The chunk search:** the article's first of three chunks (1,741 characters) scored all 42
concepts. Radiocarbon Dating ranked first at 8.44, then Dating Methods (7.25) and
Dendrochronology (7.04). That's good recall.

**The records:**
- A `skosConceptAutoTag` written with `scoresWrite`, then marked with `markWrite`, was accepted
  though the schema doesn't know its type.
- `raw`, `published` and `drafts` all returned it as written, so a dotted `autoTag.` id gets no
  special treatment.
- An ordinary query by its type finds it. Leaving the type unregistered keeps it out of Studio,
  not out of queries.
- The test record was deleted afterward.

### D21. The first pass over the dev corpus (2026-12-07)

**Run with Andy's go-ahead: 36 reads.** `studio/fixtures/auto-tag-corpus/pass.ts --run` (#208)
scored Human Past's 36 candidate concepts against all 73 articles in `autotag`, one forward search
each. It then calibrated, tagged with the calibrated rules, and compared the tags with each
article's `intent`. The evidence is `evidence/autotag-pass-1.json`. The run also wrote 36 concept
records and the scheme's calibration to `autotag`, replacing D20's sample.

**Calibration** (D12, D14):

| | Floor | Band 1 (target 15%) | Band 2 (target 5%) |
|---|---|---|---|
| This corpus | 4.8 | 0.36, clearing 16.1% | 0.43, clearing 5.1% |
| v5's own matrix | 5.0 | 0.43 | 0.51 |
| The research's held values | 4.9 | 0.45 | 0.54 |

The mechanism carries over: the shares land within a point of their targets. The thresholds
don't. This corpus's anchored scores sit lower, so values carried over from another index would
cut too high. That is what the README warned ("any other dataset calibrates from its own
matrix"), now measured.

**Against the articles' intents.** These are the concepts each article was written to be about:
a comparison, not ground truth. One article, `history-of-chess`, was written about none.

| | Calibrated | Research's held values |
|---|---|---|
| Main intended concept tagged | 58 of 72 | 56 of 72 |
| Any intended concept tagged | 67 of 72 | 68 of 72 |
| Intended concepts tagged | 94 of 168 | 74 of 168 |
| Tags in all | 206 | 98 |
| Articles left on the minimum tag | 2 | 17 |

Calibrating per corpus earns its keep. Held values from another index find about the same main
concepts, but leave most articles with one or two tags, and 17 with only their single best
concept.

**The 14 main-concept misses:**

- **3 can't be tagged at all.** Economy and Exchange, Technology and Material Culture, and Research
  Methods are grouping top concepts, so they aren't candidates (D11). 6 of the 168 intended
  concepts are like this.
- **4 are the narrower-concept rule at work.** Dating Methods gave way to Radiocarbon Dating and
  Dendrochronology. Seafaring and Navigation gave way to Maritime Trade, twice. Agriculture gave
  way to Domestication. In each case the intended concept ranked 1st or 2nd.
- **7 are real misses,** ranked 3rd to 19th. Funerary Practices missed on all three burial
  articles (Chinchorro, Sutton Hoo, the Terracotta Army). That is a concept whose text likely
  needs work, the kind of thing a Scheme Health panel would point to. Chinchorro's only tag is
  Dendrochronology, which is worth a look.

**Tags per article:** 47 articles have 3, 10 have 1, and 9 have 2. Band 2 filled only 16 slots,
as a top-5% band should.

**Corrected after the run, offline:** the comparison first read `history-of-chess`'s empty
`intent:` as one intended concept named `''`. The parser now skips empty labels, and the
evidence's `summary.intents` was recomputed from its own tags, with no search. The searches,
calibration and tags were unaffected.

### D22. The run engine and its cap (2026-12-07)

**Decided (Andy):**

- **A run is capped at 100 searches by default:** a full pass on a scheme of up to 100
  candidates, a tenth of the Free plan's monthly 1,000. It is set as `autoTag.searchCap` in the
  plugin's options, and a cap that isn't a whole number of at least one throws at start.
- **A run over the cap is refused.** The panel shows the estimate and the cap, and the run doesn't
  start: narrow it, or raise the cap.

**The engine** (`core/autoTag/run`, #210) is Scenario 2 without its UI. Drafted choices:

- **A full pass** when there's no calibration or the user recalibrates. Otherwise only what
  changed:
  - **Concepts:** one whose query text changed, or that has no record, is searched over every
    document.
  - **Documents:** a new or edited one, which no current record has scored, is scored the
    cheaper way. Either a forward search per other candidate narrowed to the stale documents, or
    each one's chunks plus a shortlist. Shortlisted concepts are grouped, so one forward search
    serves every document that shortlisted it.
  - **Nothing changed costs nothing:** every field is still planned, from stored scores.
- **Scores** are fresh where searched, and stored where both fingerprints still match.
- **The estimate is an upper bound.** It counts the shortlist at its worst.
- **Retention:** each document keeps its 12 best concepts. A concept re-queried alone is kept for
  the documents where it ranks among those, but other concepts' entries aren't evicted. A
  document can briefly hold one more until the next full pass, which avoids rewriting other
  concepts' records.
- **A recalibration reports drift:** the share of the new pass's pairs at the held minimums.
- **A concept with no self-match, or one not above the floor, is skipped** and listed. That
  covers a concept created moments ago and not yet embedded.

### D23. A run's inputs, checked (2026-12-07)

**The reads** (`core/autoTag/runQueries`, #212) are two ordinary queries, so they cost no
search:

- **The scheme's concepts:** their text, whether each is a top concept, and their broader concepts
  within the scheme. Whether a concept has narrower ones is worked out from the others.
- **The documents in scope:** each one's terms per field, its content fields' text chunked, and
  its fingerprint. The fingerprint is of exactly what the index embeds. The query evaluates the
  dataset's projection on each document (`@{…}`). With no projection it takes the whole document,
  less system fields and the fields being tagged.

They reach Studio as two read-only port members, `useReadSchemeConcepts()` and
`useReadRunDocuments()`.

**Checked, no search.** `pass.ts --check` read `autotag`'s inputs this way. That is 42 concepts,
73 articles and 36 records. It planned a run with the engine and assembled every field from stored
scores alone.

| | Result |
|---|---|
| Plan | No pass: 0 searches, 0 stale concepts, 0 stale documents |
| Tags against the first pass (D21) | The same on 73 of 73 articles: concepts, order, slots, and scores to four places |
| Record writes planned | 0 |

**This test is independent of the first pass.** The first pass fingerprinted each article from
the fields the projection names, picked out by hand. This check had the query evaluate the
projection instead. All 73 fingerprints agree, so the in-query route is measured and not assumed.
The same holds for the concepts' query fingerprints. Records, fingerprints, retention and assembly
are checked together, end to end.

**Still open:** concepts and documents are read under the `drafts` perspective, while what the
index scores under that perspective is unmeasured. `autotag` has no drafts, so this check can't
tell. The staging writers will measure it.

### D24. Driving a run (2026-12-07)

**Decided (Andy):**

- **Records are written when the searches finish,** before anything is staged. The spend is kept
  even if the user closes the panel or stages nothing, and the next run plans from stored scores.
  Records hold scores, not tags, so no content changes.
- **A canceled or failed run writes nothing.** It stops and says how many searches it spent. On a
  first full pass, partial scores couldn't be used anyway, with no calibration to hold. *(Replaced
  by D66 and D67, 2026-12-18: a run saves the rounds it finished as it goes, and when it stops.)*
- **Searches go one at a time,** as the first pass sent its 36. Progress is exact, and nothing
  bursts against rate limits nobody has measured. The first real run in the panel gets timed,
  and pacing is revisited if it's slow.

**The shape** (#214), Scenario 2 without its panel:

- **`core/autoTag/drive`** sends the engine's searches in order: first searches, chunk searches,
  then the shortlist searches their answers call for. It's given the search functions, so it's
  pure and tested directly. It reports progress, and stops between searches when aborted.
- **`useSchemeRun`** wires it to the port, in two steps:
  - **Preparing is free.** It reads the settings, the scheme's concepts, the documents and the
    records with ordinary queries, then plans. That gives the estimate, or a refusal over the cap
    (D22).
  - **Starting spends.** It's allowed only from a prepared plan within the cap. It assembles,
    writes the records, and ends done, canceled or failed.
- **A run scores every document in scope,** because calibration and the stored scores need all
  of them. The inventory's "which documents" choice filters what gets staged. "Changed since the
  last run" is already what an incremental run spends on.

**Drafted along the way:**

- **Progress counts answered searches** against the estimate. On the shortlist path the estimate
  tightens from the plan's upper bound to the exact count once the chunks have answered.
- **`spent` counts every search sent,** a failed one included, since it may have been billed.
- **If the records can't be written, the run still ends done,** with the error beside its
  outcome. The tags can still be staged, but the next run pays again.
- **Closing the panel mid-run cancels it,** so nothing is written. *(Replaced by D25: a run keeps
  going while the user moves around Studio.)* A failed read ends the run as failed, having spent
  nothing.

**Still open:** when the settings can't be read (D2, D17), the projection is unknown. The run
then fingerprints whole documents, which won't match records fingerprinted from the projection.
Every document looks edited, and the estimate shows that cost. It's honest, but it could
ping-pong between an editor's runs and an administrator's. It's worth settling once editor access
to the settings is measured.

### D25. Leaving mid-run (2026-12-08)

**Decided (Andy): a run keeps going while the user moves around Studio.** As #214 built it,
`useSchemeRun` cancels when the panel unmounts. That happens on switching to another view of
the scheme, closing the pane, opening another tool, or leaving Studio. A warning can't cover
most of those (checked in Studio 6.20):

- **Leaving the page** (closing the tab, reloading, going to another site) can be warned about.
  The browser's `beforeunload` shows its own "Leave site?" dialog. Browsers no longer show custom
  text there.
- **Moving within Studio can't.** Studio's router is client-side, so `beforeunload` never fires,
  and Studio offers no hook to intercept or block navigation. It uses `beforeunload` itself only
  to disconnect presence. Intercepting its links or history calls would be fragile.

**So the run is held above the view,** in a component the plugin mounts around the Studio
(`studio.components.layout` or `provider`, both in Studio 6.20's plugin API). The panel shows
whatever run is in progress. Moving around Studio cancels nothing. Coming back to the panel shows
its progress, and a toast says when it finished, with its records already written (D24). **Only
leaving the page ends a run, and the browser's dialog warns first.** The panel's design needs a
place for a run in progress.

**Built (#217):**

- **Where it lives:** `SchemeRunProvider` is mounted through `studio.components.layout`, only when
  Auto Tag is on. The docs call the layout the Studio's root UI component, and wrapping its
  default render in a provider is the documented use. `useSchemeRun` reads it for one scheme.
- **One run at a time.** While one scheme's run is preparing or searching, another scheme's
  panel sees it as `busy` and can't prepare. When it ends, the next scheme's prepare replaces it.
  That run's records are already written, so its own panel can plan again from them for free.
- **A toast when a run ends:** done, canceled or failed, with the searches spent. The wording is
  a draft until it's approved in Figma with the panel's copy.
- **What still ends a run:** leaving the page, where the browser asks first, and most likely
  leaving the workspace. Switching workspaces should unmount the layout, but that isn't checked
  yet. Neither writes anything.
- **The settings are read when the Studio loads,** not when the panel opens, since the holder
  sits around the layout. That is one ordinary request per Studio load with Auto Tag on, and no
  search.

### D26. Matches are chosen at staging (2026-12-08)

**Decided (Andy):** the scheme panel doesn't ask "all matches or strong only" before a run. The
choice is made when staging, with **"Apply strong matches"** and **"Apply all matches"** (D6).
Seeing how many strong matches there are against all of them lets the user decide with the
numbers in front of them, and the run costs the same either way.

**What it changes:** the matches option affects only selection, never what is searched. So after
the searches the hook assembles the run twice from the same answers, once for each option, which
costs nothing. Each staging button can then show its own counts: tags added, documents changed
and tags removed. `useSchemeRun` takes the option at `prepare` today, so it moves to the outcome.
The existing-tags choice still comes before the run. It is just as free to defer, and could follow
if the design wants it.

**Built (#219):** a finished run holds both outcomes and a summary (`core/autoTag/summary`):

- **For each option:** tags added, documents that gain or lose a tag, and existing tags
  replaced.
- **The tier counts** are the tags applying all matches would add, by strength on the run's own
  calibration, with a field's minimum tag counted apart. Drafted: Andy's call on whether a
  refresh should also count tags kept in a band waits until the panel can be clicked through.
- **Concepts that matched nothing** are candidates no field picks under all matches, leaving out
  the ones the run skipped. **Documents on their minimum tag** have a field holding one.
- **Records are written once.** A test pins that both options write the same records.

### D27. Staging to a Release (2026-12-08)

**Decided (Andy):**

- **No which-documents filter in v1.** Applying stages every document the chosen option changes.
  The apply cards show the counts, and the review-by-document screen will give per-document
  control. The filter (all, untagged, or changed since the last run) came from the session-1
  inventory, not the brief, and the panel's design has no place for it.
- **One atomic request per document.** Each document lands whole or not at all, progress can be
  counted, a failure names its document, and rerunning is safe. The Actions API documents no
  limit on actions per request, so one request for everything would be untested.

**The write path** (Sanity's Actions API reference, read 2026-12-08):

- **The seed is copied, not held.** `sanity.action.document.version.create` takes `baseId` with
  `versionId` and copies the base. With `ifBaseRevisionId`, it fails if the base changed after
  it was read. So the version is seeded from the draft, or from published when there is no draft
  (D7), and a `document.edit` on the `versionId` in the same request sets the tag fields.
- **A document already in the release** gets the edit alone. That's what makes a rerun safe.
- **Creating a release is its own request:** release actions and document actions can't share
  one.
- **Whether a project can use Releases** can't be asked. The docs give no way, so the writer
  tries and reports a refusal. The review screen is the fallback (D7).

**Built (#221):**

- **`core/autoTag/stage`** holds every decision: the changes per document and field, the seed,
  each field's new value, and the actions.
- **In an array field,** the items for concepts that stay are kept as they are, keys and
  strength included, and added concepts are appended once. A reference to an unpublished concept
  is weak and strengthened on publish, as the Tree View's references are. A single-reference
  field takes its added concept, or is cleared when its concept is only removed.
- **A new release is created as `undecided`,** for the user to schedule or publish.
- **`RunFieldSpec` carries the field's kind,** reference or array, which the writer needs.
- **A document with no version left** is reported as failed, and nothing is sent for it.

**Checked on `autotag` (2026-12-08, no search, Andy's go-ahead):** `stage-check.ts` planned from
stored scores (0 searches), then sent the core's actions as the adapter does:

| Step | Result |
|---|---|
| Plan | No pass, 0 searches. All matches would change all 73 articles, whose theme fields are empty |
| Create the release, in its own request | Created |
| Stage three articles, one request each | `version.create` then `document.edit`, seeded from published, since the corpus has no drafts |
| Read the versions back | All 3 exist, copied whole (title and body), with the themes as planned |
| Stage one again | The edit alone, and its themes unchanged: no duplicate |
| The drafts and published documents | Untouched: the same revisions before and after |
| Archive, then delete the release | Both succeed, and nothing is left: no versions, no release |

**Not covered by the check:** seeding from a draft, since the corpus has none; a weak reference,
since every concept here is published; and a project that refuses Releases.

### D28. Applying a run (2026-12-08)

**Decided (Andy, as drafted):** a finished run is applied through the run holder, and **the
results stay, so it can be applied again**: the other matches option, or into another release.
Applying into the same release again only edits the versions already there (D27).

**Built (#223):**

- **`apply({matches, release})`,** where matches is strong or all, and the release is an
  existing one's id or a new one's title. A new release gets an id in Studio's form (`r` and eight
  letters and digits), created as `undecided`.
- **The changes come from that option's outcome** (`tagChanges`). The fields' kinds come from the
  specs the run was prepared with.
- **While staging,** the run shows `staging` with documents done out of total. It counts as busy,
  so no other scheme can prepare, and leaving the page asks first.
- **Afterward,** the run is `done` again, with `applied`: the option, the release, the documents
  staged, the ones that failed and why, and an error when staging stopped before any document, as
  a refused release does.
- **An option that changes nothing** creates no release, and says so.
- **A toast when staging ends,** with draft wording for Figma.

### D29. The panel's status data (2026-12-08)

**Decided (Andy):** the panel's status is **read when the panel opens, again when a run of the
scheme finishes or is applied, and on refresh.** It uses no listeners. An edit made elsewhere
while the panel is open shows on the next read.

**Built (#225):**

- **`core/autoTag/status`** puts what the tiles and the fields list show into one object:
  - the readiness report;
  - every field bound to the scheme, Auto Tag on or off, with its coverage and document count;
  - the concepts: total, how many can tag under the scheme's rules, how many only group others,
    and the candidates' missing definitions or examples, or text too long;
  - the scheme's calibration.

  Readiness's rule for a type's coverage is exported, so both use the same one.
- **`useCountDocuments`** counts documents per type in one ordinary query, each type passed as
  a parameter, under the panel's perspective.
- **`useAutoTagStatus`:**
  - It walks Studio's compiled schema, reads coverage, the scheme's concepts, the counts and the
    scheme record through the port, and merges the scheme's rules over the project's.
  - **The embeddings settings and the project's rules come from the run holder,** so the
    settings are read once per Studio load, not again by the panel.
  - It reads again only when a new finished state arrives, so staging between two doesn't
    trigger a read.

### D30. The scheme panel's workflow (2026-12-10)

**Decided (Andy), from his redesign in Figma.** The pane is "Auto Tag — Subjects First Run", and
the states drafted from it are in "Auto Tag — draft states for review". This supersedes the
panel brief's section 6 layout. Figma is canonical for layout and copy; this records structure
and behavior.

**The layout:**

- **Three ordered steps:** 1. Select Documents, 2. Find Matching Tags, 3. Stage Tags. Each
  block responds to the one above it. A Body Header and a Description block open the pane, as
  on Studio's Editor pane. Where Figma and Studio's default pane differ, follow the pane.
- **Where messages go:**
  - An info or alert box sits directly below the element it's about: a document type, the
    concepts, or a heading.
  - A problem that disables a button sits in that button's block, after its heading and before
    its details.
  - A message that's affected by the actions above it, and that decides whether the button
    below is enabled, sits below the rule. The staging outcomes are the example.
- **Build with standard Sanity UI elements.** Figma shows how they look on screen, so a Figma
  setting may differ from the code that produces it. Message text, for example, has standard
  vertical trim in Figma, while `@sanity/ui`'s `Text` keeps its own trim in code.

**Step 1, Select Documents:**

- **Each field bound to the scheme gets a row,** grouped by type, with its limit and document
  count. A field with no `Rule.max` says it uses the rules' cap (D5).
- **A field with Auto Tag off can't be selected.** When every bound field is off, a safeguard
  message sits **in step 1, above the rows**, and Find matches stays disabled.
- **Changing the selection re-plans:** the estimate shows what completing the current selection
  costs. When it costs nothing, the matches are rebuilt from stored scores.
- **`lastRun` is recorded** on the scheme record: when it ran, the searches it spent, and its
  field configuration. A hidden "Reset to the most recent run" link restores that
  configuration, and with it the previous step 3 cards.

**Step 2, Find Matching Tags:**

- **Current matches show whenever the panel opens,** rebuilt from stored scores at no cost when
  nothing has changed. The search count comes from `lastRun`.
- **The info boxes for added and edited documents (per type) and concepts need a small engine
  change.** The plan lumps new and edited together today. A document or concept with no stored
  score is new; one with an old fingerprint was edited. Documents also need their type.
- **Concepts missing examples or definitions** are counted among the concepts that can tag.
- **"Included plan queries"** links to Sanity's pricing page. Studio can't read the
  organization's usage.
- **Over the cap, the run is refused (D22).** There are no partial runs or multiple passes:
  - a run over the cap never starts;
  - a canceled or failed run writes nothing (D24);
  - a first run or a recalibration has to search every concept at once, for calibration.

  The over-cap message states what to change: raise `searchCap`, or, for a run that covers only
  changes, select fewer documents. It says "per run", not "per session".
- **Under "Most recent matches",** the "Tagged documents" chip counts **documents gaining tags**.
  "Concepts with no matches" is collected already (#219).
- **Concepts not yet embedded should block a run before anything is spent.**
  - **The candidate free signal is the settings reporting `updating`.** Whether one new concept
    flips it, and for how long, is unmeasured. Measuring it needs a write to `autotag`, so it
    waits for a go-ahead.
  - **The waiting state shows a real-time countdown to the next check,** not a progress bar. It
    checks every 30 seconds and can be canceled.
- **Another scheme running in this Studio:** a notice in step 2, where Find matches is disabled,
  and in step 3, between Existing tags and the cards, where both Stage buttons are disabled
  (D25).
- **Runs in other Studios** aren't detected. A lock in the scheme record (`running {by,
  since}`), checked for free when preparing, is on the radar.

**Step 3, Stage Tags:**

- **Both choices are made after the run:** existing tags (re-evaluate or keep all) and matches.
  The holder assembles every combination from the same searches, 3 × 2 = 6, at no cost. The
  records are identical across them.
- **Three matches options,** which supersede D26's two:
  - **Strong only:** no minimum, so slots may stay empty.
  - **Strong and good:** the band slots, with no minimum.
  - **Every field:** the band slots, then a top-up to the rules' minimum (1 by default) with the
    next best candidates, however weak.

  Candidates are ranked by score, so strong matches come first. Good matches fill only the
  first band's slots, 3 by default. The only change to selection is that the minimum top-up
  runs for the third option alone. The code's option names change too, since `any` would no
  longer mean everything.
- **Staging uses Releases.**
  - **Clicking a Stage button opens the plugin's own New release dialog,** copying Studio's
    fields: release time (as soon as possible, at a time, or undecided), title and description.
    Studio's own dialog isn't in its public API.
  - **"View staged documents" opens the release** through Studio's public `RELEASES_INTENT`.
- **One release at a time from the panel.** The Stage buttons are disabled once a release
  exists. **"Clear staged documents" deletes the release** (archive, then delete) after a
  confirmation, and that re-enables them.
- **Staging progress and its outcomes are drafted:** in progress, staged, partly staged (naming
  each document and why), and refused. A refusal most likely means the plan's release limit:
  Studio handles that error itself, and the error carries the limit.
- **Read-only fields are skipped:** Studio's rules apply. Fields that are always read-only are
  already left out. A field whose `readOnly` is a function is checked for each document at
  staging, with the document and the current user, as Studio does. Documents it rules out are
  skipped and listed.

**Releases, from Studio 6.20's code and Andy's screenshots:**

- **Studio's "bundle"** (image 2's "Add to bundle", `agent-…`) is an **anonymous bundle**:
  versions grouped by id with no release document. Content Agent's "Proposed changes" makes
  them. Unknown: whether a plugin may write one, whether bundles count against a plan's release
  limit, and how a user reviews one, since the Releases tool lists releases only. These are
  added to Andy's question to Sanity. A test write to `autotag` waits for a go-ahead.

**The calibration measures available for showing thresholds** (dev corpus values):

| Measure | Example | Meaning |
|---|---|---|
| Floor | 4.8 | The lowest raw score in the calibrating run, rounded down: the scale's zero |
| Good threshold | 0.36 | On the 0–1 scale, where 1.0 is "as close as the concept's own text" |
| Strong threshold | 0.43 | |
| Share at or above each | 16.1%, 5.1% | Of all concept–document pairs scored |
| Target shares | 15%, 5% | From the rules |
| Pairs, documents, concepts | 2,628; 73; 36 | What it was measured on |
| Thin | false | Fewer than 20 documents |
| Date | Dec 7, 2026 | |
| Slots | 3 good + 3 strong, minimum 1 | From the rules |
| Drift (recalibration only) | e.g. 22% against 15% | The share of the new run's pairs that clear the old thresholds |

**Open:**

- **"2 documents not tagged"** under Most recent matches. What's collected is documents with a
  field on its minimum tag, a weak match. Under every-field matching, "not tagged" is normally
  zero. It needs a label or should be dropped.
- **"2 included tags had not yet"** in step 3 is unfinished.
- **Staging has no Cancel in the drafts.** The writer can stop between documents, so one could
  be added.
- **Two tests wait for a go-ahead:** the embeddings status when a concept is added, and a write
  to an anonymous bundle.

### D31. Both staging choices after the run (2026-12-11)

**Decided (Andy, as recommended),** the first engine piece of D30:

- **The matches options are `strong`, `strong-and-good` and `every-field`,** named as the panel
  names them and kebab-cased like `narrower-wins`. `every-field` is the default. Its minimum
  top-up is the only change to selection. One `Matches` type replaces selection's
  `'any' | 'strong'` and the holder's `'strong' | 'all'`.
- **A run scores once, then selects every combination.** `assembleRun` assembles the scores,
  calibration and record writes once. It then plans every field under each combination of
  existing tags and matches. Calling it six times would have scored six times.
- **Step 2's counts read re-evaluate with every field:** the tiers, the concepts with no
  matches, and the documents on their minimum tag. Step 2 sits above step 3's choices, so it
  doesn't change with them.
- **The summary carries both document counts.** Figma's "16 tags on 15 documents" could mean
  documents that gain a tag or documents that change, which staging writes. The second includes
  a document that only loses a tag. The panel picks.

**Built (#235):**

- **`core/autoTag/selection`:** `ExistingTags` and `Matches`, with `EXISTING_TAGS` and `MATCHES`
  in the panel's order.
- **`core/autoTag/run`:** a run's outcome holds `selections[existingTags][matches]`. It replaces
  `plans`, and each document's candidates and field states are worked out once. The records
  don't depend on the choices, so there is one list of record writes.
- **The holder:**
  - `SchemeRunChoices` is now only the fields and `recalibrate`.
  - `apply` takes `{existingTags, matches, release}`.
  - The staging state and the applied result carry both choices.
  - `tagChanges` takes one selection.
- **`core/autoTag/summary`:** counts for each of the six combinations:
  - tags added;
  - documents tagged;
  - documents changed;
  - existing tags replaced;
  - fields with no new tags, Figma's "10 fields get no new tags";
  - fields left empty.
- **The fixture scripts** read the default selection. `pass.ts --check` still matches the first
  pass on 73 of 73 articles, with 0 searches and no record writes.

**Found:**

- **"Every field gets at least one tag" isn't guaranteed.** A field stays empty when every
  candidate is excluded or sits beside a sticky tag, or when nothing scored for its document.
  `fieldsEmpty` counts these. Read for the default combination, it is a true count for D30's
  open "2 documents not tagged". The label is still open.
- **Figma shows two step-3 cards.** The pane and the draft states still have "Strong matches
  only" and "All matches". The third card's copy is needed before the panel.
- **Scoring does more work than it needs to,** and did before this piece. For every
  concept–document pair it looks up the concept's record, hashes the concept's query text, and
  scans the record's stored scores. On 73 articles and 36 concepts this costs nothing. At
  10,000 documents and 100 concepts it is a million hashes. Indexing the records and their
  scores once would fix it. It is worth a piece if a large scheme feels slow. D26 scored twice;
  this piece scores once.

### D32. The most recent run (2026-12-11)

**Decided (Andy, as recommended),** D30's `lastRun`:

- **The scheme record holds `lastRun: {at, spent, fields}`.** `at` is the run's own time, the
  same one its scores and calibration carry. `fields` holds each field's identity only, its
  document type and name, keyed like marks. A field's kind, limit and content fields come from
  the schema when it's read, so a stored copy could go stale.
- **Only a run that searched writes it, in the same transaction as its records.**
  - A canceled or failed run writes nothing, as before (D24).
  - A run that spent nothing leaves it alone. The free rebuild spends nothing and reruns whenever
    the selection changes, so writing there would make "Reset" return to what's already on
    screen.
  - The records and `lastRun` land together or not at all. A failed write shows the toast that
    already says the scores weren't saved.
- **A pure `lastRunSelection(fields, lastRun)`** gives what "Reset to the most recent run"
  selects, and the fields it can't. The step 3 cards come back with the free rebuild, since a
  restored selection usually costs nothing.
- **The status carries `lastRun`,** beside the calibration. Comparing it with the current
  selection, to decide whether the reset link shows, is the panel's job.

**Built (#237):**

- **`core/autoTag/records`:** `LastRun`, `fieldKey`, and `lastRun: null` on an empty scheme
  record. It's optional on the type, since a record written before #237 has none.
- **`core/autoTag/recordWrites`:** `lastRunWrite`, which writes nothing for a run that spent
  nothing and keeps each field once.
- **The holder** adds it after the run's records.
- **`core/autoTag/status`:** `lastRun`, read as `null` from an older record, and
  `lastRunSelection`. The selection keeps the schema's order. The dropped fields keep the run's.
- **`core/autoTag/fields`:** `isTaggable`, the rule readiness already used: Auto Tag on, and not
  always read-only. Readiness and the reset now share it.
- **`studio/fixtures/auto-tag-corpus/lastrun-check.ts`:** the check below, which can be run
  again.

**Checked on `autotag` (2026-12-11, no search, Andy's go-ahead).** A first full pass's
transaction creates the scheme record twice when it's missing: once for the calibration and once
for `lastRun`, each with `createIfNotExists`. `lastrun-check.ts` sent the core's two writes as
one transaction, the way the adapter sends records, on a throwaway record
(`autoTag.lastrun-check`):

| Step | Result |
|---|---|
| The transaction: `createIfNotExists`, patch, `createIfNotExists`, patch | Committed, reporting one `create` for the record |
| Read it back | The calibration and `lastRun` both landed, with the same time; `spent` 36; one field; `rules` still `null` |
| Delete it | Deleted, and nothing left |

So the second create finds the record the first made and does nothing. That matches the docs:
transactions are strongly consistent, and their own example creates a document and patches it in
one transaction.

### D33. The free rebuild (2026-12-11)

**Decided (Andy, as recommended),** D30's rebuild from stored scores:

- **A plan that costs nothing finishes when it's prepared,** without a click. "Costs nothing"
  means no searches and no calibration. A full pass over a scheme with no candidates searches
  nothing too, but has nothing to calibrate from. The rebuild ends `done` with nothing spent,
  sends no toast and writes nothing. A plan that costs something stops at `ready` or `refused`,
  as before.
- **The holder keeps each scheme's latest state, and only searching and staging are one at a
  time.** This changes D25's rule:
  - another scheme may prepare, and rebuild for free, while one searches or stages, but can't
    start or stage;
  - a scheme can't be prepared again while it searches or stages.

  Figma's "Another scheme is running" draft shows this scheme's step 3 cards while another
  searches. One slot for the whole Studio couldn't hold both.
- **The panel opens on the last run's fields** that can still be tagged, or every field that can
  be, before any run.
- **Step 3 shows cards only for a finished run,** so they always describe the selection on screen.
  While the selection needs a search, there are none.
- **The panel calls `prepare` on open and on each selection change,** debounced. The holder
  decides whether the plan is free. The newest prepare of a scheme wins over one still reading.

**Built (#239):**

- **`core/autoTag/run`:** `costsNothing(plan)`.
- **`core/autoTag/status`:** `initialSelection(fields, lastRun)`, and `runSpecs(fields)`, which
  turns the selected fields into the specs a run prepares with.
- **The holder:**
  - `runs`, each scheme's latest state, replaces `run`.
  - `spending` names the scheme searching or staging.
  - `isSpending` replaces `isActive`, which also counted preparing.
  - A prepare that a newer one replaced is dropped when it finishes reading.
- **`useSchemeRun`:** `busy` names another scheme that is searching or staging. `canPrepare` is
  false only while this scheme itself is.
- **`useAutoTagStatus`** re-reads after a run that searched, or after staging, and not after a
  free rebuild. Otherwise each selection change would cost three more queries. Its test was
  checked against the old rule, which fails it.

**Notes:**

- **Every prepare reads every document in scope,** content fields included. These are ordinary
  queries, not billed searches, but on a large dataset a burst of clicks is real load, hence the
  debounce.
- **A rebuild forgets what was staged.** Re-preparing replaces the held `applied` result, which
  holds the release behind "View staged documents". "One release at a time" has to keep the
  release somewhere that survives a rebuild and a reload, most likely the scheme record.
- **Held states last until the Studio unloads,** one per scheme visited.

### D34. Added versus edited (2026-12-11)

**Decided (Andy):**

- **The info boxes show documents added or edited,** per type. Those are the changes that make
  a document tag differently.
- **Concepts are told apart too, only because it costs nothing.** No use for them is planned yet.
  Andy's rule was to keep them only if they add no weight or slowdown while processing. They
  don't:
  - It's one check per candidate, in the loop that already finds each concept's record.
  - Nothing is stored. Both kinds of change are worked out when planning, from records the plan
    has already read.
- **The changes go on the plan,** so every state that carries a plan carries them.
- **They're computed whatever the plan's mode.** A recalibration still says what changed. On a
  first run everything is added, and the panel can hide the boxes when there's no `lastRun`.

**What "added" and "edited" mean:**

- **A document is added** when no record has an entry for it.
- **A document is edited** when records hold it only under older fingerprints: what the index
  embeds of it has changed. Re-scoring an edited document keeps other concepts' older entries
  (D22), so a document with any entry under its current fingerprint isn't edited.
- **A document re-scored only because the concepts that kept it were edited** is neither. It
  still counts toward the cost.
- **A concept is added** when no record has scored it. That includes a record holding only an
  author's mark, and a concept skipped last time for want of a self-match.
- **A concept is edited** when it was scored under other query text.

**Built (#241):**

- **`RunDocument` gets `type`,** kept from the row the documents query already returned. No query
  or fingerprint changes.
- **`RunPlan.changes`:** concepts added and edited by id, and documents added and edited as
  `{id, type}`.
- **`planRun` finds each candidate's record and hashes its query text once,** for both its staleness
  and its change. Documents need one more pass over the records' entries.
- **`pass.ts --check` prints the changes.** On `autotag` it reports none: 0 documents and 0 concepts
  added or edited, a plan of 0 searches, and the first pass's tags still on 73 of 73 articles.

### D35. Read-only fields at staging (2026-12-11)

**Decided (Andy, as recommended),** D30's last rule for staging:

- **Per field.** A read-only field is skipped, and the document's other changed fields are
  staged. The document is listed with the fields skipped. A document whose every changed field
  is read-only gets no version. This matches Figma's "its Themes field is read-only here, so it's
  skipped".
- **The document type's `readOnly` counts too,** as Studio applies it to every field in it:
  - a type that's always read-only leaves its fields out, as an always-read-only field is;
  - a type with a `readOnly` function is checked per document, like a field's.
- **Seeds are read whole only when a field being staged, or its type, has a `readOnly`
  function,** so the function sees the document as Studio's form does. Otherwise the narrow read
  stays.
- **A function that throws skips its field,** listed with the error. A field whose check failed
  is never written.

**Measured, in Studio 7's code and with its own schema compiler:**

| | Finding |
|---|---|
| Where `readOnly` lives | The compiler keeps a document type's `readOnly` on the type and a field's on the field's type. **It doesn't copy the type's onto its fields**, so the walk folds it in |
| The document type's call | `{document, parent: null, value: document, currentUser, path: []}`. If it answers `true`, the form stops there and calls no field's function |
| A top-level field's call | `{document, parent: document, value: document[field], currentUser, path: [field]}` |
| What counts | Only a strict `true` (`property(context) === true`) |
| A function that throws | Nothing in the form state catches it, so Studio defines no result |
| The context's type | The same in 6.20, 6.27 and 7.0 |

Sanity 7 moved `resolveConditionalProperty` to its private internals. Its deprecation note says to
"call the property with a `ConditionalPropertyCallbackContext` … when it is a function. You build
the context yourself." The plugin does exactly that. Studio 7's `sanity` no longer re-exports
`@sanity/types`, so the core declares the context structurally and passes the current user through
untouched.

**Built (#243):**

- **`core/autoTag/readOnly`:**
  - `readOnlyOf` folds a type's `readOnly` into its field's.
  - `splitReadOnly` divides a document's change into the fields to stage and the fields skipped.
    It asks the type's function once per document, first.
- **The walk** (`schemeFields`) keeps the functions as `readOnlyChecks`, and `runSpecs` carries
  them onto each spec.
- **`stagingSeedsQuery`** reads seeds whole when a spec has checks.
- **The adapter** checks each seed with Studio's `useCurrentUser()` before building its request,
  and sends nothing for a document left with no field to stage.
- **`StageResult` and the applied result** list `skipped`. Anything skipped makes the toast read
  "partly staged", with draft wording.
- **The dev Studio builds** with the new Studio import.

**Not checked live:** no dataset field has a `readOnly` function yet. A conditional field in the
dev Studio's schema would let the panel's staging be checked by eye, once the panel exists.

**The cards count before the check.** Step 3's counts can overstate by what staging skips.
Checking earlier would mean reading every document whole while preparing, and D30 put the check at
staging.

### D36. One release at a time (2026-12-11)

**Decided (Andy, as recommended),** the last of D30's engine pieces:

- **The release is recorded on the scheme record before staging starts,** as soon as its id is
  chosen: `staged: {release, at}`.
  - If the release turns out never to have been made, the record is cleared again.
  - If the tab closes mid-staging, the release still exists, and the record means it can still be
    cleared.
- **It's checked against the release's own document on every read.** Only an open release blocks
  Stage: active, scheduled, or between states, and any state the plugin doesn't know. A
  published, archived or deleted release reads as nothing staged, including when that happened in
  Studio's Releases tool. So a stale record is harmless, and reads never write.
- **`apply` re-reads the record and refuses** while its release is open, as well as the panel
  disabling the buttons. That also catches a staging made from another Studio.
- **Clear archives, then deletes, then clears the record.**
  - It's offered only for an active release. A scheduled one has to be unscheduled first, and the
    panel says so.
  - Clearing counts as staging: one at a time.
  - Archived but not deleted is reported, and reads as nothing staged.
- **No staging into an existing release.** D30 supersedes D28's "apply again into the same
  release". The panel always creates a new one. Staging the other option means Clear, then Stage.

**Measured on `dev`** (a plain read):

- **A release is a `system.release` document** at `_.releases.<name>`, with `state` and `metadata
  {title, releaseType, intendedPublishAt}`.
- **A published release stays,** with `state: "published"`. D27 found a deleted one gone, its
  versions with it.
- **A data point for the anonymous-bundle question:** `agent-7qg5Tc`, Content Agent's "Test
  Articles" from June, is an ordinary release document, `state: "published"`.

**Built (#245):**

- **`core/autoTag/staged`:**
  - the release's document query and id;
  - `isOpenRelease`;
  - `stagedStatus`, the open release with whether it can be cleared;
  - the archive and delete actions.
- **The records:** `StagedRelease` on the scheme record, with `stagedWrite` and `stagedClear`.
- **The port:**
  - `useReadRelease`, one ordinary read under `raw`;
  - `useClearRelease`, which archives then deletes, each in a request of its own, and says how far
    it got without throwing.
- **The holder:**
  - `apply` takes only a new release's title, reads the staged release first, records the new
    one, then stages;
  - `clear` archives and deletes, then clears the record;
  - `cleared` counts clears per scheme, so the status reads again.
- **The status** carries `staged`, the open release, read with the scheme record in the same
  one-shot pass.
- **Toasts for refusing and clearing,** with draft wording.

**Costs:** each staging now reads the scheme record and its release first, two ordinary queries.
The status reads the release when one is recorded, one more.

**Not checked live:** clearing uses the same archive-then-delete D27 checked on `autotag`, and
the record uses the same patch path as `lastRun` (D32). The panel's first real Clear will be its
live check.

**Release metadata:** the New release dialog's other fields, release time and description, come
with the dialog in the panel piece. Releases are still created with a title, `undecided`.

### D37. When to recalibrate (2026-12-11)

**The question (Andy):** most users won't know or care how calibration works, and bands and
shares don't translate to "this calibration is fine" or "recalibrate". The panel should offer a
rule of thumb. "If a lot of content or terms change" needs a measure for "a lot". Poor matches
may also come from poor definitions, which calibration can't fix.

**Measured offline, no searches.** The first pass's evidence holds its full matrix: 36 concepts by
73 articles, every pair. Recalibrating on parts of it:

| Scenario | Strong matches caught by the held thresholds (target 5%) |
|---|---|
| Calibrated on 20 of the 73 articles (27%), then all arrive | 3.5–7.0% (good: 12–19% against 15%) |
| Calibrated on 40 (55%) | 4.1–6.2% |
| Calibrated on some topics, then articles about the others arrive | 4.0–4.1% overall; 2.7–3.3% for the new ones alone |

- **More of the same kind of content barely moves a calibration,** even nearly four times as much.
  That's about the size of the research's drift after rewriting definitions (13.7% against 15%).
- **A new kind of content matches less, but recalibrating barely helps.** The thresholds move only
  from 0.37 / 0.45 to 0.36 / 0.43. The new content matches less because it's less like the
  concepts. That's a gap in the scheme, or content outside its subject: a Scheme Health signal,
  recorded in `feature-backlog.md`, not a reason to recalibrate.
- **Drift can be counted for free from the scores records keep,** each document's best 12
  concepts:
  - For strong matches the count is exact on this corpus: 5.1% against 5.1%.
  - For good matches it runs low, 15.5% against 16.1%, because 9 articles clear the band on more
    than 12 concepts, as many as 19 of 36.
  - Over 300 simulated calibrations the count never strayed more than 2.6 points from the exact
    drift.

**Decided (Andy, as recommended):**

- **Drift from the scores already held,** on every assembly, free rebuilds included, so the panel
  can say whether recalibrating would change the matches. It doesn't try to tell which documents
  arrived after calibration: entries carry no timestamp, and a document's `_updatedAt` changes
  whenever its tags are staged.
- **Strong matches drive the advice.** Their count stays exact until a document clears the band on
  more concepts than records keep, which is rare below a couple of hundred concepts. Good matches
  are reported as a minimum where cut short. A count that may be cut short can still say `above`,
  never `below`.
- **A third off target:** strong matches below about 3.3% or above about 6.7%, against 5%. That's
  just outside what same-kind growth produced, so ordinary growth won't trigger it.
- **Advice plus the numbers behind it:** `thin`, once enough documents are in scope for a thin
  calibration, or `drift` with its direction, share and target. The panel leads with plain
  language. The copy is Andy's.
- **Definitions, not calibration,** is a concept-local hint the panel can already give from its
  counts: concepts with no matches that also miss definitions or examples. No engine change.

**Built (#247):**

- **`RunOutcome.currentShares`:** by band, the share of every document-and-candidate pair at or
  above the held minimum, and the documents whose count may be cut short.
- **`recalibrationAdvice` and `DRIFT_TOLERANCE`** in `core/autoTag/calibration`.
- **`RunSummary.recalibration`:** the shares and the advice.
- **`pass.ts --check` prints them.** On `autotag`, through the port, with 0 searches, it reads
  15.5% / 5.1%, with 9 documents possibly cut short on good matches and none on strong ones, and no
  advice. Those are the offline estimate's own numbers.

**Limits:**

- One scheme of 73 articles on one subject.
- Rewritten concept text can't be simulated offline, since it needs new embeddings.
- The advice exists only once a run has finished, including a free rebuild. While the selection
  needs a search, there's no outcome to read.

### D38. The panel, piece 1: the view and step 1 (2026-12-11)

**Decided (Andy, as recommended):**

- **The panel lands in four PRs:**
  1. the view, and step 1, Select Documents;
  2. step 2, Find Matching Tags;
  3. step 3, Stage Tags;
  4. the New release dialog, with the release metadata it needs at creation.

  The waiting-for-embeddings countdown follows the `updating` test on `autotag`.
- **The "AutoTag" tab appears only when `autoTag` is on.** The run it drives is held by the
  provider the plugin mounts only then (D25). It's the last tab, after Editor, with the
  `@sanity/icons/Tags` icon, as Figma places it.
- **The feature is "AutoTag", one word, in the UI** (Andy). The run holder's toasts follow. The
  code's identifiers and the docs keep "Auto Tag" for now, pending a separate rename.
- **No "Read more about AutoTag" link** until the user docs exist. Figma's Description Block has
  since dropped it too.
- **Step 1's "Changes since last matching run" boxes come from the held plan** (D34), so they show
  once a prepare finishes, with no box while preparing. They show only after a first run, since on
  a first run everything would read as added.

**Figma** (`365:4213`, styles; `415:692`, messages), read with `get_design_context`. Mapped to
`@sanity/ui`:

- the card: `Card border radius={2}` with padding 20 / 20 / 32;
- the Body Header: muted `Text size={1}` above `Heading size={4}`, 20 apart, 52 below;
- the checkboxes: `Checkbox`, with Figma's "Neither" as `indeterminate`;
- the boxes: `primary`, `transparent` and `caution` cards;
- the icons: `@sanity/icons/ErrorOutline` and `WarningOutline`, which Figma's own component notes
  name.

No Figma asset is used.

**Built (#249):**

- **`core/autoTag/panelSelection`:**
  - a selection as a set of fields;
  - `typeGroups`;
  - `toggleField` and `toggleType`;
  - `typeState`, as all, some or none of the fields a type can tag;
  - `selectedFields` and `sameSelection`;
  - `fieldLimit`, which uses the rules' slots, marked as the default, for an array with no limit
    (D5);
  - `changesOfType`.
- **`useAutoTagPanel`:**
  - seeds the selection once, with `initialSelection`;
  - prepares on open and on each change, debounced 400 ms, and never twice for the same selection,
    so a run that ends doesn't set off another read;
  - prepares nothing with nothing selected;
  - offers Reset only when the selection differs from the last run's.
- **The status carries the scheme's merged rules,** for the default limit.
- **`AutoTagView`, `AutoTagPanel`, `SelectDocuments` and `AutoTagMessage`.**

**Where it departs from Figma, for Andy:**

- **A type with several fields lists every field beneath it,** each with its own checkbox, and the
  type's row shows no field. Figma shows Post's first field (Themes) on the type's row, with the
  type's checkbox mixed. That leaves Themes with no checkbox of its own.
- **"AutoTag is off for this field"** where Figma says "Auto Tag is off", following the name.
- **"to the document fields checked below"** where Figma says "documents fields".
- **Not in Figma, drafted:**
  - "Reset to the most recent run", as a bleed button below the rows;
  - a field that's always read-only, disabled with no message;
  - the loading state, the shared `LoadingBlock`;
  - a failed status read, a caution box.

**Visual checks are Andy's.** The DOM tests cover wiring, not layout: the rows and labels, the
mixed checkbox, disabled fields, the coverage warning, the safeguard, and the changes box.

**After Andy's first look (2026-12-11):**

- **Step 1's Article row in Human Past looks right.**
- **The header matches the Editor tab exactly, in every scheme view.** Moving between Tree View,
  Stats, Editor and AutoTag keeps the header still. Figma's Tree View and Stats panes gained the
  same header, so `SchemeHeader` serves all three plugin views. It reproduces Studio 7's own form
  header (`FormHeader`) rather than approximating it:
  - **Studio draws that header with a private `@sanity/ui` v5, aliased `ui5`.** It shipped somewhere
    between 6.9.2 and 6.20; 6.20, 6.27, 6.28 and 7.0 all carry it. Its text trims by a fixed
    `--trim` per size, and its sizes differ from v4's.
  - **The title is a `Heading` with no size of its own,** so it takes size 2's 6px trim. Container
    queries then set the theme's heading size 4 on it: 33/41px, then 27/35 at 560px or less, and
    21/29 at 420px or less.
  - **Drawn with v4's `Text` and `Heading`, our title sat 4.0px higher** than the Editor's, and the
    label 0.25px higher, by Inter's metrics. Andy's screenshots measured about 4.5px and 1.5px.
  - **So `SchemeHeader` is Studio's CSS:**
    - the column 20px apart with 52px below;
    - the label at `var(--body-1)`, trimmed 5px;
    - the title at `var(--heading-2)` with the theme's size by container query, trimmed 6px;
    - the colors `--foreground-high` and `--foreground-low`, "Untitled" in the low one;
    - hidden in a browser without container queries, as Studio's is.

    `ui5`'s variables live on `:root`. A Studio from before `ui5` falls back to the v4 theme's
    colors, and its Editor header may sit a pixel or two apart.
  - **An earlier draft** measured the header's width to choose a v4 `Heading` size. Writing the CSS
    made that unnecessary, and it was removed.
  - **Andy, on the result: "much better", still the tiniest hair off, and not worth more time now.**
    Once the plugin takes a breaking release for Studio 7, it can move to `@sanity/ui` v5 and draw
    the header with the same components Studio uses, which should close the rest.
- **Tree View and Stats take Figma's Description Block:** the header, then the scheme's description
  titled "Scheme Description", both `Text size={1}`, title medium, body muted. That replaces
  `SchemeDescription`. `SchemePaneTop` is shared, so the two trees still start at the same height.
  Below the description, 12px plus the hierarchy's own 20px make Figma's 32.
- **Later: a scheme with no bound fields** needs its own message and lockup, explaining how to bind
  one and turn AutoTag on. For now it shows the step 1 safeguard.

### D39. Concepts shared by several schemes (2026-12-14)

**Found in session 3, and proven against the core with no search.** A concept can sit in several
schemes (ADR 0006 checked Sociology in two on `dev`), and its record is shared. A raw score doesn't
depend on the scheme, but two things about a record do: which documents it keeps, each document's
best 12 ranked within the scheme that ran (D16), and whether it counts as current. Three cases
lost matches without a word:

| Case | What happened |
|---|---|
| A new document | Scheme A scored it and kept the shared concept for it. B's plan then counted it as scored: mode `none`, 0 searches, and B's own concepts never saw it |
| One scheme re-scores a document | The shared concept missed B's best 12, so B's write removed the entry A had kept |
| A shared concept's text changed | B searched the new text first. A read the record as current and never searched it for its own documents |

**Decided (Andy):**

- **Each entry names the schemes that kept it, `keptBy`** (sorted). A run sets its own scheme's
  membership for every document it searched, in or out, and leaves other schemes' alone while the
  document's text is unchanged. The score is the fresh one, since raw scores don't depend on the
  scheme.
- **A changed document text clears the other schemes' memberships.** They were decided on the old
  text. Kept, they'd make the edited document read as scored for those schemes: the first case
  again. Cleared, each scheme finds it edited and scores it itself.
- **An entry no scheme keeps is deleted.**
- **Each concept record names the schemes that have searched its current query, `scoredFor`.** A
  changed query resets it to the scheme that ran. A concept is current for a scheme only when the
  scheme is listed (`isCurrentFor`). Editing a shared concept costs each scheme one search for it,
  which is right: each chooses its own best 12.
- **"Scored" is per scheme.** A document is scored for a scheme when one of its concept records
  keeps it for that scheme under its current text (`currentScores`). D34's counts read only the
  scheme's own entries. A concept another scheme searched under its current text, and this one
  didn't, reads here as added, even when it was edited. Nothing uses the concept counts yet.
- **No fallback for older records.** AutoTag hasn't shipped, and only `autotag` held records. They
  were backfilled once instead.

**Records stay keyed by their owners' `_id`s, not `conceptId` or `schemeId`** (Andy, 2026-12-14).
An `_id` never changes and is unique. A `conceptId` can be regenerated (it's the concept's IRI), is
copied by Studio's Duplicate action, and is missing on 17 of the 155 concepts on `dev`. The
corpus's ids read like labels only because its build script chose them. **No labels are stored on
records;** to inspect one, join in Vision:
`*[_type == "skosConceptAutoTag"]{"label": *[_id == ^.concept][0].prefLabel, scoredFor, "scores": count(scores)}`.

**Built (#251):**

- **`core/autoTag/records`:**
  - `keptBy` on `ScoreEntry`, and `scoredFor` on `ConceptRecord`;
  - `withScores` takes the run's scheme and every document it searched, each with whether it's
    kept (`SearchedScore`), in place of a scope and the kept scores;
  - `isCurrentFor`, and `currentScores` by scheme.
- **`core/autoTag/recordWrites`:** a run's write sets `scoredFor` with the scores.
- **`core/autoTag/run`:** the plan's staleness and changes, and the assembly's writes, by scheme. A
  run now writes an entry for every document in scope it searched, kept or not, so that other
  schemes' memberships survive it. A document a search returns that the run didn't read, such as
  one deleted in between, is now left alone; before, its entries were dropped. Either way it's
  ignored when read, having no current fingerprint.
- **`studio/fixtures/auto-tag-corpus/`:** `pass.ts` writes records the same way, and
  `keptby-backfill.ts` is the one-off backfill, a dry run unless given `--write`.
- **Tests:** the three cases, at the record layer and through the plan and assembly. Two hook tests
  ran a second scheme over records only the first had scored. Their fixtures now score the records
  for the second scheme, which is what their premise said.

**Checked on `autotag`, with no search and Andy's go-ahead for the write:**

| Step | Result |
|---|---|
| The backfill, dry run | 36 records with 876 entries to backfill, all for `corpus-scheme-human-past` |
| With `--write` | One transaction, each record patched on the revision read. Afterward, 0 records not scored for the scheme and 0 entries not kept by it |
| Run again | Nothing to backfill |
| `pass.ts --check` | 0 searches, nothing changed, 15.5% / 5.1% with no advice, and the first pass's tags on 73 of 73 articles, as in D37 |

The first dry run found nothing to do. GROQ reads a missing field as `null`, and the script had
tested for `undefined`; the dry run caught it before anything was written.

**Size:** an entry grew from about 125 bytes to 149 on `autotag`, and to about 175 with a UUID
scheme id: about 2 KB per document. `capacity.md` has the new table. One write from a run that
calibrates now passes 4 MB around 1,900 documents, not 2,500.

**Not covered: two Studios running different schemes over a shared concept at the same moment.**
`scoresWrite` sets a record's whole score list, worked out from the record as read, so the later
write wins, as it did before. Now it can also drop the other scheme's memberships, and that scheme
would score those documents again on its next run. The write's optional revision check would
refuse it instead, but the run doesn't send it. It belongs with D30's lock for runs in other
Studios.

### D40. Pinned and Blocked (2026-12-14)

**Decided (Andy):** D13's two marks get clearer names, each an action with an icon:

| Was | Now | The action | Icon |
|---|---|---|---|
| Sticky | **Pinned** | Pin, Unpin | `@sanity/icons` has `Pin`, `PinFilled` and `PinRemoved` |
| Excluded | **Blocked** | Block, Unblock | No icon named Block in `@sanity/icons` 5.4.1. The nearest are `AccessDenied`, `RemoveCircle` and `Stop` |

- **The UI, the docs and new D-entries use the new names.** Earlier entries keep the words they
  were written with.
- **The code and the records say `'pinned' | 'blocked'` too,** since 2026-12-24 (Andy). They had kept
  `'sticky' | 'excluded'` until a separate rename, which had to come before a release: after one, it
  would mean migrating records. Neither `dev` nor `autotag` held a mark, so nothing needed changing.
- **Re-evaluating existing tags replaces them with better-scoring matches unless they're pinned**
  (Andy, restating D10 and D13). Keep all, the other choice, keeps every existing tag.

### D41. Strictness, tuned at staging (2026-12-14)

**Decided (Andy), from iterating the panel with live sketches on `autotag`'s stored scores.** Not
built. It reshapes D30's steps 2 and 3, and replaces D30's three matches options (D31), the target
shares (D14) and the drift advice (D37).

**Tuning moves to staging, and needs no run:**

- **Every run covers every field AutoTag can tag.** The step 1 selection stops setting a run's
  scope. It decides only which fields and documents are staged. That extends `capacity.md`'s
  "calibrate on all fields" (2026-12-12) to every run.
- **A strictness level sets both thresholds.** Each level fixes the share of documents that land a
  strong match:

  | Level | Share of documents with a strong match |
  |---|---|
  | Stringent | about half |
  | Strict | about two-thirds |
  | Attentive | about four-fifths |
  | Accommodating | about nine-tenths |

  The strong threshold is the score that share of documents' best matches reach. Good is, for
  now, the same share of their third-best match. Records keep each document's best 12 matches, so
  both are exact and free, at any time. They're worked out over every document in the scheme's
  scope, never the staging selection, which would skew them.
- **The level adapts to a vocabulary's character.** It decides how many documents get a strong
  match. How many each document gets is the data's answer: in a vocabulary where two terms are
  typically strong, both clear the bar. The panel recommends the strong count from it: the median
  document's strong matches at the level.
- **Floors keep the levels out of "anything goes".** Strong never drops below the top 8% of all
  concept–document pairs, and good never below the top 20%. A full pass measures them, from its
  whole matrix, and the scheme record holds them.
- **Strong, good and minimum are totals per field,** counting the tags already there. Andy's
  defaults: strong 2, minimum 0. Good's default is open.
- **Existing tags: Re-evaluate or Keep all.** Re-evaluate replaces an existing tag only with a
  better-scoring match, never more removals than additions, and never a pinned tag (D10, D40).
  Keep all keeps every one, and they fill the targets first.
- **Values are held, as D12 has it.** Thresholds are worked out again only when the level changes
  or is re-applied, so tags don't shift under people. D37's drift advice becomes a free note at
  staging: "this level would now give different thresholds".

**Step 2 only finds matches:**

- **The first run** is a full pass. It sets the scale's zero point (the floor), measures the
  floors above, and stores each document's best 12.
- **Updates** run when what's scored changed: documents added or edited, concepts added or
  edited, or a newly bound type or field. Tags added, removed, pinned or blocked never need a run,
  since staging reads each document's current tags. The exception: a dataset whose embeddings
  projection includes a tag field. Tagging then changes what's embedded, and readiness doesn't
  check for that yet.
- **An update that would cost as much as a full pass becomes one.** It's the same searches,
  widened to every document, and it refreshes every stored score and the floors. It keeps the
  zero point.
  *Reversed 2026-12-23 (D95): it recalibrates too, so it moves the zero point.*
- **Recalibration re-measures the zero point, and is only advised:** after a thin first run, once
  20 documents are in scope, or when Sanity changes its embedding model. The model check, each
  concept's score against its own text (D3), isn't built. It isn't avoided for cost, since it
  costs a full pass. It's avoided because moving the zero nudges every score, and a few borderline
  tags can change though no content did. D30's Recalibrate checkbox gives way to the advice.
- **Concepts with no matches go to Scheme Health,** with context: structural terms that organize
  narrower ones may rarely tag anything (`feature-backlog.md`).

**Measured on `autotag`, with no search.** The hand tags were simulated from each article's
intended concepts. Those are a yardstick, not ground truth, and this is one scheme of 73 articles.

| Level | Strong | Good | Articles with a strong match | With two |
|---|---|---|---|---|
| Stringent | 0.52 | 0.40 | 39 | 8 |
| Strict | 0.48 | 0.38 | 50 | 15 |
| Attentive | 0.46 | 0.35 | 59 | 20 |
| Accommodating | 0.42 | 0.33, raised to its floor of 0.344 | 66 | 37 |

- **Each article's best match is an intended concept 97–100% of the time,** at every level. The
  median article has one strong match at every level but Accommodating: this is a one-clear-match
  vocabulary.
- **Agreement falls with the score:** 78% of matches above 0.55 are intended, 30% at 0.42–0.45,
  and 9–11% at 0.33–0.39, against 6% by chance. That's why good needs a floor.
- **A target the content doesn't support stretches "strong".** Setting thresholds so 80% of
  articles get two strong matches pulls strong down to 0.37. Strong tags that are intended fall
  from 80% to 69%, and one broad concept becomes strong on 9 articles. Levels and floors prevent it.
- **What updates cost, from the planner** (synthetic schemes, no searches): one edited concept
  costs 1 search; one new article 18. At 36 concepts, two new articles already cost a full pass;
  at 300, five cost 90 and twenty a full pass.

**Open:**

- **The numbers:** the levels' shares, the floors (20% for good, or 15%, which would also hold up
  Attentive), good from the third-best match or the second, the default level, and good's default
  count.
- **Where the level and counts are saved:** the scheme record (recommended), or the browser.
- **From the run-scope proposal:** `lastRun.fields` and "Reset" (drop, or remember the last
  staging selection), the default staging selection (every field), and which counts follow the
  selection.
- **The selection change:** counts as capacities per field instead of slots in order, existing
  tags filling them, and the minimum allowed above strong plus good.
- **Readiness:** warn when the embeddings projection includes a tag field.

*D42 (2026-12-14) settled the run-scope items: Reset is removed, `lastRun.fields` stays as the
fields a run covered, and every field that can be tagged starts selected.*

### D42. Every run covers every field (2026-12-14)

**The first engine piece of D41.** Its choices followed the recommendations made when the piece
was proposed, for Andy to review here.

**Built (#253):**

- **The panel prepares every field AutoTag can tag** (`useAutoTagPanel`), on open and again when
  Recalibrate changes, debounced. Changing the selection reads nothing. The selection starts with
  every field that can be tagged, not the last run's.
- **`narrowOutcome`** (`core/autoTag/run`) keeps a finished run's selections to the chosen fields,
  by document type and name, under every combination of the staging choices. A document left with
  no chosen field is dropped. The calibration, the shares and the record writes stay whole: they
  describe the run.
- **`apply` takes the fields to stage** (`ApplyRequest.fields`). Staging narrows the outcome to
  them, and reads only them. Omitted, it stages every field the run covered.
- **An update that would cost as much as a full pass is one** (`planRun`): one search per
  candidate over every document, `mode: 'full'` with `calibrate: false`, so it holds the
  calibration. `staleDocuments` still names the documents that changed.
- **The forward path is gone.** Scoring changed documents with a search per other candidate,
  narrowed to them, always cost exactly a full pass, which now replaces it. `documentPath` is
  `'shortlist'` or `null`.
- **"Reset to the most recent run" is removed,** with `lastRunSelection`, `initialSelection` and
  `sameSelection`. A run's fields no longer vary. `lastRun` still records the fields a run
  covered, now every field that can be tagged.

**Checked:** the gate, and `pass.ts --check` on `autotag` with no search: a plan of 0 searches,
nothing changed, and the first pass's tags on 73 of 73 articles.

**Left for Andy and later pieces:**

- **Step 1's copy** still says AutoTag matches concepts "to the document fields checked below",
  which is no longer so: the checked fields decide only what's staged. The copy is Andy's, and his
  redesign moves the selection to staging.
- **Nothing shows the narrowed counts yet.** That's step 3, which passes the panel's `selected`
  fields to `apply` and to `summarizeRun` over `narrowOutcome`.
- **A full pass that doesn't recalibrate** doesn't measure D41's floors yet. That comes with the
  strictness piece.
- **Every update that becomes a full pass rewrites every concept record,** so splitting the record
  write (piece 2) matters sooner.

### D43. Existing tags keep their scores (2026-12-15)

**The question (Andy):** with few concepts and many documents (say 10 concepts and 2,000
documents, a scheme of high-level categories), could keeping 12 scores leave some documents with
only one stored score, or none?

**No: the limit is per document, not per concept.** Each document keeps its own best 12 (D3,
D16), and a concept's record holds however many documents chose it. With 10 concepts, every
document keeps all 10 scores, and each record lists all 2,000 documents. On `autotag`, 876 scores
is exactly 73 × 12, and records hold up to 54 entries. D3 chose this side because a cap per concept
could drop a document's best concept. What that case does cost is size: 20,000 scores, about
3.5 MB for one full pass, which piece 2's split write covers.

**Found while answering, and proven against the core:** a tag already in a field whose concept
isn't among its document's best 12 had no stored score. Selection protects an existing tag it has
no score for, so re-evaluating weighed it in a run, which has fresh scores, but kept it in a
rebuild. A field with room for one tag, holding its document's 13th-best concept by hand:

| | Result |
|---|---|
| The run | k1 added, k13 removed |
| A rebuild from its records, 0 searches | k13 kept, nothing added |

D41 tunes at staging, from stored scores, so the rebuild is the usual case.

**Decided (Andy, as recommended):**

- **Each document's existing tags keep their scores,** beside its best 12, kept for the scheme that
  ran. It's a few entries per document.
- **A tag added by hand since the last run still has no score.** It's kept as it is, which respects
  recent hand work, and listed, so the panel can say how many and that updating the matches
  weighs them. Having an update search them is possible, at a cost in searches, and left for
  later.

**Built (#254):**

- **`assembleRun`** keeps each document's existing tags that have a score with its best 12, and
  writes them kept for the scheme.
- **`RunOutcome.unweighed`** lists, by document, field and concept, the existing tags that are
  candidates with no current score. A concept no run would score, such as a grouping top concept,
  or one skipped for want of a self-match, isn't listed.

**Checked:** the gate, and `pass.ts --check` on `autotag` with no search: 0 searches, the first
pass's tags on 73 of 73 articles. Its articles have no tags, so nothing changed there.

**Two smaller limits of the same rule:** strong plus good plus the minimum can't exceed 12 and stay
exact, so D41's controls should cap there; and D37's good-match share could undercount, which
D41's levels replace.

### D44. Branch-filtered fields (2026-12-15)

**The question (Andy):** for a field with a branch filter, does AutoTag only propose terms from
that branch?

**It didn't.** `branchFilter` accepts `autoTag`, and the walk read the field's `branchId`
(`core/autoTag/fields`), but `runSpecs` dropped it, and selection picked from every candidate in
the scheme. A test reproduced it: a branch field took the document's strongest match, from outside
the branch. A plain `schemeFilter` has no such gap: it allows the scheme's top concepts and
concepts, and AutoTag's candidates are always among them.

**Built (#256), mirroring the field's own filter:**

- **`branchMembers`** (`core/autoTag/branch`): the scheme's concepts, not its top concepts, whose
  broader chain reaches the concept carrying the branch's `conceptId` within five levels, as
  `branchFilter`'s GROQ does. The branch concept itself isn't one. The chain is followed through the
  scheme's own broader concepts; the filter follows references anywhere, which matters only for a
  branch reached through a concept outside the scheme.
- **The branch reaches the run:** `conceptId` is read with each concept (`SCHEME_CONCEPTS_QUERY`),
  and `branchId` travels on the field's spec and its documents' fields.
- **Selection for a branch-filtered field draws only on the branch's members,** for its matches and
  its minimum. An existing tag from outside the branch isn't a candidate there, so it stays.
  Scoring, calibration and the stored scores stay scheme-wide.

**Measured on `dev`, two plain reads:** scheme `f3deba`'s Subjects branch (`25f826`), through
`branchMembers`, gives the same 6 concepts as `branchFilter`'s own query. `pass.ts --check` on
`autotag`: 0 searches, nothing changed, 73 of 73. Reading `conceptId` didn't change any concept's
fingerprint.

**Not covered:** a branch no concept carries leaves its field nothing to propose. Readiness could
warn about it.

### D45. Filling by room (2026-12-15)

**The first piece of D41's count controls.** Selection filled one slot after another in band
order, and the first candidate to miss its slot ended the fill. That reproduces v5, whose bands
run from the lower minimum to the higher. It can't fill strong first: with the strong band first,
a document with one strong match and some good ones would get one tag.

**Built (#258):**

- **Each band is room:** so many slots for tags at or above its minimum. A candidate takes the
  first band, in band order, with room whose minimum it clears, and the first candidate that fits
  none ends the fill.
  - With v5's bands, good then strong, that's the old fill. The golden test still holds.
  - With the strong band first, it's D41's counts. Strong matches fill the strong slots, good ones
    the rest, and a strong match takes a good slot once the strong slots are full.
- **Existing tags take room too,** exempt from the minimums: the first band with room whose minimum
  they clear, or else the band with room whose minimum is lowest. Kept tags, pinned ones included,
  take room first, so with Keep all they fill the targets first.
- **Re-evaluating replaces an existing tag that found no room only when a better-scoring match took
  it,** weakest first, never more than were added (D10). The rest stay, past the targets.
  `RemovedTag` gains the reason `'replaced'`. A field's own limit still applies after that, as
  before (`'field-full'`).
- **The minimum can exceed the bands' slots.** A field with no `Rule.max` now takes the larger of the
  two as its limit, in selection and in the panel's default limit (D5).
- **`overLimit` means the field's own limit:** its `Rule.max`, or 1 for a single reference. Tags kept
  past the targets in a field with no limit don't set it.
- **The rules allow** a band with no slots, and bands in any order, their minimums and shares
  falling or rising. They refuse slots, or a minimum, past the 12 scores records keep per document
  (`'beyond-stored'`). `'band-min-falls'`, `'band-share-rises'` and `'minimum-exceeds-slots'` are
  gone.

**The default bands keep v5's order,** good then strong. The held calibration's minimums follow the
bands by position, so reordering them waits for the strictness piece, which names the thresholds.

**Checked:**

- **The golden test, and `pass.ts --check` on `autotag`:** 0 searches, the first pass's tags on 73
  of 73 articles.
- **Against the live sketch, on the corpus's stored scores** (strong first, thresholds 0.43 and
  0.36, field limit 6, a throwaway script):

  | | Engine | Sketch |
  |---|---|---|
  | No hand tags, strong 2 and good 1 | 157 tags added, 2 articles with none | the same |
  | No hand tags, strong 2 and good 2 / strong 1 | 212 and 64 added | the same |
  | Hand tags, Keep all, all three settings | 168 kept; 30, 67 and 0 added | the same |
  | Hand tags, Re-evaluate, strong 2 and good 1 | 151 kept, 47 added, 17 removed | 150, 48, 18 |
  | Hand tags, Re-evaluate, strong 1 and good 0 | 163 kept, 1 added, 5 removed | 167, 1, 1 |

  Re-evaluate differs because the engine applies the narrower concept rule to every existing tag:
  Agriculture is removed where the field also holds its narrower concept Domestication. The sketch
  applied it only to tags inside the targets, so it removed too few at low targets.

### D46. The panel's controls (2026-12-16)

**Decided (Andy), from his redesign in Figma** (file `oj9UKChycjNovpdObXgB0J`): "Auto Tag — New Use,
Happy Path 3" (`555:10797`) and "5" (`578:16337`), and "Staging Preview" (`571:15474`). It replaces
D41's strong and good counts, and D30's three staging cards.

**The panel's sections:** a dismissible Getting Started card, then 1. Concept Matches, 2. Matching
Behavior and 3. Document Staging. Status and error messages move into tooltips on icons beside what
they're about.

**Matching Behavior:**

- **Precision:** Rigorous, Strict, Acceptable and Permissive, D41's levels, setting the share of
  documents that land a strong match (about half, two-thirds, four-fifths, nine-tenths).
- **Existing tags:** Re-evaluate or Keep, as before (D10, D40, D45).
- **Min and max tag counts replace the strong and good counts.** A field fills with strong matches
  first, then good ones while it's under the max, then next best ones **only up to the min**. A
  field with no strong or good match gets the min in next best matches.
- **A matches dropdown** beside "Tag overview" chooses what's staged: Best matches, Best and good
  matches, or All matches. These are the engine's `strong`, `strong-and-good` and `every-field`.
  **The min applies only under All matches,** and shows as inactive otherwise, its tooltip saying
  why.
- **The max is capped at 6 or 8.** A field takes the smaller of its own limit and the max, and its
  row and the preview show that number. A max of 8 needs the rules to carry an explicit `max`, which
  the `'beyond-stored'` check then tests: today two bands of `max` slots each sum to 16.
- **Defaults** ("Reset to default"): Strict, Re-evaluate, min 1, max 4, All matches. Letting a
  developer set them, in the plugin's or a field's options, goes on the roadmap. **The panel opens
  on the last settings used, stored on the scheme record.**

**Good is 85% of strong.** Andy found D41's rule, good from each document's third-best match,
arbitrary: a document can have several strong matches and no good one if that's what its scores
say. Good is now a threshold of its own, 85% of the level's strong threshold on the anchored scale,
never below D41's good floor (the top 20% of all pairs). Measured on `autotag`'s stored scores
through the engine, at the defaults (intended means one of the article's intended concepts, a
yardstick, not ground truth):

| Level | Strong | Good | Good-band pairs, and intended | Tags per article | Intended |
|---|---|---|---|---|---|
| Rigorous | 0.523 | 0.445 | 66, 53% | 1.6 | 68% |
| Strict | 0.478 | 0.406 | 117, 32% | 2.2 | 55% |
| Acceptable | 0.459 | 0.390 | 161, 21% | 2.6 | 49% |
| Permissive | 0.425 | 0.361 | 251, 12% | 3.2 | 42% |

The alternatives measured: the next level's strong gave a band as narrow as 0.019 at Strict, since
the gaps between levels come from the data; 90% gave about 0.05 at every level and 1.7 tags per
article; 80% gave about 0.09, close to D41's rule (2.8 tags per article, 23% of good tags
intended).

**Concept Matches:**

- **Recalibrate scheme stays available** for user agency, as when a new kind of content arrives,
  with its extra cost warned of in a tooltip on the Calibration tile.
- **When a refresh is advised** (documents or concepts changed), a card above the button gives its
  cost, "uses up to N Semantic Search Embedding Queries", with the plan link, and Refresh takes its
  default fill. The plan's estimate is a ceiling, so "up to".
- **Refreshing when it isn't advised opens a modal with the cost,** and the extra recalibration
  cost when that's checked.

**Document Staging:**

- **A type's documents edited since the last refresh get a warning tooltip,** since they can't be
  tagged until the matches are refreshed. Warning tooltips can stack, such as with a type the
  embeddings projection leaves out.
- **Each type and field has a summary bar, and Preview opens the Staging Preview:** one bar per
  document, its removed tags left of 0. It needs sorting and filtering ("changed only"), paging or
  virtualizing for large collections, and the tags' names on hover.
- A field with AutoTag off is disabled.

**Engine consequences, for the next pieces:**

- **Selecting on demand** takes precision, existing tags, min, max and the matches option. The rules
  carry `max`, and bands become `[strong, good]` with thresholds from the level. The default bands
  can then take that order, since the thresholds are named (D45).
- **Branch-filtered fields can come up short in a rebuild.** They draw only on branch members among
  each document's best 12 scheme-wide (D44), so a rebuild can find fewer than a fresh run. Keeping
  each document's best within each branch its fields use would fix it, as D43 did for existing
  tags.

### D47. Selecting on demand (2026-12-16)

**The first engine piece of D46.** A run selected every combination of the staging choices up
front: two existing-tags choices by three matches options (D31). D46's precision, min and max don't
fit in advance, so a run now holds what selection needs, and selects once for whatever the controls
are set to.

**Decided (Andy, as recommended when the piece was proposed):**

- **The settings become rules, and selection's fill stays.** The strong band comes first, then
  the good band, each with the max's slots, and a new `max` caps the field's total. The golden test
  and `pass.ts --check` keep meaning what they did, since they still select with v5's rules.
  Rewriting the fill around named thresholds would have been simpler, but couldn't reproduce v5.
- **Until precision levels set them, the thresholds come from the held calibration:** strong is
  its highest minimum, good its lowest, as `strengthTier` already read them.
- **A run holds each document's candidates as its records keep them,** its best 12 and its existing
  tags. A run then selects exactly what reopening the panel would rebuild from stored scores, so
  the numbers don't move when someone comes back the next day with nothing changed. It also bounds
  what the browser holds to about 15 candidates per document, rather than every concept. The cost:
  branch-filtered fields come up short in a fresh run too, not only in a rebuild, until piece 3
  keeps each document's best within each branch (D46).
- **A min above the max is refused** by the rules' check. The panel's steppers keep them in order.

**Decided (Andy) for the panel's counts, the next piece:**

- **The Tag overview isn't narrowed by step 3's checked fields.** What's chosen in step 3 doesn't
  change step 2's readouts. That reverses the old behavior D42 left for step 3, and the session 4
  kickoff's "all narrowed with `narrowOutcome`". Only staging is narrowed.
- **Each field's summary bar becomes a graph on a single line,** like the Staging Preview's rows,
  with removed tags at the negative end of the scale.

**Built (#260):**

- **`core/autoTag/selection`:** an optional `max` on `SelectionRules`. A field takes the smaller of
  its own limit and the max; `overLimit` still reads the field's own limit. The rules refuse a max
  that isn't a whole number of at least one (`'max'`), and a minimum above it
  (`'minimum-exceeds-max'`). `'beyond-stored'` tests the max, or with none the bands' slots, and
  the minimum against 12, so bands of 8 slots each under a max of 8 pass.
- **`core/autoTag/settings`, new:**
  - `SelectionSettings`: existing tags, matches, min and max. `DEFAULT_SELECTION_SETTINGS` holds
    D46's defaults: re-evaluate, all matches, min 1, max 4.
  - `Thresholds` (strong and good), kept apart from the settings, since the user chooses one and
    the other is worked out and held. `calibratedThresholds` reads them from a calibration.
  - `settingsRules` gives the rules and options, and `selectWithSettings` selects with them. The
    panel's counts and staging both go through it, so what's staged is what the panel showed.
- **`core/autoTag/run`:**
  - `RunOutcome.fields` (each field's candidates and state) and `context` replace `selections`.
  - `selectRun(outcome, rules, options)` selects every field it holds, checking the rules first.
  - `narrowOutcome` narrows the fields, so staging selects only the chosen ones.
- **`core/autoTag/summary`:** `summarizeRun` reads one selection. Its tiers come from the rules
  that selection was made with, not the run's calibration, since precision levels will differ
  from it.
- **The run holder:**
  - A finished run holds its rules (the project's, with the scheme's overrides) in place of a
    summary worked out for fixed choices.
  - `apply` takes the settings, and the thresholds, defaulting to the held calibration's.
    `AppliedResult` and the staging state carry both.
  - Settings the rules refuse stage nothing and say why, through the same toast as a refused
    release.
  - "Nothing to stage" now says "These settings change no documents." The toast's copy is still a
    draft.
- **The fixture scripts:** `pass.ts` and `stage-check.ts` select with `selectRun` under the
  default rules and the held calibration.

**Checked:**

- **The gate:** 94 files and 1,196 tests.
- **`pass.ts --check` on `autotag`:** 0 searches, 0 record writes, and the first pass's tags on 73
  of 73 articles.
- **The trim is tested both ways.** With every candidate held, a run gives a document whose best 12
  are all blocked its 13th, which a rebuild can't; with the trim, both give nothing.
- **What one selection costs,** measured on synthetic outcomes in a throwaway test (Node, one
  thread): 10 ms at 1,000 documents with 2 fields each; 81 ms at 10,000 with 2; 112 ms at 10,000
  with 3 fields and 300 concepts. That's fine on each control change. At the largest sizes, the
  panel may want to debounce its steppers.

**Two smaller consequences:**

- **Under the settings, an existing tag a better match displaces is reported `'field-full'`, not
  `'replaced'`.** Each band has the max's slots, so existing tags always find band room, and the
  max is what pushes them out. Either way it's removed for a better-scoring match, never more than
  were added.
- **A fresh run selects only from what records keep.** On `autotag` that changes nothing (73 of
  73). It differs only where a document's 13th match or lower would be picked: its best 12 all
  blocked or beside a pinned tag, or a branch field (above).

**Left for later pieces:**

- **The panel's counts (1b):** the Tag overview tiles, the tags-per-document histogram, each
  field's single-line bar, and the Staging Preview's rows, from one selection.
- **Step 1's field limit** (`fieldLimit`) still shows the bands' slots for a field with no limit
  of its own: 6 by default. Under D46 it's the smaller of the field's limit and the max. That's for
  the panel.
- **Precision levels (piece 2):** thresholds from the level and the floors, held on the scheme
  record with the last settings used. The bands' target shares and the calibration's minimums
  then go, and the default bands can take the strong-first order.

### D48. The panel's counts (2026-12-16)

**The second engine piece of D46:** everything the panel shows of one selection, from Andy's
Figma frames and D47's two rules for them.

**Decided (Andy, as recommended when the piece was proposed):**

- **Tags per document sums a document's tags across all its fields,** as the chart's label says. A
  post with three fields counts all three.
- **A document that both gains and loses a tag counts as losing one.** Removals are what an editor
  checks.
- **A document has no tags when none of its fields holds one.** A field left empty in a document
  tagged elsewhere shows in that field's own "with no tags".

**Decided (Andy) for the Staging Preview:** each row's document title links to the document and
opens it in a pane to the right, as concept links do in Tree View. The rows carry each document's
id for it.

**Built (#262):**

- **`core/autoTag/overview`, new:** `overviewOf(outcome, selection, thresholds, max)`, from the
  run's whole selection, never one narrowed to the fields checked for staging (D47).
  - **The parts of a field's tags after staging,** in the order the bars draw them (`PARTS`):
    removed, kept, then new strong, good and next best. A new tag's strength is its score against
    the thresholds the selection was made with. A field's minimum tag is always next best, since
    it's there because the field had too few matches. Kept includes pinned tags.
  - **The Tag overview:** new tags by strength, existing tags kept and removed, and documents
    changed and with no tags. The changed count is exactly the documents staging writes.
  - **Tags per document:** for each number of tags after staging, how many documents end with that
    many, as unchanged, gaining or losing. It's indexed from 0 to the most any document holds; the
    panel chooses the buckets, such as "6+".
  - **Each field's summary,** by document type and field: totals and per-document averages of each
    part, for the single-line bar; the average after staging; documents changed and left with no
    tags; and the field's cap.
  - **The Staging Preview's rows:** each document's parts, with the concept ids behind each, and
    whether it changed.
- **`fieldCap`** (`core/autoTag/selection`): the smaller of a field's own limit and the max. The
  selection's limit and the overview's cap share it.
- **`RunOutcome.types`:** each document's type. `narrowOutcome` reads it in place of a document
  list, and the run holder no longer keeps one.
- **`summarizeRun`** loses its counts and tiers, which the overview replaces. It keeps the
  concepts no field picks, the documents on a minimum tag, and the recalibration figures.

**Checked:**

- **The gate:** 95 files and 1,209 tests. **`pass.ts --check`:** 0 searches, 73 of 73.
- **The overview on `autotag`'s stored scores,** a read-only throwaway script, 0 searches, at D46's
  default settings (min 1, max 4, all matches). The corpus's articles hold no tags, so nothing is
  kept or removed:

  | Thresholds | New: strong, good, next best | Tags per article | At the max of 4 |
  |---|---|---|---|
  | The held calibration's, 0.43 and 0.36 | 114, 118, 2 | 3.21 | 44 of 73 |
  | D46's measured Strict, 0.478 and 0.406 | 70, 88, 5 | 2.23 | 15 of 73 |

  Strict's 2.23 agrees with D46's 2.2. The held calibration's thresholds sit near D46's
  Permissive, so until precision levels replace them the panel would open on looser matching than
  its Strict default.

**Left for the panel:**

- **Document titles for the Preview.** A run doesn't read them: that changes the run-documents
  query, a seam to decide with the Preview.
- **Concept names on hover,** from the scheme's concepts.
- **Step 1's "max N tags"** still reads `fieldLimit`; under D46 it's `fieldCap`.

### D49. Thresholds from a precision level (2026-12-16)

**The first half of the strictness piece (D41, D46):** the strong and good thresholds worked out
from a precision level, from a run's stored scores, with no search. Holding them on the scheme
record is the second half.

**Checked before building, offline on the first pass's full matrix** (`evidence/autotag-pass-1.json`,
no search): the plain rule reproduces D46's table, and D41's floors come out at 0.404 for strong
(the top 8% of all pairs) and 0.344 for good (the top 20%, as D41 measured).

**Decided (Andy, as recommended when the piece was proposed):**

- **Until floors are measured and held, the held calibration's minimums serve as them.** They're the
  same kind of number, a share of all pairs, but at 15% and 5% rather than 20% and 8%, so a little
  stricter: 0.43 and 0.36 on `autotag`. Every calibration has them, which also answers the session 4
  kickoff's question of a fallback for calibrations made before floors existed.
- **Thresholds are unrounded.** The panel names levels, not numbers, and rounding Strict's 0.478 to
  0.48 would move tags for nothing.

**Built (#264):**

- **`core/autoTag/settings`:**
  - `Precision` (`rigorous`, `strict`, `acceptable`, `permissive`), `PRECISIONS` in the panel's
    order, and `PRECISION_SHARES`: a half, two-thirds, four-fifths and nine-tenths of documents.
  - `SelectionSettings.precision`, Strict by default, so "Reset to default" covers it.
  - `GOOD_OF_STRONG`, 0.85.
  - **`levelThresholds(best, precision, floors)`:** strong is the best match that the level's share
    of documents reach, never below the strong floor; good is 85% of strong, never below the good
    floor. With no documents, the floors themselves. Floors with good above strong are refused.
  - **`thresholdsFor(outcome, precision)`:** the run's thresholds at a level, floored by the held
    calibration. The panel and staging both go through it.
- **`RunOutcome.best`:** each document's best match across every candidate the run scored, whatever
  its fields take, so a branch field's document counts by its scheme-wide best. Over every document
  the run covered, never only those chosen for staging (D41).
- **Staging:** thresholds `apply` isn't given come from the settings' level, in place of the held
  calibration's minimums.

**Checked:**

- **The gate:** 95 files and 1,219 tests. **`pass.ts --check`:** 0 searches, 73 of 73.
- **Each level on `autotag`'s stored scores,** a read-only throwaway script, 0 searches, at D46's
  other defaults (re-evaluate, all matches, min 1, max 4):

  | Level | Strong | Good | Articles with a strong match | New: strong, good, next best | Tags per article |
  |---|---|---|---|---|---|
  | Rigorous | 0.523 | 0.444 | 37 of 73 | 45, 61, 9 | 1.58 |
  | Strict | 0.478 | 0.407 | 49 | 70, 87, 5 | 2.22 |
  | Acceptable | 0.459 | 0.390 | 59 | 86, 103, 4 | 2.64 |
  | Permissive | 0.430, raised to the interim floor | 0.365 | 64 | 114, 108, 2 | 3.07 |

  These agree with D46's 1.6, 2.2, 2.6 and 3.2 tags per article. Each level gives at least its
  share of articles a strong match, except Permissive, which the floor holds at 64 rather than 66:
  holding a level out of chance territory is what floors are for. With D41's real floors, Permissive
  gives 0.425 and 0.361, 66 articles and 3.18 tags per article, and the other levels are unchanged.

**Left for the second half (2b), the scheme record:**

- **Floors measured at every full pass** and held (D41). Where they live, beside the calibration or
  as its minimums, is a seam.
- **The thresholds held until the level changes** (D12, D41), and the free note "this level would
  now give different thresholds".
- **The last settings used,** read when the panel opens (D46), and when they're written.
- **The config:** the rules' band counts and minimums no longer drive the panel, and their shares
  then only drive calibration. The golden test pins `DEFAULT_SELECTION_RULES` to v5, so changing
  the defaults needs it to carry its own v5 rules.

### D50. Floors at every full pass (2026-12-16)

**The second part of the strictness piece (D41, D49):** the floors measured at every full pass and
held on the scheme record. D49's second half is split in two: this, then holding the settings and
thresholds.

**Decided (Andy, as recommended when the piece was proposed):**

- **The floors are a field of their own on the scheme record,** `floors`: strong, good, and when
  they were measured. The calibration stays the zero point, with its date, document count and thin
  flag, held until the user recalibrates (D12). The floors refresh at every full pass (D41). Kept
  inside the calibration, a pass that doesn't recalibrate would rewrite a calibration it's meant to
  hold, or need a second date.
- **The shares are constants,** 8% for strong and 20% for good (`FLOOR_SHARES`): D41's first
  guesses. Making them configurable belongs with the config cleanup.
- **No backfill on `autotag`.** It keeps D49's interim floors until its next full pass, which costs
  36 searches. Only Permissive differs.

**Built (#266):**

- **`core/autoTag/calibration`:** `FLOOR_SHARES`, `Floors`, and `measureFloors(scores)`: the score
  each share of all pairs reaches, by `calibrate`'s rank rule, unrounded like the thresholds.
- **`core/autoTag/run`:**
  - `RunInput.floors`, the held floors as read.
  - `RunOutcome.floors`: measured from every pair on a full pass, on the scale the run uses, the
    held zero when it doesn't recalibrate; otherwise the held floors, or `null`.
  - A full pass writes its floors with its records: beside the calibration in one patch when it
    recalibrates, alone when it holds it (`floorsWrite`). A partial update writes none.
- **`core/autoTag/records`:** `SchemeRecord.floors`, optional, `null` on a new record, and
  `heldFloors`, which takes a record's floors without their date.
- **`thresholdsFor`** floors by the run's floors, and by the held calibration's minimums only where
  none have been measured.
- **The run holder and the fixture scripts** read the floors with the calibration.

**Checked:**

- **The gate:** 95 files and 1,231 tests. **`pass.ts --check`:** 0 searches, 0 record writes, 73
  of 73.
- **`measureFloors` on the first pass's full matrix** (`evidence/autotag-pass-1.json`), as a test:
  0.4037 and 0.3444, D41's floors.
- **A test the change made stale:** an edited document's update that becomes a full pass asserted
  that the scheme record wasn't written. It now writes the floors, and the test asserts the
  calibration isn't.

**Not changed:** `pass.ts --run`, the fixture's own first pass, writes its calibration through its
own path, without floors. The engine's full passes write them.

**Left for 2c:** holding the settings and the thresholds on the scheme record, and the note "this
level would now give different thresholds".

### D51. Held settings and thresholds (2026-12-16)

**The last part of the strictness piece (D12, D41, D46):** the panel opens on the settings last
staged under, and at their level the thresholds don't shift as content changes.

**Decided (Andy, as recommended when 2b was proposed):**

- **The settings and thresholds are held at staging,** in the same patch as the staged release, so
  "the last settings used" (D46) are the last ones staged.
- **"This level would now give different thresholds" shows only when re-applying the level would
  change at least one tag,** with how many tags and documents would change. That replaces D37's
  drift advice, which compared shares of pairs with targets.

**Decided (Andy), for how pieces land:** one PR per batch of pieces, not one per piece. Each piece
keeps its sub-issue, its D-entry and its two commits, each with `Closes #N`, on one working branch;
the batch's PR carries them all. 2a to 2c are on `test/266-floors`. The session 4 kickoff's ground
rules predate this.

**Built (#267):**

- **`core/autoTag/records`:** `SchemeRecord.matching`, the settings and thresholds last staged
  under and when, optional, `null` on a new record; `HeldMatching`, and `heldMatching`, which takes
  a record's without its date. Named after the panel's Matching Behavior section.
- **`stagedWrite`** takes the matching settings and thresholds, and sets them in the release's
  patch.
- **`core/autoTag/run`:** `RunInput.held` and `RunOutcome.held`, as read.
- **`core/autoTag/settings`:**
  - **`thresholdsFor`** gives the held thresholds at the held level, and any other level's fresh.
  - **`freshThresholds`**, what `thresholdsFor` was: the level worked out again from the run's best
    matches and floors.
  - **`levelDrift(outcome, base, settings)`:** while the panel's level is the held one, the fresh
    thresholds and how many tags and documents re-applying them would change, comparing selection
    under each over the run's whole outcome; `null` when nothing would change. Re-applying is
    staging under the fresh thresholds, which are then held.
- **The run holder** reads the held settings with the calibration and floors. `apply` defaults to
  `thresholdsFor`, so a staging at the held level stages at the held thresholds. It holds what it
  stages under in the release's write, and updates the run's `held` so a second staging in the same
  session sees it.
- **The fixture scripts** read the held settings too.

**How it behaves:**

- **A staging that changes nothing creates no release and writes nothing,** so its settings aren't
  held.
- **A staging refused after the release was recorded keeps the held settings.** The release's record
  is cleared when the release was never made; the settings it was tried under stay, since the user
  chose them.
- **Switching to another level and back** returns to the held thresholds.

**Checked:** the gate, 95 files and 1,240 tests; `pass.ts --check`, 0 searches, 73 of 73. Two hook
tests asserted that applying left a run's outcome unchanged. Its `held` now reflects what staging
wrote, and they say so.

**Left:**

- **The config cleanup, next in this batch:** the rules' band counts and minimums no longer drive the
  panel, their shares only the calibration's minimums, now the floors' fallback. The golden test
  pins `DEFAULT_SELECTION_RULES` to v5, so changing the defaults needs it to carry its own v5
  rules.
- **D37's drift advice** in `recalibrationAdvice` is superseded by `levelDrift`. It goes with piece
  3's recalibration advice, which keeps "thin" and adds the embedding-model check.

### D52. The configuration, after the strictness piece (2026-12-16)

**The cleanup closing the strictness piece's batch.** D46's settings took over the bands' counts and
minimums, the minimum and the max; D50's floors took over the shares. The `autoTag.rules` option
still carried them all, and the golden test pinned the plugin's defaults to v5's.

**Decided (Andy, as recommended when the piece was proposed):**

- **`autoTag.rules` keeps the three rules that still change selection:** `specificity`,
  `topConcepts` and `shortlistSize`, and a scheme overrides the same three. Selection still takes
  bands internally, built from the panel's settings.
- **A new calibration measures its minimums at the floors' shares,** 20% and 8% of pairs, so a
  record's fallback floors equal its measured ones. Stored calibrations keep theirs: `autotag`'s
  0.36 and 0.43, at 15% and 5%.
- **D37's drift advice is removed now,** since its targets were the shares, and `levelDrift` (D51)
  replaces it. "Thin" stays; piece 3 adds the embedding-model check.

**Built (#268):**

- **`core/autoTag/selection`:** `AutoTagRules`, the three rules. `SelectionRules` is
  `AutoTagRules` with the bands, minimum and max selection takes. A band is `{count, min}`, without
  a share, and `'band-share'` is gone. `DEFAULT_SELECTION_RULES` is v5's rules, `selectTags`' and the
  golden test's default, no longer the plugin's.
- **`core/autoTag/config`:** `DEFAULT_AUTO_TAG_RULES` (narrower wins, top concepts as leaves, a
  shortlist of 15), `autoTagRulesProblems` (`'specificity'`, `'top-concepts'`,
  `'shortlist-size'`), and `mergeRules`, which takes only the three rules, so a scheme's stored
  rules from before #268 lose their bands, minimum or max.
- **`core/autoTag/calibration`:** `calibrate(matrix)` takes no rules: its minimums are at
  `FLOOR_SHARES`, good then strong, so `withCalibration` still sets v5's bands by position.
  `recalibrationAdvice(calibration, current)` gives "thin" only, and `DRIFT_TOLERANCE` is gone.
- **`strengthTier`** (`core/autoTag/strength`), unused since D48, is gone.
- **`fieldLimit(field, max)`:** step 1's "max N tags" is the smaller of the field's own limit and
  the max, marked as the default when the max caps it. Until the panel passes its setting, it's
  D46's default of 4.
- **The run, the status, the summary and the holder** take `AutoTagRules`. The fixture scripts select
  with v5's rules at the held calibration.

**One change to look at:** step 1's label for a field with no limit of its own reads "up to 4 tags
(default)", where it read 6, and a field whose limit is above 4 reads 4. The panel will show the
max set in Matching Behavior.

**Checked:** the gate, 94 files and 1,235 tests (strength's test file went with it); `pass.ts
--check`, 0 searches, 73 of 73; the golden test, under v5's own rules.

**Changed for the fixture:** `pass.ts --run`, the dev corpus's first pass, would now calibrate at 20%
and 8%, so re-running it gives different minimums than the evidence's. It spends 36 searches and
isn't run without a go-ahead.

### D53. Staging to drafts where releases aren't available (2026-12-17)

**Sanity's answer** (relayed by Andy): creating releases through the API on a plan without Content
Releases is a bug, not a feature, and not to be relied on. The plugin had done it on the dev
project (D27, ADR 0008's fixtures). This settles the open question "Releases on smaller plans".

**Decided (Andy):** stage to a release where releases are available, and write drafts otherwise.
D7 always meant drafts as the fallback.

**Decided (Andy, as recommended), for the drafts path as a batch:**

- **Detect, don't configure:** Studio's own check (below), read once.
- **Undo restores what a staging changed:** the tag fields put back on drafts that already existed,
  and the drafts AutoTag created discarded, if nobody has edited them since.
- **Publish covers only the drafts AutoTag created and nobody has edited since.** A draft that
  existed before may hold an editor's unfinished work, so it stays with its editor. The panel
  lists them.
- **Types that publish on edit (`liveEdit`) are skipped,** with a reason, as read-only fields are
  (D35): a draft can't hold their changes.
- **The drafts path comes before piece 3,** in this order: detection, the writer, then the record
  with undo and publish. Most Studios will stage this way, and the panel's Document Staging
  depends on it.

**How Studio decides** (read from the sanity 7.0.0 bundle): it requests the project's `/features`
list once per session, and offers releases when the list includes `contentReleases`. A failed or
timed-out request counts as no. On top, it dry-runs release actions for the user's permission,
honors the workspace's `releases: {enabled: false}` and `releases.limit`, and checks the plan's
active-release quota when a release is created.

**Measured on the dev project** (`zw90ihi2`), a read-only script, no search: its list has no
`contentReleases`. It has `singleDocRelease`, Studio's scheduled drafts, a release holding one
document, which can't stage many at once, and `scheduledPublishing`.

**Built, the first piece (#270):**

- **`core/autoTag/target`:** `stagingTarget(support)`: `'release'` when the features include
  `contentReleases` (`RELEASES_FEATURE`) and the workspace's `releases.enabled` isn't false,
  `'drafts'` otherwise, a list that couldn't be read included. `parseFeatures` reads the answer,
  and anything but a list of names counts as unread, never as releases.
- **The port's `useReleaseSupport()`:** the feature list and the workspace's option, read once. The
  Studio adapter sends `/features` as Studio does, and answers `null` features when it's refused
  or times out. The fake defaults to releases available, so the staging tests stand as they are.
- **The run holder's `staging`:** `'release'`, `'drafts'`, or `null` while it's read, for the panel
  and, next, for staging. `useSchemeRun` passes it on.

**Left to staging:** the user's permission and the plan's release quota. Studio checks them in the
UI; staging reports a refusal (D27).

**Checked:** the gate, 95 files and 1,245 tests.

### D54. The drafts writer (2026-12-17)

**The drafts path's second piece (D53):** where releases aren't available, a run's tags are written
to each document's draft.

**Built (#271):**

- **`core/autoTag/stage`:**
  - **`draftActions`:** one `sanity.action.document.edit` per document, on its `draftId`, which
    the Actions API makes from the published document when there's no draft, as Studio's form
    does. The patch is the release writer's, now shared (`stagedPatch`): kept items as they were,
    removed ones out, added ones appended once, a single reference cleared when only removed.
  - **`draftSeedFor`:** the draft, else the published document, and whether there was a draft:
    what the field values are worked out from. **`draftSeedIds`** reads published and draft only.
  - **`liveEditTypes`:** the document types that publish on edit.
- **`liveEdit` from the schema:** the walk reads a type's `liveEdit`, and `SchemeField` and
  `RunFieldSpec` carry it, present only when true, so the panel can say why too.
- **The port's `useStageToDrafts`:** the adapter shares the release writer's reads (the seeds under
  `raw`, which added concepts are published, the fields' kinds and `readOnly` checks) and posts one
  request per document. A document of a type that publishes on edit is skipped with all its fields;
  read-only fields are skipped as for a release (D35).
- **`StageResult.skipped` names its reason,** `'read-only'` or `'live-edit'`.
- **The run holder's `apply` follows the staging target:**
  - **Drafts:** no release created, recorded or checked for, so an open release on the record
    doesn't block it. The settings and thresholds staged under are held with `matchingWrite`.
  - **Not yet known:** staging is refused, with a message, until the check is in.
  - **A release:** as before.
  - The staging state and `AppliedResult` carry the target; the staging state's `release` is `null`
    for drafts.
- **The toasts** say "written to drafts" for drafts, and count each skip reason. "Nothing to stage"
  now means nothing was staged, failed or skipped, since a drafts staging has no release either way.
  The copy is still a draft.

**Checked:** the gate, 95 files and 1,260 tests; `pass.ts --check`, 0 searches, 73 of 73.

**Not yet checked against the live API:** that an edit on a document's `draftId` makes the draft
from the published document, as Sanity's docs and D7 have it, and leaves the published document as
it was. D27 checked the release writer on `autotag` with `stage-check.ts`. A drafts check there
writes to `autotag`, so it waits for a go-ahead; it fits with the next piece's undo and publish.

### D55. Undo and publish for drafts (2026-12-17)

**The drafts path's last piece (D53, D54):** a record of what staging to drafts changed, so it can
be undone, and the drafts AutoTag made can be published.

**Built (#272):**

- **`core/autoTag/drafted`:**
  - **The record, per document:** whether it had a draft before AutoTag's edit, the draft's
    revision after it, and each changed field's value before, as JSON text. A reference stored on
    the scheme record would be a real reference, and would keep the concept from being deleted, so
    none is stored.
  - **`mergeDrafted`:** a second staging of the same document keeps the first one's state before
    AutoTag, gaining only fields first changed now, with the latest revision. Undo goes back to
    where AutoTag started.
  - **"Nobody has edited it since"** means the draft's revision is still the one AutoTag's edit
    left. A revision that wasn't recorded counts as edited, so nothing is discarded blind.
  - **`undoSteps`:** a draft AutoTag created, untouched, is discarded
    (`sanity.action.document.discard`); one that existed, untouched, has its tag fields put back,
    a field that was empty cleared. A draft edited since is left to its editor; one gone, published
    or discarded since, is noted.
  - **`publishSteps`:** only a draft AutoTag created and nobody has edited, with
    `sanity.action.document.publish` guarded by `ifDraftRevisionId`. A draft that existed before,
    or was edited since, is left to its editor.
- **`SchemeRecord.drafted`,** `{at, documents}`, optional, `null` on a new record; `recordedDrafts`
  reads it, and `draftedWrite` sets it whole, or clears it when nothing is left.
- **The port:**
  - The drafts writer reports each staged document's edit: whether it had a draft, its fields
    before, and its revision after, which is the request's transaction.
  - **`useReadDraftRevisions`** reads the recorded drafts' revisions under `raw`.
  - **`useSendDraftActions`** sends undo's or publish's actions, a request per document, going on
    past one that fails.
- **The run holder:**
  - **After staging to drafts,** it records what changed, merged with what was recorded. If that
    record can't be saved, the drafts stand and the toast says undo won't cover them.
  - **`undoDrafts` and `publishDrafts`,** passed on as `undo()` and `publish()`, one scheme at a
    time, as staging is. Each reads the record and the drafts' revisions, sends the steps, and
    writes what's left, and says what it did: done, failed, left to editors, and gone.
  - **What's left after undo:** only documents whose request failed, to try again. The rest is
    done, and a draft edited since is its editor's.
  - **What's left after publish:** documents whose request failed, and the drafts left to their
    editors, which undo can still put back.

**Checked:** the gate, 96 files and 1,278 tests.

**Checked live on `autotag` (2026-12-17, Andy's go-ahead, no search),** with a throwaway script
using the core as the adapter does, on three articles, one given a draft of its own first. 22 of 22
checks passed:

| Step | Result |
|---|---|
| An edit on a `draftId` with no draft | Makes the draft from the published document, whole: title and body as published |
| Staging all three | The themes as planned; each request's `transactionId` is the draft's `_rev` after it; the published documents untouched; `hadDraft` only for the one with a draft |
| Undo | The two drafts AutoTag made discarded; the third's themes put back, its editor's title kept; the published documents untouched |
| Staging two again, then publish | Both published with the staged themes, their drafts gone |
| A draft edited after staging | The publish refused: "unexpected revision ID" |
| Restore | No drafts left, every article's themes and title as before. The two published twice have new published revisions |

This also settles D54's open question about an edit on a draft id.

**The limits staging can meet,** looked into after the check (Andy's question: is it capped at 500
documents, or 1,000?), are in `capacity.md`: no limit at 500; a release's 1,000 versions; the plan's
documents per dataset, which drafts and versions count toward; the 4 MB request; and a semantic
search's documents scored, which Sanity doesn't document and we haven't measured past 73.

### D56. Rounds of 1,000 (2026-12-17)

**Decided (Andy):** staging goes in rounds of at most 1,000 documents to drafts too, not only to a
release: a cap of the same size keeps a staging's time, its extra drafts, the drafts record and a
reviewer's load in bounds. **A drafts round waits until the last is settled,** as a release round
waits for its release.

**Decided (Andy, as recommended):**

- **A round takes the first 1,000 in the order the run read them.** Later rounds pick up the rest,
  since documents already tagged read back as tagged.
- **Count only:** a release's 100 MB is left to the clean stop, since measuring each document
  would mean reading every one whole, and 1,000 documents of typical size come nowhere near it.
- **A round stops cleanly when the same error repeats** for several documents in a row. Sanity
  doesn't document the wording of the dataset-limit error, and we can't trigger it on a test
  dataset; the repetition catches it, a size refusal, a rate limit or a permission problem alike.

**Built (#273):**

- **`core/autoTag/rounds`:** `ROUND_SIZE` (1,000) and `nextRound`; `REPEATED_FAILURES` (5) and
  `failureStreak`, the stop rule, reset by a success or a different error; `draftsWaiting`, the
  drafts AutoTag made that are unpublished and untouched, which hold up a drafts round; and
  `stillDrafted`, the record's entries undo can still reach.
- **Both writers** stop a round after five documents in a row fail with the same error, and report
  it in `StageResult.stopped` with the documents not tried.
- **The run holder** stages one round. A drafts round reads the record and its drafts' revisions
  first, and refuses while any draft AutoTag made is waiting. Drafts edited since, or gone, drop
  out of the record, so it holds at most about one round. `AppliedResult.remaining` counts what's
  left: past the round, plus any not tried; every document the settings would change when a round
  was refused.
- **The toasts** say how many are left for the next round, and when a round stopped, with the
  error.

**Checked:** the gate, 97 files and 1,292 tests, among them a release round of 1,000 from 1,002
documents.

**What a round waiting means in practice:** a drafts round with any draft AutoTag created left
unpublished blocks the next, until it's published, undone, or edited by someone. Drafts that
existed before staging never block it.

### D57. Record writes under 4 MB (2026-12-17)

**Piece 3's first part:** a run wrote all its records in one request, which the Content Lake
refuses past 4 MB: around 1,900 documents for a full pass (D39's sizes), and every update that
costs a full pass rewrites every record (D42).

**Built (#274):**

- **`recordBatches`** (`core/autoTag/recordWrites`): a run's writes in requests under
  `RECORD_BATCH_BYTES`, 3.5 MB of JSON, leaving room for the request around them. Each record's
  mutations stay together, in order; the concept records are packed in order; a record larger than
  the budget goes alone. **The scheme record's mutations go last, on their own,** so its
  calibration, floors and last run land only once every concept record has: a run counts as done
  only once its records are in.
- **The run holder** sends them one after another. A failed request stops the rest and sets
  `recordsError`, and the next run pays again for what wasn't written, as before.

**Measured offline** (a throwaway test, synthetic full passes through `assembleRun`, 36 concepts,
UUID ids, no search):

| Documents | All writes in one request | Requests now | Largest |
|---|---|---|---|
| 1,000 | 2.06 MB | 2 | 2.06 MB |
| 2,500 | 5.14 MB, refused before | 3 | 3.42 MB |
| 10,000 | 20.5 MB | 7 | 3.43 MB |

**Found by the measure, and fixed:** at 10,000 documents `calibrate` overflowed the call stack. It
took the pass's lowest raw score with `Math.min(...)` over every pair, and 360,000 arguments are
more than a call can take. Node overflows at about 124,000 (measured), about 3,400 documents at
36 concepts, and a browser's limit depends on its stack; past it, a first pass or a recalibration
would have failed outright. It's a loop now, and a test calibrates
200,000 pairs. No other spread in the core grows with the collection.

**Checked:** the gate, 97 files and 1,299 tests; `pass.ts --check`, 0 searches, 73 of 73.

### D58. Each branch's best twelve (2026-12-17)

**Piece 3's next part (D44, D46, D47):** a branch-filtered field draws only on its branch's
members, but each document kept its best 12 concepts scheme-wide (D3, D16) and its existing tags
(D43). A branch whose members all ranked 13th or lower for a document left its field short or
empty. Since D47 a run selects from what records keep, so this showed in every run, not only in a
rebuild.

**Measured first, offline, on `autotag`'s first pass** (`evidence/autotag-pass-1.json`, 0
searches). Each of the scheme's six grouping top concepts became the branch of a field on all 73
articles, at D46's defaults and Strict, and each field's selection was compared with a selection
from every score:

| Branch | Members | Fields left empty that every score would tag |
|---|---|---|
| Social Organization | 5 | 38 of 73 |
| Economy and Exchange | 7 | 19 |
| Ritual and Belief | 4 | 13 |
| Technology and Material Culture | 6 | 10 |
| Research Methods | 8 | 9 |
| Population and Environment | 4 | 8 |
| **All** | | **97 of 438** |

- **A run and a rebuild agreed in every field.** Both were short.
- **All 97 missing tags were the minimum's next best.** In a scheme of 36 concepts, a branch member
  outside a document's best 12 is never a strong or good match. In a larger scheme it can be: a
  document can have more than 12 good matches.
- **On the shortlist path,** an edited document is scored only for its shortlist of 15, and its
  stored scores, kept under its old fingerprint, no longer count. Taking each article's best 15 by
  forward score as its shortlist, the best case for the chunks, 62 of 438 branch fields came out
  empty after an edit, even with each branch's best kept.

**Decided (Andy, as recommended):**

- **Each document keeps its best 12 within each branch its fields use,** beside its best 12
  scheme-wide and its existing tags. Twelve because a branch field can ask its branch for up to
  the max, and `'beyond-stored'` allows a max of up to 12. The same number keeps that check meaning
  the same for every field, adds no constant, and leaves the records independent of the max's cap,
  still open (6 or 8, D46). On `autotag` keeping 4 would have done, but only because just the
  minimum was at stake.
- **The branches are those of the document's own fields,** read from each field's `branchId`. The
  records' shape doesn't change, only which entries are kept.
- **On the shortlist path, each of those branches is shortlisted too,** from the chunk searches'
  own ranking, which already scores every concept in play, so the ranking costs nothing. The
  branch's shortlist is the scheme's shortlist size. Its extra forward searches are shared by every
  changed document that shortlisted the same concept. The alternatives: accepting the gap, which
  would last until a full pass that may never come; or making every such update a full pass.
- **`'beyond-stored'` is unchanged.** It now holds for a branch field too.

**Built (#275):**

- **`assembleRun`** keeps each document's best `RETAINED_PER_DOCUMENT` within each branch its
  fields use, and a run holds them as candidates, so it selects what a rebuild would.
- **`planRun`'s shortlist estimate** counts, for each changed document, each of its branches'
  members in play, up to the shortlist size. A document with many branch fields can make an update
  cost as much as a full pass, and then it is one (D41).
- **`shortlistSearches`** adds each branch's own shortlist to the document's forward searches.
- **`shortlistConcepts`** (`core/autoTag/shortlist`) takes an optional set of concepts to rank
  among.

**Checked:**

- **The gate:** 97 files and 1,306 tests, among them a branch field whose fourteen members all rank
  below a document's best 12, in a run, in a rebuild, and after an edit on the shortlist path.
- **`pass.ts --check`:** 0 searches, 0 record writes, 73 of 73. `autotag`'s articles have no
  branch field, so nothing changed there.

**Measured after, offline (0 searches):**

- **A full pass, the six branch fields above:** 0 of 438 differ from a selection from every score,
  at a max of 4 and of 8.
- **The shortlist path, one branch field per article,** each article edited in turn, its chunks
  ranked as its forward scores are (the best case):

  | Branch | Fields wrong before | After | Searches per edit, before and after |
  |---|---|---|---|
  | Economy and Exchange | 14 of 73 | 0 | 16.0 → 20.5 |
  | Research Methods | 6 | 0 | 16.0 → 20.1 |
  | Technology and Material Culture | 7 | 0 | 16.0 → 19.4 |
  | Population and Environment | 2 | 0 | 16.0 → 18.0 |
  | Ritual and Belief | 10 | 0 | 16.0 → 18.5 |
  | Social Organization | 23 | 0 | 16.0 → 19.7 |

  No edit became a full pass. With all six branch fields on one article, they cover 34 of the 36
  concepts, so every edit does.
- **What records keep, a full pass:**

  | | Scores kept per document | Record writes |
  |---|---|---|
  | `autotag`, no branch field | 12 | 162 KB in 2 requests |
  | `autotag`, one branch field | 14.4 to 17.0, by branch | 191 to 223 KB |
  | `autotag`, all six | 34.2 | 433 KB |
  | Synthetic, 10,000 documents, no branch field | 12 | 24.5 MB in 9 requests |
  | Synthetic, one branch field of 8 members | 17.3 | 35.4 MB in 13 |
  | Synthetic, all six | 34.0 | 69.4 MB in 34 |

  The synthetic passes reuse `autotag`'s hierarchy under UUID ids, with random scores at full
  precision, so their bytes per score run higher than real ones; the ratios are the point. Every
  request stays under 3.5 MB (D57). At worst a branch field adds 12 scores per document: a branch
  of 12 or more members, none of them among the document's best.

**Not changed:** `retainScores`, which the corpus fixture's own first pass uses (`pass.ts --run`),
keeps the best 12 alone. `autotag`'s articles have no branch field.

**Found, and parked:** a field whose branch filter changed since the last run that scored its
documents comes up short until they're scored again, since the records don't say which branches
they kept scores for. Recording each field's branch in `lastRun` (D32) would let a plan search a
new branch's members over every document, one search per member.

### D59. The embedding-model check (2026-12-17)

**Piece 3's next part (D3, D20, D41):** recalibrating is advised after a thin first run, or when
Sanity changes its embedding model. The second wasn't built. D3 named the check: a concept's
self-match, its own document's score against its own text, doubles as a canary, and a move beyond
run-to-run noise means the model changed.

**Measured, already on record:** three searches of Radiocarbon Dating's text gave self-matches of
9.758 and 9.760 (D20) and 9.7577 (the first pass), within 0.0023 of each other. A real model
change can't be triggered, so the check is tested with fixtures only.

**Decided (Andy, as recommended):**

- **Every run that searches compares, for free.** Each forward search already scores the concept's
  own document. A run compares each concept it searched whose query text hasn't changed since its
  record was last scored: the fresh self-match against the record's, whichever scheme's run wrote
  it, since the model is the dataset's, not a scheme's. A full pass compares every candidate; an
  edited article on the shortlist path, its 15 to 20; a run that searches only edited or new
  concepts, none.
- **A change is seen when more than half the concepts compared moved by more than 0.01, with at
  least 3 compared.** A changed model moves every concept's self-match. An edit to a concept outside
  its query text moves only that one's, which a projection that embeds more fields, or none, lets
  through.
- **Held on the scheme record, `modelShift`,** written by the run that sees it and cleared by the
  next calibration. That run overwrites the self-matches it compared, so the next run couldn't see
  the change again, nor a free rebuild at all; held, the panel keeps advising until the user
  recalibrates. The alternatives: each concept's self-match kept in the calibration and compared at
  every assembly, which counts concepts edited since as moved and mixes runs before and after the
  change; or advice only in the run that saw it, lost when the panel reopens.
- **A recalibrating run never sets it.** It would see the same change, and it is the answer.
- **The run writes its records as usual, and advises.** Recalibration stays advised, not forced
  (D41). The cost: on the shortlist path, a concept searched over a few documents keeps the rest's
  old scores under its new self-match, so their matches are off until a recalibration, which is
  what the advice says. The alternative, writing no concept records and offering only Recalibrate,
  spends the run's searches for nothing and needs a state of its own in the panel.
- **`model` comes ahead of `thin`** when both apply: it's the one that changes scores. The panel's
  copy is Andy's.

**Built (#276):**

- **`core/autoTag/calibration`:** `MODEL_SHIFT` (0.01), `MODEL_CHECK_MIN` (3), `ModelShift`
  (concepts compared, moved, and the median distance moved, raw), and `modelShift(pairs)`.
  `RecalibrationAdvice` gains `{reason: 'model', compared, moved, median, at}`, and
  `recalibrationAdvice` takes the shift.
- **`core/autoTag/records`:** `SchemeRecord.modelShift`, optional, `null` on a new record;
  `HeldModelShift` and `heldModelShift`, which keep when it was seen, for the panel to say.
- **`core/autoTag/recordWrites`:** `modelShiftWrite`; `calibrationWrite` sets `modelShift` to
  `null`.
- **`core/autoTag/run`:** `RunInput.modelShift`, as read, and `RunOutcome.modelShift`: the change
  the run saw, which it writes, else the one held; `null` after a calibration.
- **`summarizeRun`** advises from the outcome's. **The run holder and the fixture scripts** read it
  with the floors and the held settings.

**`moved` was added to the shape proposed,** `{at, compared, median}`: the rule counts it, and the
panel can say how many of how many.

**Checked:** the gate, 97 files and 1,320 tests; `pass.ts --check`, 0 searches, 73 of 73, no
advice.

**Limits:**

- **A run that searches only edited or new concepts checks nothing.**
- **Concepts shared by several schemes (D39):** once one scheme's run overwrites a shared concept's
  self-match, another scheme sharing it no longer sees the change on that concept. Its own concepts
  still show it, but it holds no advice until one of its runs sees it.

### D60. Field warnings: an embedded tag field, a branch with no terms (2026-12-18)

**Piece 3's last part (D41, D44):** two configurations leave a field with poor results or none,
and nothing said so before a run.

**Measured on both datasets, a read-only script, 0 searches:**

| Dataset | Projection | What it outputs for each content type |
|---|---|---|
| `autotag` | concepts and articles | article: `title`, `shortDescription`, `body`, so not `themes` |
| `dev` | concepts only | `article` and `post`: `{}`, so embedded whole (D19) |

`dev`'s one branch field, the Subjects branch, resolves (D44), so a branch with no terms exists
only in fixtures.

**Decided (Andy, as recommended):**

- **`tags-embedded`: a tag field the projection outputs, by name.** The coverage check already
  applies the projection to one document of each type; it now keeps the output's field names
  too, at no extra cost. A field renamed or folded into another isn't caught. The alternative, an
  exact check by behavior (the projection applied with the tag field replaced), costs an ordinary
  query per field.
- **A type embedded whole isn't warned about here.** With no projection, or a type it leaves out,
  the tag fields are embedded too, as references, and the coverage warnings already say to add
  the type to the projection.
- **`branch-missing` and `branch-empty`, apart:** no concept in the scheme carries the branch, or
  its concept has nothing beneath it. The fixes differ.
- **On each field the panel already reads,** `status.fields[].warnings`, beside its coverage,
  only for fields AutoTag can write: D46's tooltips sit beside what they're about.
- **Engine only.** The copy and tooltips come with the panel from Andy's Figma frames.

**Decided (Andy), alongside:** two new documents beside this one. `notices-and-alerts.md` lists
every message AutoTag can show, with its code, severity (notice, caution, warning, error), type,
title, text and purpose. Figma stays the source of truth for the panel's copy, except that the
wording of notices and alerts is drafted and tuned in that document while it settles.
`best-practices-notes.md`
gathers what leads to poor results or none, as checks a developer can hand an agent, raw material
for the user docs.

**Built (#277):**

- **`core/autoTag/coverage`:** `projectedFieldsFromResult`, the field names each type's sample
  came back with, for the types the projection names.
- **`core/autoTag/readiness`:** `FieldWarning` and `fieldWarnings(field, input)`.
  `ReadinessInput` gains `projectedFields`, and reads the concepts as a run does, with
  `conceptId` and `broader`, to find a branch's members (`branchMembers`).
- **`core/autoTag/status`:** `FieldStatus.warnings`, empty for a field AutoTag can't write.
- **The port's `useTypeCoverage`** answers `projectedFields` beside the coverage, from the same
  query; the Studio adapter, the fake and `useAutoTagStatus` carry it.

**Checked:** the gate, 97 files and 1,330 tests.

**Found, the next piece:** for a type the projection leaves out, a run fingerprints the
projection's output, `{}`, so every document of the type has the same fingerprint, forever. An
edit to one is never noticed, and its old scores stand. On `dev`, that's every article and post.

### D61. Documents the projection leaves out, read whole (2026-12-18)

**The bug D60 found (D3, D19):** a run fingerprints each document by what the index embeds of
it, the projection's output. For a document the projection leaves out, that output is `{}`, the
same for every such document, so an edit to one was never noticed, and its old scores stood.
D19 measured that Sanity embeds such a document whole.

**Proposed with D60:** pass the panel's coverage into the run's read, and read the types it
marks `unprojected` whole in the same query. **Changed while building, and why:** GROQ can't tell
an empty object in a query, which would have let each document decide for itself. Measured on
both datasets with a read-only script, 0 searches: `{} == {}`, `{"title": null} == {}` and
`{"x": 1} == {"x": 1}` are all `false`, as is `@{projection} == {}` for a document the
projection leaves out. So the Studio adapter decides per document, after the read:

- **The documents whose projection output came back empty are read again, whole,** by id and
  under the same perspective (`leftOutByProjection`, `WHOLE_DOCUMENTS_QUERY`). It costs a second
  ordinary query only when there are such documents, and nothing when the projection names
  every type.
- **They're fingerprinted as with no projection:** the whole document, less its system fields and
  the tag fields being written.
- **No port or seam changes,** and it doesn't depend on the panel's coverage, which can be
  `unknown`.

**Built (#278):** `core/autoTag/runQueries`: `leftOutByProjection`, `WHOLE_DOCUMENTS_QUERY`, and
`runDocumentsFrom`'s `whole`, the documents read whole, by id. The Studio adapter's
`useReadRunDocuments` reads them.

**Checked:**

- **The gate:** 97 files and 1,336 tests. **`pass.ts --check`:** 0 searches, 73 of 73.
  `autotag`'s projection names its articles, so nothing changed there.
- **On `dev`, read-only, 0 searches:** its 5 articles are all left out by its projection. Before,
  they shared 1 fingerprint; now each has its own, 5.

**One-time cost:** a Studio that already ran with a type the projection leaves out sees its
documents as edited once, and the next refresh scores them again.

**Not changed:** the fixture scripts (`pass.ts`, `stage-check.ts`) read `autotag`, whose
projection names every type they read, so they don't read anything again whole.

### D62. A semantic search scores at most 200 documents (2026-12-18)

**The question (`capacity.md`, D55):** Sanity doesn't document how many documents one semantic
search scores, and nothing had been measured past `autotag`'s 73 articles. A cap would lose
matches on a large collection without an error.

**Measured on `autotag`, with Andy's go-ahead (4 searches of the ~12 approved, #279).** 1,500
probe documents of a type of their own, `scaleProbe`, their text drawn from the corpus's
articles with a fixed seed, were added, measured and deleted (`fixtures/auto-tag-corpus/
scale-probe.ts`, `evidence/search-cap.json`). Each search used Radiocarbon Dating's text, built
by the plugin's own `forwardSearch`:

| Search | Documents in scope | Rows | Scored | Time |
|---|---|---|---|---|
| Scoped by type | 1,500 | 1,501 | **199**, and the concept's own | 0.5 s |
| Scoped by id, every probe, as AutoTag sends a full pass | 1,500 | 1,501 | **199** | 0.9 s |
| Narrowed: 25 the first left at 0, the 25 lowest-ranked | 50 | 51 | **50** | 0.7 s |
| Scoped by id, 400 probes at random | 400 | 401 | **199** | 0.3 s |

**One semantic search scores at most 200 documents:** the 200 nearest to its query, the concept's
own document among them, whatever the scope. Every other document in scope comes back with
`_score: 0`, and no error. The 25 probes the full search left at 0 all scored when narrowed, so
they were embedded: a cap, not lag. The function reference gives `text::semanticSimilarity` no
options, and documents a `score()` doesn't match always score 0. The plan stopped at the first
level that showed a cap, so 5,000 and 10,000 weren't seeded.

**Also measured:**

- **The 200 is approximate at its edge.** Scoped by type and by id, one probe near the boundary
  (6.735) scored in one search and not the other.
- **Narrowed and full scores agree within 0.0097** for the lowest-ranked probes, more than D20's
  0.0032, though under 0.002 anchored. The self-match ranged over 0.0024 across the four searches
  (9.7575 to 9.7600), so D59's 0.01 holds.
- **An id scope of 1,500 ids is accepted.** 10,000 is untested.
- **D19 again:** the probes' type is one the projection leaves out, and they were scored.
- **The embeddings status stayed `ready`** while the probes were written and embedded, so it
  doesn't say whether new documents are embedded yet.

**What it means for AutoTag, measured offline** (a synthetic full pass, 36 concepts with random
scores through `assembleRun`, D46's defaults at Strict, 0 searches):

| Documents | Real scores, of all pairs | Floor | Strict thresholds | Tags per document |
|---|---|---|---|---|
| 150, capped or not | 100% | 4.8 | 0.724 and 0.616 | 3.84 |
| 1,000, capped | 20% | **0** | 0.863 and 0.733 | 3.92 |
| 5,000, capped | 4% | **0** | 0.862 and 0.733 | 1.65 |

The engine takes the zeros as scores: the calibration's floor, the pass's lowest raw score,
falls to 0; the thresholds move; and most documents' tags, their minimum tag included, are
chosen among concepts that scored 0. It looks like a result and is noise. **AutoTag as built is
right only while each forward search covers 199 documents or fewer:** a collection of up to 199
documents for a full pass, and an update's searches narrowed to as many.

**Not decided: how the engine works within the cap.** A piece of its own, with Andy. What it has
to weigh:

- **Every search's scope in groups of 199 or fewer.** Exact, since narrowing changes no score
  (D20, and 0.0097 here), but a full pass then costs `ceil(documents / 199)` searches per concept:
  36 concepts over 1,000 documents is 216 searches, over 10,000 is 1,836, past Growth's 1,000 a
  month.
- **Each concept's nearest 200 as what's kept.** A forward search over everything still names
  each concept's best documents; a document in no concept's nearest 200 would then be scored from
  its own text (the shortlist path), whose chunk searches score up to 200 concepts each.
- **Zeros never taken as scores,** whatever else: in records, calibration and selection.
- **A stopgap:** refusing a run whose forward searches would cover more than 199 documents, with
  a notice, until the engine is changed.

`capacity.md` and `best-practices-notes.md` now say so.

### D63. A score of 0 is no score (2026-12-18)

**The first piece of working within the cap (D62).** Past a search's nearest 200, documents come
back at 0, and the engine took the zeros as scores.

**Answered first (Andy's questions):**

- **The 200 are the highest-scoring, as far as the evidence goes.** The 199 probes the capped
  search scored ran 6.74 to 8.52 (median 7.05), where the same concept scores the corpus's own
  articles, the probes' source, 5.29 to 8.11 (median 6.08, D20). Even the lowest scored probe sits
  above the corpus's median. The two scopes disagreed on exactly one document, at the edge (6.735),
  as an approximate nearest-neighbor search does. And the probes the full search left at 0 all
  scored when narrowed, so the filter applies before the cap. Their narrowed scores weren't
  recorded, so whether all fall below 6.735 is inference; grouped searches' live check measures
  it. The fix
  doesn't depend on it: a scope of 199 and the concept's own is 200, so all are scored either way.
- **Why search past a concept's 199 nearest:** a forward search ranks documents for one concept,
  and a tag ranks concepts for one document. A concept's 201st document isn't anyone's 201st-best
  tag; it may be a document whose best tag that concept is. In the corpus, Dendrochronology tags
  20 of 73 articles (27%); with the same mix at 5,000 articles that's about 1,370, and 30 of the
  36 concepts would each rightly tag more than 199 (at 1,000 articles, 3 would). So the cap limits
  how many documents any one concept can tag, not how good a match is.
- **Calibration alone wouldn't need it:** its floor, floors and levels could be estimated from a
  sample of 199 documents, one search per concept. But a first run and a model change score every
  pair anyway, to tag and because every stored score is stale, and calibration comes free from
  them. Tagging is the reason.
- **A real score of 0 has never been seen.** Every score measured lies between 4.8 (the lowest of
  the first pass's 2,628 pairs) and 9.8 (self-matches), and `score()` gives 0 to whatever it
  doesn't match. So 0 or below, or none, means "not scored" (Andy).

**Decided (Andy, 2026-12-18), for the pieces after this:** searches go in groups of 199, and the
search cap's default becomes 1,000. The best-practices notes tell users early that large
collections and large taxonomies, and above all both, need more searches. They cost little for
now. And Andy's argument for the feature: grouped forward searches are the cheapest way to
consider every document for every concept (936 searches at 36 concepts over 5,000 articles,
against 5,000 or more scoring each document from its own text); and once documents are tagged,
their similarity can be worked out from their tags by free algorithms, rather than by a semantic
search at every build or visit.

**Built (#280):**

- **`isScored`** (`core/autoTag/search`): a positive, finite number. `forwardScoresFrom` and
  `chunkScoresFrom` leave out every row that isn't, a self-match of 0 included.
- **`currentScores`** (`core/autoTag/records`) leaves out a stored score of 0, which a run past a
  search's nearest 200 could have stored before.
- **`calibrate`** leaves out a pair with no score, rather than refusing the matrix: one document
  not yet embedded would otherwise fail a whole first pass. `documents` counts those with a score,
  and so does `thin`. A matrix with no score at all is still refused.
- **`assembleRun`** takes no 0 as a score, fresh or stored, for a self-match, a pair, the model
  check (D59) or a record write. `RunOutcome.unscored` lists the documents it has no score for at
  all: they get no tags, no record keeps them, so the next run that searches scores them again.

**Checked:** the gate, 97 files and 1,345 tests; `pass.ts --check`, 0 searches, 73 of 73.

**Measured offline,** the same synthetic full pass as D62 (36 concepts, capped searches, Strict):

| Documents, capped | Before | Now |
|---|---|---|
| 1,000 | floor 0, tags chosen among zeros | floor 7.5, 1.63 tags per document, all from real scores |
| 5,000 | floor 0, 1.65 tags per document, mostly zeros | floor 8.1, 0.80 per document; 1,179 listed as unscored |

**Piece 1 alone doesn't make a capped run right.** It stops it pretending: no tag comes from a
zero, and what wasn't scored is said. Calibrating only on each concept's nearest 199 still pushes
the floor up. Grouped searches, next, remove the cap's effect.

**A message, drafted:** "Documents not scored", in `notices-and-alerts.md`.

### D64. Forward searches in groups of 199 (2026-12-18)

**The second piece of working within the cap (D62, D63), as Andy decided:** every forward search's
scope goes in groups of at most 199 documents, so each group and the concept's own document make
the 200 one search scores. Narrowing changes no score (D20; 0.0097 at most in D62), so a concept
searched group by group scores every document in scope. The search cap's default becomes 1,000.

**Built (#281):**

- **`core/autoTag/search`:** `SCORED_PER_SEARCH` (200, measured), `FORWARD_GROUP_SIZE` (199),
  `forwardGroups` (a scope in groups, in order; an empty scope keeps one empty group, a search of
  the concept alone), `forwardGroupCount`, and `mergeForward`: a concept's groups joined into one
  answer, every group's scores and the first self-match.
- **`firstSearches` and `shortlistSearches`** send each concept's search group by group: a full
  pass's and a stale concept's over every document, and the shortlist path's over the documents
  that shortlisted it.
- **`driveRun`** merges a concept's groups as they come, still one search at a time (D24).
- **`planRun` counts groups.** A full pass costs one search per candidate for every 199 documents.
  The shortlist path's bound is a search per concept shortlisted and one more for every 199
  documents past that, never more than a search per concept for every 199 changed documents.
  D41's rule compares an update with a full pass's grouped cost, so an edited article among 450
  is shortlisted (4 searches) rather than made a full pass (9), where one search per candidate
  would have made it one.
- **`DEFAULT_SEARCH_CAP`** is 1,000: the Growth plan's monthly searches. At 100, a first pass over
  about 600 documents at 36 concepts was refused. The panel shows a run's cost first (D46).

**Checked:** the gate, 97 files and 1,354 tests; `pass.ts --check`, 0 searches, 73 of 73.
`autotag`'s 73 articles take one group, so nothing changed there.

**Measured offline,** a synthetic full pass of 36 concepts through `driveRun` and `assembleRun`,
against a search that applies Sanity's cap as D62 measured it (the nearest 200 in scope, the rest
at 0), compared with a run given every score:

| Documents | Estimate | Spent | Largest scope | Unscored | Floor | Tags against every score |
|---|---|---|---|---|---|---|
| 150 | 36 | 36 | 150 | 0 | 4.8 | identical |
| 1,000 | 216 | 216 | 199 | 0 | 4.8 | identical |
| 5,000 | 936 | 936 | 199 | 0 | 4.8 | identical |

**Unchanged:**

- **Chunk searches.** They score concepts, so they meet the cap only in a scheme of more than 199
  candidate concepts, where a chunk's nearest 200 are what a shortlist wants. There, a branch
  whose members all fall outside a chunk's nearest 200 gets no branch shortlist (D58).
- **Searches go one at a time** (D24). A grouped search takes about 0.27 s (below), so 936 take
  about four minutes. Sending a few at once is left for later.

**Checked live on `autotag` (2026-12-18, Andy's go-ahead, 9 searches):** the same 1,500 probes
seeded again, Radiocarbon Dating's text searched the way AutoTag now does, with the core's own
`forwardGroups` and `mergeForward`, then once over every probe (`scale-probe.ts --grouped`,
`evidence/search-cap.json` under `grouped`). The probes were deleted afterward; `pass.ts --check`
read 73 of 73 before and after.

| | Result |
|---|---|
| Grouped, 8 searches (seven of 199, one of 107) | **Every probe scored: 1,500 of 1,500** |
| The self-match across the 8 groups | 9.7588 to 9.7614 |
| Time per grouped search | 211 to 301 ms, median 268 |
| One search over all 1,500, capped | 199 scored, **196 of them among the top 199 by grouped score** |

- **A capped search's 200 are nearly its top 200, not exactly** (D63's question, answered). Of the
  capped search's 199, 196 are the top 199 by grouped score. The other 3 sit at the edge: the
  lowest grouped score among the capped set is 6.7319, the highest among the rest 6.7492. A
  search over a large scope ranks by approximate nearest neighbor. For a search box that's the
  best 200, near enough; for tagging, grouping is what reaches the rest.
- **A document's score moves with the size of the scope, more than D20 found.** The same probe
  scored up to 0.081 apart in the capped search and in its group, about 0.016 anchored, where D62's
  narrowing found 0.0097 and D20's 0.0032, both within scopes under 200. Every search AutoTag sends
  now covers 200 or fewer, as every stored score has (the first pass searched 73 articles), so the
  scores it compares come from the same kind of search.

**Decided (Andy, 2026-12-18): say how long a large run takes, and what users can do meanwhile.**
A large refresh can take several minutes. Users can leave the pane and work anywhere in Studio
(D25), but must keep Studio open in that tab until it finishes: closing or reloading it stops the
run, saves nothing, and the searches already sent still count (D24). Drafted in
`notices-and-alerts.md`: "A long refresh ahead", "Refresh in progress", and the browser's own
dialog on leaving.

**Found, worth a piece:** a run writes its records only once every search has finished (D24,
D57), so a long run stopped near its end loses everything it paid for. Writing each concept's
records as its groups finish would let a stopped run keep what it spent, and the next run pick up
the rest.

**Still to come: the narrowed forward path back (piece 3).** Scoring many changed documents
concept by concept, narrowed to them and grouped, costs far less than shortlisting each one.

### D65. The narrowed forward path, back (2026-12-18)

**The third piece of working within the cap (D62 to D64), as proposed with them.** D41 dropped
scoring changed documents with a forward search per candidate narrowed to them: one search
scored every document, so it always cost a full pass. With searches in groups of 199, a full pass
costs a search per candidate for every 199 documents, and the narrowed path a search per
candidate for every 199 *changed* documents.

**Built (#282):**

- **`planRun` picks the cheapest of three paths** for changed documents: the shortlist (each
  document's chunks, then the concepts they shortlist), the narrowed path (`documentPath:
  'forward'`: every other candidate over just the changed documents, in groups of 199), or a full
  pass (D41: an update that costs as much as one becomes one).
- **A tie goes to the narrowed path.** It scores every candidate for each changed document, where
  the shortlist samples them (68 of 73 reproduced in the research).
- **A changed document with no text to chunk** no longer forces a full pass: the narrowed path
  scores it.
- **`firstSearches`** sends the narrowed path's searches after the changed concepts', so the
  driver is unchanged. `assembleRun` is too: a changed document's pool holds every candidate's
  fresh score, and keeps its best 12 as on any path.

**Checked:** the gate, 97 files and 1,360 tests; `pass.ts --check`, 0 searches, 73 of 73. Three of
D64's tests now take the cheaper path. An edited article among 450 is narrowed, 3 searches,
rather than shortlisted, 4; D41 still weighs it against the grouped full pass, 9. The tests of a
concept shortlisted by more than 199 documents now use 220 candidates, so that shortlisting
(421) stays cheaper than narrowing (440) and they still pin the shortlist's grouped estimate.

**Projected by the planner** (5,000 documents, 36 concepts, two chunks each, 0 searches):

| Edited documents | Path | Searches | Shortlisted | Before D65 |
|---|---|---|---|---|
| 1 | shortlist | 17 | 17 | 17 |
| 2 | shortlist | 34 | 34 | 34 |
| 5 | narrowed | 36 | 46 | 46 |
| 100 | narrowed | 36 | 236 | 236 |
| 500 | narrowed | 108 | 1,073 | 936, a full pass |
| 1,000 | narrowed | 216 | 2,111 | 936, a full pass |
| 4,000 | narrowed | 756 | 8,337 | 936, a full pass |

From about three changed documents at 36 concepts, narrowing wins; a full pass now comes only
when nearly every document changed. The shortlist's figure is the plan's bound, not its exact
cost: documents that shortlist the same concepts share searches.

### D66. Saving partial runs, piece 1: round by round (2026-12-18)

**The problem (D64):** a run writes its records only once every search has finished (D24, D57).
A long run, minutes at scale, stopped near its end by a cancel, a failure or a closed tab, lost
every search it paid for.

**Decided (Andy, 2026-12-18):** search round by round: group 1 for every concept, then group 2,
and so on. A finished round's 199 documents have been scored by every concept the run searches
for them, so their best 12 are exact and their scores can be saved for good. A stopped run's
next refresh needs no resume logic: the documents of unfinished rounds have no current scores,
so `planRun` finds them stale, and D65's narrowed path scores just them. Confirmed before
building: **two pieces** (this one, the order and what a save writes, proven offline; then
saving during the run, `lastRun` and the messages), and **saves that append** rather than set
records whole. Nothing reads `scores` in order: records are read whole, and every reader finds,
filters or loops over the entries.

**Refinements found while reading, approved with them:**

1. **The stale concepts' scope puts the stale documents first.** Changed concepts search every
   document, the narrowed path's concepts only the stale ones; with the stale documents first,
   round k covers the same stale documents for every concept. Every group is still 199 or fewer.
2. **Choice 6 reaches further than a changed text.** A concept added to the scheme, or a shared
   one it hasn't scored, has the same problem: marked current part-way, it would leave the
   documents of unfinished rounds without its score for good, since other records keep them. It
   waits too, except on a first pass, where no record current for the scheme keeps anything and
   those documents stay stale either way.
3. **A first pass writes its calibration at every save,** since a closed tab gets no last word.
4. **A stopped recalibration holds the old calibration** and keeps advising one.
5. **A cancel or a failure saves its finished rounds too:** the tab is still open. Only a closed
   tab loses up to the last ~200 searches. This replaces D24's "a canceled or failed run writes
   nothing" once the second piece wires it.

**Built (#283):**

- **`searchRounds`** (`core/autoTag/run`): the first searches as rounds, each with the documents
  it finishes. `firstSearches` is its rounds, flattened. What's searched is unchanged; only the
  order. On the shortlist path a round doesn't finish the stale documents: their shortlists come
  after the rounds.
- **`driveRun`** reports each finished round (`onRound`, awaited before the next search), and a
  stopped run, aborted or failed, hands back the rounds it finished and every answer so far.
- **`roundsWrite`**: the record writes for the rounds finished since the last save. It assembles
  over the finished documents alone, through the same code as `assembleRun` (now split into a
  shared `assemble` and the writes), so its kept flags are the ones the completed run writes.
  - **`scoresAppend`** (`core/autoTag/recordWrites`): each savable concept's entries for the new
    documents, inserted after `scores[-1]`, each document's old entry unset by `_key` first
    (`scoreKey`). What the run measured of the concept is set beside them; the marks are never
    touched. The insert goes in a patch of its own: Sanity's docs give no order for the
    operations within one patch (read 2026-12-18), only that they apply atomically.
  - **Which concepts are savable** (`savablePartway`): one whose record is current for the scheme;
    never one whose text changed; any other only when no record current for the scheme keeps a
    document in scope, which in practice is a first pass.
  - **A first pass** writes a calibration from every finished round, without floors (D50 measures
    them when a full pass completes). **A recalibration** ranks by the held calibration and
    writes the model change it sees (#276), as a run that doesn't calibrate does: a partial one
    would clear the model-change advice while the documents of unfinished rounds keep scores from
    the old model, and the next refresh would find nothing to do. **The shortlist path** writes
    nothing.
- **The write at completion is unchanged:** each record set whole, back in document order.
- **`test/recordStore`:** an in-memory Content Lake that applies the record mutations, refusing
  shapes it doesn't know and an array holding a `_key` twice, so a test can plan the next run
  from what a stopped one left.

**Checked:** the gate, 97 files and 1,391 tests; `pass.ts --check`, 0 searches, 73 of 73. Against
a search that applies Sanity's cap, through the in-memory store: a first pass of 450 documents
stopped in its last round and refreshed tags exactly as one that never stopped; saved as it goes,
a run that completes leaves the same records as one saved only at its end; and a changed concept
stopped partway is left as it was, and searched again by the refresh, with the same tags.

**Measured offline,** 36 concepts against the cap, saved every ~200 searches and at the stop, then
refreshed:

| Documents | Full pass | Stopped at | Rounds finished | Refresh | Searches lost | Tags against one unstopped |
|---|---|---|---|---|---|---|
| 1,000 | 216 | 129 | 3 of 6 | 108, narrowed | 21 | identical |
| 5,000 | 936 | 561 | 15 of 26 | 396, narrowed | 21 | identical |

The searches lost are those of the round the run was in. Each partial calibration held its floor
at 5.0, the full pass's. **Bytes, at 10,000 documents** (1,836 searches, 8 saves): appending wrote
12.9 MB, the largest save 1.62 MB, where setting each record whole at every save would have
written 57.6 MB. The write at completion is 13.4 MB either way.

**Worth knowing:**

- **Each save's kept flags are ranked under the calibration so far.** On a first pass, an early
  round's could differ from the calibration finally held. The floor rounds down to 0.1 and held
  at 5.0 in every save above, and at 4.8 from 150 to 5,000 documents in D64.
- **A stopped first pass has no floors** until a full pass completes; the calibration's minimums
  stand in (D52: at the floors' shares, from the rounds it finished).
- **A stopped run searches its changed concepts again in full,** one search per 199 documents.
  Searching them concept by concept, first, could save each as it completes, but only where every
  document is already current, never on a first pass. Not built.

**Next, piece 2:** the run holder saves every ~200 searches at a round's end, and at a cancel or a
failure; `lastRun` updated at each save with the searches spent so far; and the messages, drafted
in `notices-and-alerts.md`.

### D67. Saving partial runs, piece 2: as the run goes (2026-12-18)

**The second piece (D66).** The engine could search round by round and work out what a save
writes; the run holder still wrote only once every search had finished.

**Decided (Andy, 2026-12-18),** besides what the kickoff settled (a save at the first round's end
after every ~200 searches; `lastRun` at each save; a cancel or a failure saves what it finished),
three points found while reading how saves become requests, and the messages' wording:

1. **A save's writes go in requests by document, not by record.** A save can need more than one
   request, and batched by record, one landing while the next fails could leave a document with
   some concepts' new scores and not others': it would count as scored, and miss the rest for
   good. By document, each request holds every concept's entries for its documents, so a save
   that lands partway leaves each document whole or untouched, and an untouched one stays stale.
2. **A failed save doesn't stop the run.** The next one, at the next ~200 searches, the stop or
   completion, sends everything since the last save that landed, and first unsets every document
   it appends, since part of the failed save may have landed. Stopping saves for the rest of the
   run was the simpler alternative, but one network blip would have cost everything after it.
3. **At completion, a run that saved as it went saves its last rounds first,** then writes as
   before. After mid-run saves, a whole write landing partway would have the problem of point 1:
   records written whole would mark documents scored that the others lack. If that last save
   fails, the whole write isn't sent. A run that never saved midway completes as before.

**Built (#284):**

- **`roundsWrite`** returns a `RoundsSave`: the concept records' writes in requests by document,
  each under `RECORD_BATCH_BYTES`; the scheme record's writes apart, sent last; and how many
  searches' scores the save keeps. `retry` unsets every document appended.
  `SAVE_EVERY_SEARCHES` is 200.
- **`SchemeRunProvider`** saves at the end of the first round after every 200 searches, waited for
  before the next search: the documents' requests, then the scheme record's with the run as the
  most recent and what it has spent so far. A failed save leaves the rounds it covered for the
  next. A cancel, a failure or a closed Studio saves what it finished since the last save. At
  completion, a run that saved as it went saves its last rounds first, and sends its whole write
  only once that landed.
- **The run's states carry `saved`:** the searches whose scores were kept. A canceled or failed
  run's, or a finished one's whose last writes failed, counts its saves; a finished run whose
  records are in has saved every search. A changed concept's searches count only at completion.
- **The toasts** say what was kept: "{n} searches spent. The scores from {saved} of them were
  saved; the next refresh picks up the rest.", or "Nothing was saved." when none were; a
  finished run whose last writes failed after saving midway is "AutoTag run finished, but not
  all its scores were saved". `notices-and-alerts.md` drafts them, and the long-run messages now
  say closing the tab keeps what finished up to the last minute or so.

**Checked:** the gate, 97 files and 1,398 tests; `pass.ts --check`, 0 searches, 73 of 73. Through
the run holder, against the in-memory store, at 100 concepts over 650 documents: a run saves after
rounds 2 and 4, then writes whole; a run canceled 50 searches into its fourth round keeps 300 of
350 searches' scores, says so, and the next prepare plans 100 searches over the 53 documents left;
a save whose scheme request fails is sent again by the next, which unsets what landed (the test
fails with the unset turned off); and a run whose last save fails sends no whole write, keeps 400
of 500, and says so. **Offline,** D66's check through the new save shape gave the same results at
1,000, 5,000 and 10,000 documents. At 10,000 without branch fields, every save fit one request,
1.62 MB at most. **Projected:** D58's six branch fields kept 34 scores per document, against 12,
which would take a ~200-search save past 3.5 MB, into requests by document.

**Worth knowing:**

- **A save pauses searching** while it's written. Not measured: at 10,000 documents a save is
  one request of up to 1.62 MB, then the scheme record's, eight of them over a run of about
  eight minutes. Searching on while saving was the alternative, at the cost of ordering saves
  against each other.
- **D24's "a canceled or failed run writes nothing" no longer holds,** nor D25's "neither writes
  anything" of leaving the page or the workspace: a run keeps what it saved, up to the last ~200
  searches.

### D68. The panel, piece A1: Getting Started and the first run (2026-12-18)

**The panel, from Andy's Figma** (file `oj9UKChycjNovpdObXgB0J`): "Auto Tag — New Use, Happy Path
1" to "5" (`545:2348`, `550:2927`, `555:10797`, `574:15583`, `578:16337`), the "Getting Started"
component (`611:16807`) and "Staging Preview" (`571:15474`). The panel had only the old "1. Select
Documents" rows, and no way to start a run. Figma has Getting Started, then 1. Match, 2. Tune and
3. Tag.

**Decided (Andy, 2026-12-18): six pieces, each reviewed before the next.** A1, Getting Started,
the first run and its progress; A2, 1. Match (the tiles, the refresh card and modal,
Recalibrate); B, 2. Tune; C1, 3. Tag's rows and bars, replacing today's field rows; C2, the Staging
Preview; C3, the staging controls, D55's undo and publish among them. Until C1, the field rows
stay below.

**A1's choices, as recommended:**

1. **Getting Started is dismissed in the browser,** per user, project and dataset, for every
   scheme: it guides AutoTag, not one scheme, and remembering it writes nothing to the dataset.
   Before the first run it holds Find matches and has no Dismiss, as Happy Path 1 draws it.
2. **The checklist is read from the status.** The required lines from readiness: Find matches
   stays off while either is to do. The recommended: a projection set; definitions and examples
   ticked only when every concept that can tag has one, the tooltip counting the rest.
3. **The progress is worded from `notices-and-alerts.md`,** which governs notices: Figma's
   "Closing the Studio stops it." predates D64 and D67.
4. **The cost says "will use N", or "up to N" on the shortlist path,** where the estimate is a
   ceiling; past about a minute it adds the time and the keep-the-tab-open note. "Included plan
   queries" links to sanity.io/pricing.

**Built (#285):**

- **`core/autoTag/gettingStarted`:** `setupChecklist` (done, to do, or unknown when the settings
  can't be read, D2), `problemMessage` for what stops a run, `costText`, `longRunText`,
  `progressText`, and `minutesFor` at `SECONDS_PER_SEARCH`, 0.3 (D64 measured 0.21 to 0.30).
- **A port member, `useGettingStarted`:** the Studio adapter keeps the dismissal in
  `localStorage`, keyed by project, dataset and user id; where storage is refused, it lasts until
  the page reloads. The fake keeps it in memory.
- **`GettingStarted`, `FirstRun` and `RunControls` (`CostNote`, `RunProgress`):** the card, the
  first run's controls, and the cost and progress A2 will reuse. Before the first run Getting
  Started is the whole panel; after it, it sits above the rows until dismissed.
- **The card's colors, measured** (`buildTheme()`): the primary tone's background and border are
  Figma's `#f5f8ff` and `#d2dfff` exactly. A `tone="primary"` card would also turn muted text
  `#5b5bbf` and the progress track `#dce7ff`, where Figma keeps the default tone's `#515870` and
  `#eeeef1`. So the card keeps the default tone and takes the primary tone's background and
  border from the theme (`usePrimaryOutline`), in whichever color scheme. The spacing and type map
  onto the theme's scales exactly: headings 13 and 16, text 13 and 15, icons 21 and 17, space 4,
  8, 12, 20 and 32.
- **A stopped run is planned again, and the status read again when it saved** (#284): a canceled
  first run that saved rounds leaves a calibration, and the panel moves past its first run.
- **Figma's "Read more about AutoTag configuration" isn't built:** it waits for the docs page it
  would open (D38).

**Checked:** the gate, 99 files and 1,415 tests; the Studio builds. DOM tests, through the fake
port and the in-memory store: before the first run, the setup, the cost and Find matches, and no
rows or Dismiss; embeddings off leave their line to do, say so, and keep Find matches off; a run
over the cap is refused, and says so; a run's progress, then, calibrated, the rows and Dismiss,
which hides the card; a dismissal that holds; a canceled first run planned again. **Not checked:**
how it looks, Andy's to eyeball.

**Messages:** `notices-and-alerts.md` gains a Getting Started section (the checklist's tooltips,
the first run's cost), "Another scheme is finding matches" and "Couldn't work out this run", and
marks what's now in the panel. The search cap's message says "run", not "refresh".

### D69. The panel, piece A2: 1. Match (2026-12-18)

**The second piece of the panel (D68):** 1. Match, from "Auto Tag — New Use, Happy Path 3" to "5"
(its card `578:16344` advised, `574:15597` not). After a first run the panel had no way to
refresh.

**Decided (Andy, 2026-12-18), as recommended, where the frames don't say:**

1. **With nothing changed, Refresh matches is off.** Without Recalibrate there's nothing to
   search: every stored score is current, and the panel rebuilds for free. Its tooltip: "Matches
   are up to date: nothing has changed since the last run." With Recalibrate checked, it opens a
   confirmation with the full pass's cost.
2. **The confirmation is Studio's own dialog,** with no Figma frame: "Recalibrate and refresh
   matches?", what recalibrating does, the cost card, Cancel and Refresh matches.
3. **A refresh is advised** when the plan has something new or edited, or anything else to
   search, such as documents a stopped run left (#284). Its cost shows in the pale blue card, the
   full pass's with Recalibrate checked, and Refresh matches runs it: the card is the
   confirmation.
4. **Each tile's icon:** refresh for something new or edited, ahead of a warning for something
   costing results, ahead of a check; its tooltip says why. Calibration: when, from how many
   documents, and what recalibrating costs (D46), or the `thin` or `model` advice (D59). Concepts:
   those that can tag, with what lacks text, wasn't matched or is embedded whole. Documents: those
   in scope, with those a run couldn't score (D63).

**Built (#286):**

- **`core/autoTag/match`:** `matchTiles`, `documentsInScope`, `fullPassCost`, `refreshAdvised`,
  and the confirmation's and "up to date" copy. `lacking` moved to an export of
  `gettingStarted`, so both count missing text alike.
- **The status carries `modelShift`,** held on the scheme record (#276), so the model advice
  shows without a run in the session.
- **`MatchSection`:** the card, padding 4, its parts 6 apart; the tiles, bordered, padding 3;
  the cost card (`CostNote`, now `advised` in the primary badge's `#e5edff`); Recalibrate; the
  two Refresh buttons; the run's progress; the dialog. Figma's colors are the theme's, measured:
  the text button's `#2927aa` is a bleed primary button's, the check's `#0D794C` within one step
  of the positive badge's foreground, the warning the caution badge's icon `#D08412`, the refresh
  icon the muted `#515870`.
- **`RunMessages` and `OverCap`,** shared by Getting Started and 1. Match. 1. Match leaves out
  "nothing to tag", which the field rows say.
- **A plan is pending only while it's ready or refused:** a finished run holds the plan it ran,
  which isn't advice any more.

**Checked:** the gate, 101 files and 1,435 tests; the Studio builds. DOM tests, through the fake
port: the tiles with nothing changed, and Refresh off; a new document's refresh icon, its cost
card, and a refresh that runs and leaves the matches up to date; a concept with no definition
warns; Recalibrate confirmed, canceled and confirmed again, searching only once confirmed; the
refresh's progress, Refresh and Recalibrate off while it runs. **Not checked:** how it looks.

**Still to come here:** re-planning when Recalibrate changes replaces a finished run with the new
plan, so 2. Tune's counts would blank while the plan is remade. B should hold the last outcome
while a plan is being made.

### D70. Why a run failed (2026-12-18)

**Found by Andy, testing the panel:** a first run on `dev`'s Subjects scheme spent its 7 searches
and ended "AutoTag run failed … Nothing was saved", with no reason. Read without searching: no
record was written, and every search had answered, since a failed search stops a run at the
first. So the run failed while assembling. The likeliest cause is a first pass with nothing to
calibrate from: `calibrate` throws on a matrix with no scored pair, which is what a run sees
before Sanity has embedded the concepts' own documents or the documents in scope. Of Subjects'
seven concepts, one exists only as a draft, never published, and three have unpublished edits.
Not confirmed: that needs a search, and the panel now shows the reason when it's run again.

**Fixed (#287):**

- **`UnmatchedRunError`** (`core/autoTag/run`): a run that calibrates with no concept matching its
  own text, or no document in scope matched, says which, in words for the panel, rather than
  `calibrate`'s developer's message.
- **The panel keeps the last run's failure in view** (`lastFailure`), in Getting Started and in
  1. Match, until the next run starts: planning again after a stop (D68) replaced the failed
  state, and the reason with it.

**Checked:** the gate, 101 files and 1,438 tests: both reasons through the engine, and a first run
whose concepts aren't embedded, which says so, stays in view and offers Find matches again.

### D71. The panel, piece B: 2. Tune (2026-12-18)

**The third piece of the panel (D68):** 2. Tune, from "Auto Tag — New Use, Happy Path 3" to "5" (its
card `578:16387`). The engine selected on demand under the panel's settings (D47–D51); the panel
had no controls for them.

**Decided (Andy, 2026-12-18), as recommended:**

1. **Tune works from stored scores while a refresh waits.** With any change pending the run
   holder held only a plan, so Tune had nothing to count until searches were spent, and toggling
   Recalibrate blanked a finished run. Now a plan that would search also carries what's stored,
   assembled for free (`storedOutcome`), leaving out what a refresh would score: concepts with
   no current record, and documents no current record keeps, which can't be tagged until
   they're scored (D46). Whether staging can use it is C3's question.
2. **The max is capped at 8** (`MAX_TAG_COUNT`); D46 had left 6 or 8. The min runs from 0 to the
   max.
3. **The info tooltips' copy,** which Figma doesn't have: drafted and approved (`TUNE_HELP`,
   `notices-and-alerts.md`).
4. **"This level would now give different thresholds"** (D51) shows under Precision, with "Apply
   {level} again", which takes the level's fresh thresholds until the level changes. The held
   ones are replaced only when staged.
5. **The chart,** which Figma has only as a pasted sketch: columns 0 to the max, then "max+1 or
   more", stacked Unchanged, Gains tags and Loses a tag.
6. **Tune's description:** Figma repeated 1. Match's word for word, so: "Fine-tune how AutoTag
   picks tags from the matches: how close a strong match must be, what happens to tags already
   there, and how many each field gets. Changes here spend no searches."

**Built (#288):**

- **`storedOutcome`** (`core/autoTag/run`), sharing `staleness` with `planRun`. A stale concept
  isn't listed as skipped, since nothing says it isn't embedded. The ready and refused states
  carry it as `stored`.
- **`MAX_TAG_COUNT` and `panelSettings`** (`core/autoTag/settings`): settings within the panel's
  bounds, held ones from before the cap brought within it.
- **`useAutoTagPanel`'s tuning:** the settings, opening on those last staged under or D46's
  defaults; one selection under them (`selectWithSettings`), its overview (`overviewOf`), and
  the drift note (`levelDrift`). It tunes from a finished run's outcome, or the stored one while a
  refresh waits, and keeps the last while a plan is made or a run searches.
- **`TuneSection`:** the radios, the steppers, the matches dropdown (All matches, Best and good
  matches, Best matches), the three count cards, Reset to default.
- **`TagsPerDocumentChart`,** to the dataviz skill: columns 24px wide with a 4px rounded top and a
  square base, a 2px gap between segments, the total on each cap, hairline gridlines in the
  border color, a legend above, a tooltip per column, and the numbers in a visually hidden table.
  Unchanged is the theme's neutral gray; Gains the design system's chart blue `#2A78D6`; Loses the
  theme's orange `#fa6412`, as the panel's other removals. Blue and orange pass every check of
  the skill's validator in light and on Studio's dark surface `#13141b` (worst CVD ΔE 26.8); the
  theme's dark orange `#ff9149` and blue `#7898ff` fall outside the dark lightness band, so the
  light steps serve both.

**Checked:** the gate, 102 files and 1,449 tests; the Studio builds. DOM tests, through the fake
port: D46's defaults, with every document in the chart's table; the max capped at 8 and down to
1, the min within it and off unless All matches; Reset to default; the held settings opened on;
Tune from stored scores while a refresh is advised, leaving out the new document; the drift note,
and Apply Strict again clearing it. **Not checked:** how it looks, and the chart above all.

### D72. Two refinements from Andy's review (2026-12-18)

**Andy, eyeballing A2 and B:**

- **Toggling Recalibrate shifted the layout.** Remaking the plan took the panel through
  `preparing`, and the cost card, shown only for a plan ready or refused, left and came back.
  Now the panel keeps the last plan waiting to search while the next is made (`pending`,
  `replanning`), and the card holds its place, dimmed and marked busy, until the new cost
  replaces it. Getting Started's card holds its place while the first plan is made, saying
  "Working out what finding matches will cost…", where a line of text grew into a card.
  React Suspense, which Andy raised, wasn't needed: the plan is held state, not a suspended
  read.
- **The controls and the chart in one view on a 14-inch MacBook Pro.** 2. Tune's intro, Precision
  and Existing tags now sit 32px apart (space 5), where every block was 52 (space 6); the chart's
  plot is 120px tall, from 160. The Tag overview and Reset to default keep their 52.

**Checked:** the gate, 102 files and 1,450 tests, one new: a refresh's card held, busy, while
Recalibrate remakes the plan, with Refresh disabled until the new cost arrives. The Studio builds.
**Not checked:** whether it all fits the screen, Andy's to eyeball.

### D73. Published concepts only (2026-12-18)

**Andy, after his `dev` test (D70):** match on published concepts only, as the field input offers
only published concepts (`inputTreePerspective`): it simplifies tagging and what's offered. A
caution in the Concepts tile, and a confirmation when Find or Refresh matches would leave some
concepts as they stand: "Only published concepts will be evaluated", Cancel or go on.

**Found first:** the run read the scheme's concepts in the panel's perspective, so in the default
view a draft's text could be searched against a concept's published embedding, and a concept
that existed only as a draft could be a candidate. Sanity's embeddings page doesn't say whether
drafts or release versions are embedded, or which embedding a perspective's query scores; only
that `documents::semanticSimilarity` uses the version a query sees. Reading text and anchor from
the same published document is coherent whatever the answer, and a draft edit no longer makes a
concept look changed until it's published.

**Decided (Andy, 2026-12-18), as recommended:**

1. **The published scheme defines membership:** a concept only the scheme's draft names is left
   out, and counted.
2. **Published concepts in a release's view too,** for now: the field input offers a release's
   versions there, but whether release versions are embedded isn't established. The panel says
   that concepts changed or added in the release are evaluated once it's published. Measuring it,
   about four searches, would let a release's view use its versions.
3. **The documents being tagged are read as before,** in the panel's perspective. The same
   embedding question applies to them: an article with unpublished edits may be scored on its
   published text while its fingerprint follows the draft. Worth the same measurement.
4. **One confirmation, every time a run would leave some concepts:** on Find matches, on an
   advised Refresh matches, and in the recalibration's confirmation, never a second dialog.

**Built (#289):**

- **`core/autoTag/published`:** two one-shot reads under `raw` (the members as published, as the
  scheme's draft names them and as a release's version does; then which are published, drafted or
  in the release), `conceptDrafts` for what they mean, `unevaluatedText`, and
  `CONCEPTS_PERSPECTIVE`, `published`.
- **A port read, `useReadConceptDrafts`;** the status carries `drafts`. The run and the status read
  the scheme's concepts as published, so the counts, the checklist and the candidates are the
  published concepts'.
- **The Concepts tile** warns with what isn't evaluated, ahead of the concept-text notes.
- **`ConfirmRun`,** one dialog for both reasons, replacing 1. Match's recalibration dialog and used
  by Getting Started's Find matches.

**Checked:** the gate, 103 files and 1,464 tests; the Studio builds. DOM tests: the run and the
status read concepts as published, and what isn't evaluated in the default view; the tile's
warning; an advised refresh confirmed, canceled and confirmed again; the note in the
recalibration's confirmation, one dialog; a first run confirmed. `pass.ts --check` (0 searches)
read `autotag` but didn't compare tags: an article has a draft edited at 21:47 UTC, from Andy's
eyeball check of A2, so its plan holds one edited document.

### D74. The projection must name the tagged types and the concepts (2026-12-18)

**Andy's second first run on `dev`'s Subjects** (published concepts only, D73) failed again: "No
document in scope was matched…", though the setup checklist had ticked embeddings and the
projection. The message was gone once he left the panel.

**Found, reading for free:** `dev`'s projection is `{ _type == "skosConcept" => { prefLabel,
definition, scopeNote, example } }`: it names only concepts. And every search measured before ran
from a script in the `published` perspective, where the panel's run in its own, `drafts` in the
default view: his two runs were the first searches the panel ever sent.

**Measured, with Andy's go-ahead (3 searches, `evidence/dev-projection-probe.json`):** the plugin's
own `forwardSearch` over the five published articles and the concept's own document.

| Concept | Perspective | Its own score | The five articles |
|---|---|---|---|
| Sociology, no draft | `published` | 9.14 | all 0 |
| Sociology | `drafts` | 9.14 | all 0 |
| Modern History, drafted | `drafts` | 8.97 | all 0 |

- **`dev`'s articles aren't embedded,** the one with no draft included, as Sanity's docs say of a
  type a projection leaves out. **D19 had measured the opposite on `autotag`,** where the scheme
  document, left out, scored by its own text, and so did D62's probes. A likely reason, not
  measured: those documents were all written after embeddings were turned on, where `dev`'s
  articles were last written months before. Either way it can't be relied on.
- **The `drafts` perspective isn't the cause:** the concepts score their own text there as in
  `published`.

**Decided (Andy, 2026-12-18): the projection's coverage is required.**

- **A tagged type the projection leaves out stops a run** (`types-not-projected`, naming the
  types), **and so do the concepts** (`concepts-not-projected`, a warning before). With no
  projection nothing is left out: every document is embedded whole. D19 is superseded.
- **A required setup line,** "Include the tagged types and concepts in the embeddings
  projection": Find matches stays off until it's done, its tooltip naming what's left out.
- **The field rows say "Not embedded"** under a type a projection leaves out, and "Document
  embedded whole" only with no projection.
- **A run that still finds nothing to calibrate from names the projection** as well as embedding
  lag.
- **The run holder keeps each scheme's last failure** until its next run starts (`failures`,
  `lastFailure`): the panel kept it in its own state, lost on leaving.

**Checked:** the gate, 103 files and 1,467 tests; the Studio builds. DOM tests: a tagged type left
out keeps Find matches off, with its message and the required line to do; a failure stays in view
when the panel goes away and comes back.

**For Andy to do on `dev`:** add `_type == "article" => { title, shortDescription, body }` to its
projection, then wait for the articles to be embedded (usually under a minute, but the status stays
`ready` meanwhile, D62).

### D75. The setup re-check (2026-12-18)

**Found by Andy on `dev`:** after he added `article` to the projection with the CLI (D74), the
panel kept showing the old setup, its projection line still to do, until he reloaded the Studio.
The run holder read the embeddings settings once per Studio load (D25), the coverage was read once
per projection, and nothing read either again: `useAutoTagStatus`'s `refresh()` had no caller.

**Decided (Andy, 2026-12-18), as recommended:**

1. **The settings and the coverage are read with the rest of the status:** when the panel opens,
   after each run, and on refresh. Two ordinary requests, no search. Leaving the panel and coming
   back is enough.
2. **While something the embeddings settings decide stops a run, the status is read again when
   the browser tab regains focus:** embeddings off, updating or in error, a tagged type or the
   concepts left out of the projection, or settings or the concepts' coverage that couldn't be
   read. Switch to a terminal, run the CLI, come back. Having no field to tag isn't among them:
   that's a schema change, which Studio picks up itself. A browser event, not one of the
   listeners D29 ruled out.
3. **No "Check again" link.** Coming back to the tab covers the CLI. The one case it would add is
   watching the panel while embeddings update.
4. **This batch ends here (Andy):** one PR from `test/270-draft-staging` into
   `feat/embeddings-tagging`, D53 through D75. C1 to C3 start the next.

**The limit, said, not solved:** the status reads `ready` while documents are still being
embedded (D62), so a re-read can tick the projection line before they're in the index. The
best-practices notes' `--wait` covers it.

**Built (#291):**

- **Two one-shot port reads replace two hooks:** `useReadEmbeddingsSettings` and
  `useReadTypeCoverage`, as the status's other reads are (D29). Neither throws: settings that
  can't be read answer `null`, a coverage query that fails answers `unknown` for every type.
- **The run holder reads the settings when the Studio loads, as before, and `recheckSettings`
  reads them again,** holding the answer only if it differs (`sameEmbeddingsSettings`), so an
  unchanged re-read re-renders and re-plans nothing. The status reads its settings through it,
  so a run plans with what the panel shows.
- **A changed projection plans again:** the panel's plan key carries the projection
  (`useSchemeRun`'s `projection`), since a plan reads its documents through it (D61).
- **`awaitsEmbeddingsSetup`** (`core/autoTag/readiness`) says when focus reads again.
- **No layout shift:** a read in progress leaves the last status in view (D72).

**Not handled:** a projection changed while a run searches. The holder won't prepare a scheme
that's searching, and the panel counts the projection as planned with, so the run finishes
on what it read, and its fingerprints follow the old projection. The next prepare, when the
panel opens again, sees those documents as edited and advises a refresh.

**Checked:** the gate, 103 files and 1,482 tests; the Studio builds. Tests through the fake, whose
settings and coverage are read as they stand at each read: the settings and coverage read again
each time the panel opens, through the new projection; again on focus while a tagged type is left
out, and not once nothing the settings decide stops a run; the last status kept in view while a
read waits; a changed projection planned again through it, and an unchanged re-read not. The run
holder's tests now wait for its first settings read, which a one-shot read can't answer in the
same tick. **Not checked:** the CLI round trip in a real Studio, Andy's to eyeball.

### D76. Staging in batches, and the drafts list (2026-12-19)

**Andy, starting C1:** a user with 300 documents to tag may want to stage only the 50 most recent,
so each review stays small. Staging already went in rounds of at most 1,000 (D56), but a round
took the first 1,000 changed documents by `_id`, an arbitrary order, and its size was fixed.
Andy drew the answer in Figma: "Auto Tag — New Use, Happy Path 3" (`555:10797`) adds a Filter
and sort block to 3. Tag, and `655:18523` the list of drafts once staged.

**Decided (Andy, 2026-12-19):**

1. **Filter and sort, under 3. Tag's rows:** a sort order, "Untagged documents only", and a batch
   size, with an info tooltip on the heading. The button reads "Create {n} draft documents".
2. **Every count is of documents that change,** in the batch size and the button: only those get
   drafts. A document with several chosen fields counts once.
3. **The sort orders:** Newest first (most recently created, `_createdAt`), Recently updated
   (`_updatedAt`), Oldest first. One order runs across every chosen type.
4. **"Untagged documents only"** keeps its short label, with a tooltip: a document with no tags in
   any of the chosen fields. It combines with the sort.
5. **Batch sizes:** All {n}, 25, 50, 100, 250, 500 and 1,000, only those below the total, never
   more than 1,000 (D56's round).
6. **The field bars show the whole field;** the batch decides only what's staged, as 3. Tag's
   choices never narrow 2. Tune (D47).
7. **While drafts wait, the rows and Filter and sort are disabled,** since a drafts round can't
   start until the last is settled (D56).
8. **"Tagged drafts":** the staged drafts in Studio's array-list style, four rows, then "Show all
   {n} items" / "Show fewer items" between two rules. Each row opens its draft in the pane to the
   right, and the open one is highlighted. In the batch's order. No status marks and no `•••`
   menu: removing, replacing or duplicating a staged document is out of scope.
9. **"Discard draft documents" and "Publish {n} documents"** (D55's undo and publish), each with a
   confirmation.
10. **Where releases are supported, no drafts list:** the release itself lists its documents. The
    button reads "Add {n} documents to a release"; once staged, "Clear staged documents" and "Open
    release".
11. **The default button tone** for Create and Publish, as Studio publishes documents.
12. **The pieces:** C1, 3. Tag's rows, bars, legend and status icons; C2, the per-field Staging
    Preview and the run-documents query's titles and dates (D48); C3, Filter and sort, staging,
    the drafts list, Publish and Discard.

**Found for the build:**

- **Studio's "Show all {n} items" toggle is internal** (`ArrayItemsToggle`, not exported): a rule,
  a bleed button with a chevron, a rule. Rebuilt with `@sanity/ui`, with Studio's wording
  (`inputs.array.action.show-all-items`, `show-fewer-items`).
- **The rows and the click-through exist already:** the concept usage view draws each tagged
  document with `ConceptUseRow` (the type's icon and its own preview, from Studio's preview store,
  since Studio 7 stopped publishing `Preview`) and opens it with `handleEditReference`.
- **The engine:** `nextRound` takes a size; an ordering of the changes, pure, in the core; the run
  holder's apply request takes the batch. The dates come with C2's query change. No searches.

This amends D56 (rounds in read order) and loosens D27 ("no which-documents filter in v1").

### D77. The panel, piece C1: 3. Tag's rows, bars and status icons (2026-12-19)

**The fourth piece of the panel (D68):** 3. Tag, from "Auto Tag — New Use, Happy Path 3"
(`555:10797`), replacing the old "1. Select Documents" rows (`SelectDocuments`). Figma's bar and
legend were a pasted image, so the bar is ours, to the dataviz skill.

**Decided (Andy, 2026-12-19):**

1. **Removed tags left of 0,** on the same scale as the tags added, as the Staging Preview's mock
   draws them, rather than beneath the bar: losses and additions on one line, and removed not
   dwarfed. Every bar in the section shares one zero and one width per tag, so zero doesn't
   move from row to row; one tag's room left of 0, more only if a field removes more than one a
   document on average.
2. **Every whole-number tick,** from left of 0 to the field's max, in light and dark.
3. **The summary on one line,** its halves divided by a short rule, wrapping in a narrow panel.
4. **"38 of 73 documents change",** not the type's name, which doesn't pluralize reliably.
5. **No dashed line on the bar:** an artifact of an earlier design.
6. **Accessibility folded in:** a help tip the keyboard reaches, for the new status icons and,
   retrofitted, 2. Tune's info icons and 1. Match's tile icons, which keyboard and screen-reader
   users couldn't reach; and axe checks in the panel's DOM tests.

**Proposed and built, as Andy approved:**

- **The colors:** Kept the theme's neutral gray, as 2. Tune's Unchanged; Removed `#fa6412`, as its
  Loses. New strong, good and next best a blue ramp, `#1b64be`, `#338ced` and `#84b9f3`: steps
  550, 400 and 250 of the dataviz skill's sequential blue, an ordinal ramp for strength. Its
  validator passes all four ordinal checks on white and on Studio's dark `#13141b` (one hue,
  monotone lightness, the light end 2.06:1 on white, the dark end 3.16:1 on dark). The light end
  is under WCAG's 3:1 for graphics; the numbers are in text, the summary and the table, which the
  skill requires of it.
- **One status icon a row,** its most serious reason, its tooltip listing every one, most serious
  first, as 1. Match's tiles do (D69): can't be tagged (AutoTag off, always read-only, not
  embedded); a warning (documents added or edited since the last refresh, D60's field warnings,
  embedded whole, publishes on edit where staging goes to drafts); or info, the row's summary.
  The "Changes since last matching run" box folds into the warning. A field row has an icon only
  when it has something to say.
- **"Publishes on edit" warns rather than blocks** for now: staging to drafts already skips such
  a type and says so (D54). Whether its checkbox goes off is C3's, with staging.
- **The field label** reads "max {n} tags" under the panel's max (`fieldCap`), "1 tag" for a
  single reference, and no max for a field AutoTag is off for.

**Built (#295):**

- **`core/autoTag/tagRows`:** `removedSlots`, `barSegments`, `barTicks`, `summaryLines` (the
  average to tenths, half up: `toFixed` alone takes 2.65 to 2.6), `fieldLabel`, `fieldNotes`,
  `typeNotes` and `rowStatus`.
- **`TagSection`, `FieldBar`:** the rows, the legend, and the bar: pieces placed by the tag, a 2px
  surface gap between them, the outer ends rounded, a tooltip on each part, and the numbers in a
  visually hidden table named for the field.
- **`HelpTip`:** a bleed button that takes focus, opens its tooltip on focus as on hover, and
  names a hidden description of its own with `aria-describedby`. `@sanity/ui`'s Tooltip doesn't
  tie its content to its trigger, and its hidden content wasn't in the DOM for icons drawn after
  the panel's reads arrived, so pointing at it failed. The test setup ignores `[hidden]` in text
  queries, since the description repeats the tooltip's text.
- **`axe-core`,** a dev dependency, and `test/axeViolations`, with contrast and landmarks off,
  which jsdom can't answer.

**Checked:** the gate, 105 files and 1,512 tests; the Studio builds. DOM tests: the rows, labels
and counts; the mixed checkbox; AutoTag off, not embedded, embedded whole and changed since the
refresh, each through the icon's accessible description; a chosen field's bar with every tick,
its summary and its table, gone when unchosen; the help tips focusable and described; no axe
violations in 1. Match, 2. Tune or 3. Tag. **Not checked:** how it looks, the bar above all, and
a keyboard and VoiceOver pass: Andy's.

### D78. Andy's review of C1 (2026-12-19)

**Andy, eyeballing C1 on `dev`:**

- **The bar was too narrow:** each tag was a fixed 36px, so a field with a max of 4 drew a bar of
  180px, and a single reference 72px, in a row several times as wide. Now the bars share a scale
  of their own (`BarScale`): the tags left of 0 and the span out to the largest cap among them,
  each piece placed as a share of the row. The widest bar fills its row; the others end short of
  it, on the same zero and the same width per tag. **A limit:** the field rows of a type with
  several fields are indented, so their bars are narrower by the indent, and their zero sits a
  little right of the other rows'.
- **The info icons floated above their headings,** in 2. Tune and 1. Match: the help tip sat in a
  `Text`, whose cap-height trim lifted it. Each now sits in its row, centered on the text's line,
  as Figma draws it, at Figma's 17px.
- **The info tooltip repeated the summary** beneath the bar. A row now has an icon only when it
  has something of its own to say, as field rows already did: can't be tagged, a warning, or an
  info note such as a type whose embedding couldn't be told (`rowStatus` answers `null`
  otherwise). The info level's button ends "note".

**Checked:** the gate, 105 files and 1,512 tests; the Studio builds. **Not checked:** how it
looks, Andy's.

### D79. Andy's second review of C1 (2026-12-19)

**Andy, eyeballing D78:** a field with a max of 1 now filled its row with three increments, -1,
0 and 1, which made a small field look as large as any. And 2. Tune's info icons, at Figma's
17px beside a 12px heading, carried more weight than Figma gives them; 1. Match's are right.

**Decided (Andy, 2026-12-19):**

1. **Ten tags span a full row:** one left of 0, 0 to the panel's largest max of 8, and one past
   it (`BAR_SPAN`). Every bar is drawn to that scale, so a max of 4 ends halfway and a max of 1 a
   fifth of the way. The max counts a field's existing tags, so a field ends at its cap, except
   under Keep existing tags, where a document already holding more than the max keeps them all:
   the tag past the max is room for that.
2. **A field that needs more room widens the span,** removing more than one tag a document on
   average or keeping more than the room allows, and every bar scales down with it to fit.
   Expected to be rare.
3. **Each bar is a share of its own row:** a nested field's full width is narrower by its
   indent, and its zero needn't line up with the other rows'.
4. **2. Tune's info icons a size smaller** (`HelpTip`'s `size` 0), so they weigh less beside
   their headings. 1. Match's tiles and 3. Tag's rows keep size 1.

**Built (#295):** `BAR_SPAN` and `barScale` in `core/autoTag/tagRows`, replacing D78's span to
the largest cap; a `size` for `HelpTip`.

**Checked:** the gate, 105 files and 1,515 tests, three new for the scale and one placing a max
of 4's ticks at 0% to 50%; the Studio builds. **Not checked:** how it looks, Andy's.

### D80. Posts and pages in the corpus (2026-12-19)

**Andy:** `autotag` has only articles, so 3. Tag showed one type with one field. Figma draws a
type with several fields and a type AutoTag can't tag; the corpus should have both, with a
handful of documents each that can match Human Past's terms.

**Decided (Andy, 2026-12-19), as proposed:**

1. **A `post`, "Post",** with three fields AutoTag tags: `themes`, the whole scheme, max 3;
   `subject`, a single reference; `methods`, the Research Methods branch (`Wn01BN`, D44), with
   no cap of its own.
2. **A `page`, "Page",** whose `subjects` is bound to the scheme with AutoTag off: a type the
   panel can't tag, Figma's Page. Not a type left out of the projection, which would stop every
   run on the scheme (D74).
3. **Five posts and three pages,** shorter than the articles, on research methods and a
   collection's own pages, to the corpus's rules. No six-word run is shared with the vocabulary,
   the articles or each other, checked by script.
4. **Each dataset step waits for Andy's go-ahead:** the projection first, naming `post` and
   `page`; then the import, with `--missing`, so the articles keep whatever is staged or
   published on them (`--replace` would overwrite them); then a refresh from the panel, about
   one search per candidate concept, its cost shown first.

**Built (#296):** the two types in `studio/schemaTypes.tsx`'s `corpusSchemaTypes`; `posts/` and
`pages/` beside `articles/`; `build.mjs` reading all three folders, `corpus.ndjson` 124
documents, the 116 before unchanged; the README's "The posts and pages" and "Adding the posts
and pages". **Checked:** the Studio typechecks and builds; `node build.mjs --check`.

### D81. Changes after a run, and the chart's axes (2026-12-19)

**Andy, on `autotag` with the posts and pages (D80):** after Refresh matches had scored the five
new posts, 3. Tag still warned "Changed since the last refresh: 5 added". Leaving the panel and
coming back cleared it.

**Found:** a finished run holds the plan it ran (D69), and the panel read that plan's changes as
still to come, in 3. Tag's rows (from `useAutoTagPanel`'s `changes`) and in 1. Match's tiles (from
the run state directly): the Documents tile kept its refresh icon and "5 new or edited" too. Coming
back planned again, and the new plan, free, found nothing changed. The same reading drove the old
"Changes since last matching run" box, so the fault predates C1; C1's status icon made it plain.

**Fixed (#295):**

- **A finished run leaves nothing changed:** it has just matched what its plan found. A plan
  waiting, or one stopped partway, says what it found; while the next plan is made, the last one
  waiting holds its place (D72). One answer, `useAutoTagPanel`'s `changes`, now serves 1. Match's
  tiles and 3. Tag's rows alike.
- **A test fixture leaned on the fault:** 3. Tag's "documents added" test had no concepts, so its
  new documents had nothing to search, the plan finished free, and the warning showed only from the
  stale changes. It now uses scored records with two new documents, a plan that waits to search.

**Andy also asked for the chart's axes to be titled (#288):** "Documents", set vertically beside
the y-axis's ticks, and "Tags after staging", centered under the columns: a column counts
documents, at the tags a document holds after staging, summed across its fields (D48). Both in the
axes' muted ink, hidden from screen readers with the axes, as the table names its columns.

**Checked:** the gate, 105 files and 1,517 tests: a refresh that runs leaves the Documents tile
"0 new or edited" with its check, and no warning on 3. Tag's row; the axes' titles. The Studio
builds. **Not checked:** how the titles look, Andy's.

### D82. The panel, piece C2: the Staging Preview (2026-12-20)

**The fifth piece of the panel (D68):** a field's documents as staging would change them, each
with its own bar, opened from 3. Tag. Figma draws it as a modal ("Staging Preview",
`571:15474`), opened by the Preview button beside the bar in "Auto Tag — New Use, Happy Path 3"
(`555:10797`); Andy moved it inline.

**Decided (Andy, 2026-12-19):**

1. **Inline, under the field's bar.** The Preview button sits to the right of the bar, smaller
   than the panel's other buttons, and the bar narrows by it, keeping its proportions and behavior
   otherwise.
2. **Open, the button becomes a close icon in place,** and the Preview sits directly under the
   bar, with the summary lines below it, so the close icon stays beside the bar. No header of its
   own: the row above names the type and field, and the section has the legend.
3. **One Preview at a time:** opening another closes the first.
4. **A scrolling field, five rows tall,** not "Show more", its height to tune later. It's a
   preview: less convenient than the drafts list is fine.
5. **Changed documents only,** the ones staging would give or take tags from. No toggle.
6. **Each row:** the document's title with its type's icon, from Studio's preview store, as
   `ConceptUseRow` draws it; a click opens the document in the pane to the right, and the open row
   is highlighted. Beside it, the document's bar on one scale shared by the Preview's rows. Hovering
   a segment lists its concepts by name.
7. **Titles from the preview store, dates from the run's query.** This refines D76, which put
   titles in the query too: each type sets its own preview title, and not every type has a
   `title`. Sorting must see every document, so `_createdAt` and `_updatedAt` join the query.
8. **Newest created first,** C3's default batch order. C3's Filter and sort will drive it.
9. **Accessibility:** rows reachable by keyboard, within the scrolling field too; each row's
   numbers available to screen readers; axe on the open Preview.

**Confirmed at the start (Andy, 2026-12-20, as recommended):**

- **A document left with no tags that didn't change** counts in the field's "with no tags" but
  isn't in the Preview.
- **The button's size, measured from Figma:** 13px medium text (Text size 1), 6px padding all
  round, a 1px border on the card's background, 62×29. That's `@sanity/ui`'s `fontSize={1}` and
  `mode="ghost"`; the space scale has no 6px step, so `padding={2}`, 8px around text trimmed to
  its cap height, which Figma's button doesn't trim. The panel's other buttons are
  `fontSize={2} padding={3}`.

**Proposed and built, as Andy approved (#297):**

- **The seam change:** the run's documents query reads `_createdAt` and `_updatedAt`, and
  `RunDocument` gains `createdAt` and `updatedAt`, optional, so a read without them, as in the
  engine's fixtures, still stands; such a document sorts last. The query keeps `order(_id)`:
  ordering is the core's. `RunOutcome.dates` carries them beside `types`, and `overviewOf` puts
  them on each `DocumentRow`.
- **`AutoTagStatus.conceptNames`:** every concept of the scheme by published id, its name as
  published (D73), from the concepts the status already reads. One with no label is "Untitled",
  as Studio titles such a document; a tag on a concept not among them, an existing tag from
  outside the scheme or a concept never published, reads "(not in this scheme)".
- **`core/autoTag/preview`, pure:** `previewRows`, the changed rows in one of D76's three orders
  (newest created, recently updated, oldest created), a tie by id and an undated document last;
  `previewScale`, room left of 0 for the most any row removes and 0 out to the field's cap, or
  past it for a document keeping more under Keep existing tags; `rowCounts`; and `rowParts`,
  each part's concepts by name.
- **`FieldBar`'s drawing split** into `BarPieces` and `BarTicks`, which the Preview's rows reuse,
  and two slots: the button beside the bar, and the open Preview between the bar and its summary.
  A segment's tooltip wraps at 320px, for a long list of names.
- **`PreviewToggle`:** one button for both faces, so focus stays on it, with `aria-expanded` and
  `aria-controls`; both faces share one grid cell, so it keeps the label's width and the bar
  beside it doesn't move as it toggles. Off when no document changes, except while open: settings
  changed under an open Preview leave "No documents change with these settings." and a close
  icon that still works. Unchecking a field closes its Preview; checking it again doesn't reopen
  it.
- **`StagingPreview`:** a region named "{type}, {field}: documents that change", a list of rows
  in a bordered field. Each row's title is a bleed button opening the document with
  `handleEditReference`, as the concept usage view does, and the open one, found with
  `activeConceptId`, is marked `aria-current` and takes Studio's selected fill. **The fill stays on
  the title:** 3. Tag's blues would vanish on Studio's blue, so the bar keeps the panel's surface.
  The row's text takes the fill's foreground through `--card-fg-color` and its muted and icon
  colors, which `Text` draws from. Each button is described by its row's changes, every part with
  its count and concepts by name. The bar is hidden from screen readers. `ConceptUseRow`'s text
  column may now shrink (`min-width: 0`), so a long title ends in an ellipsis in a narrow row, in
  the concept usage view too.
- **Sizes:** 22px a tag on every Preview's bars, Figma's 19px piece and 3px gap, so a field with a
  max of 6 draws Figma's 160px; the title takes the rest. A row is 49px, `ConceptUseRow`'s 33px
  icon box inside its button's 8px padding, so the field is 269px: five rows, their 4px gaps and
  its own 4px padding. **Derived, not measured,** and to be tuned.

**Found:**

- **`pass.ts --check` matched the evidence on 0 of 73 articles,** where 73 of 73 was expected: it
  planned 0 searches with nothing stale, but the stored scores themselves had moved. The panel's
  refresh after D80's import was a full pass, 36 searches, and AutoTag's model check (D59) held a
  change: 30 of 36 concepts' scores against their own documents moved, by a median of 0.053, and
  Benin Bronzes against Museums went from 0.628 to 0.538. Re-enabling the projection re-embedded
  the articles, whose branch hadn't changed, or Sanity's model changed in the same window; nothing
  measured tells them apart. `--check` serves as a regression check again only once its evidence
  is re-baselined from the stored scores, after a recalibration if Andy runs one (a full pass).
  Noted in `best-practices-notes.md`.
- **A preview store fake must be one object,** as Studio's is. `ConceptUseRow` subscribes in an
  effect keyed on the store and the perspective stack, so a fake giving new ones each render, and
  answering at once, re-subscribed every row on every render and hung the tests.

**Checked:** the gate, 106 files and 1,540 tests: the dates through the query, the run and the
overview; the Preview's rows, order and scale; the concept names; and in the DOM, the button
opening and closing in place, the summary below the Preview, the rows newest first and opening
their documents, the open row current, each row's description, one Preview at a time and closed
by unchecking, off with nothing to change, and no axe violations open. Five of those tests were
seen to fail with their behavior broken: the order, the current row, the description, one at a
time and closing, and off with nothing to change. The Studio typechecks and builds. **Not checked:** how it looks,
the button's size, the rows' height and the scrolling above all; and a keyboard and VoiceOver
pass: Andy's.

### D83. Andy's review of C2 (2026-12-20)

**Andy, eyeballing D82 on `autotag`:** "Overall this looks great", with four notes.

**Decided (Andy, 2026-12-20):**

1. **The close icon hugs its icon,** against the right edge: at the Preview button's full width
   it looked odd. **The bar stays still** (asked, as recommended): the button's slot keeps the
   Preview button's width, so the bar and its ticks don't move as the Preview opens and closes.
2. **Documents left with no tags are listed too,** reversing D82's "changed only": a user may
   want to see what content gets no tags, to find out why. **After the documents that change,
   under a label, in the same scrolling field** (asked; Andy added "the same scrolling window, not
   a separate pane"). Listed, never staged. A document that loses its last tag changes, so it's
   with the first group.
3. **A tooltip on a row's keyboard focus naming its concepts,** never on hover: an accessibility
   addition for sighted keyboard users, who couldn't see the names segments give on hover.
4. **A tooltip on the Preview button,** Andy's wording, in `notices-and-alerts.md`.

**Built (#297):**

- **`previewRows`** answers two groups, `changed` and `untagged`, each in the order asked for;
  the scale covers both.
- **`PreviewToggle`:** one `@sanity/ui` Button, its text "Preview" closed and `CloseIcon` open, so
  focus stays on it; it sits at the end of a grid cell that a hidden copy of the label holds at the
  Preview button's width. The tooltip is off while open, and the button's own hidden description
  carries its text while closed, as `HelpTip`'s does.
- **`StagingPreview`:** two lists, "Documents that change" and one labeled by "Left with no
  tags", and the region renamed "{type}, {field}: staging preview". "No documents change with
  these settings." shows whenever the first list is empty. The button is off only when no document
  changes or is left with no tags.
- **A row's concepts on keyboard focus:** a `@sanity/ui` Popover above the row's title, open on a
  focus that no pointer press began, closed on blur or Escape, its content drawn only while open
  and hidden from screen readers, which hear the row's description. A row with no tags: "No
  tags."

**Found:**

- **`@sanity/ui`'s Popover hides itself in jsdom:** with no layout, its reference reads as off
  screen. Its content is drawn only while open, so the tests read it by presence.

**Checked:** the gate, 106 files and 1,543 tests: the two groups and their order; and in the DOM,
the close face holding its icon alone, the button's description, the untagged rows after the rest
in the one field, described "No tags.", and a row's concepts on keyboard focus but not on hover
or a pointer press, dismissed by Escape. Each was seen to fail with its behavior broken. The Studio
builds. **Not checked:** how it looks, the close icon's place and the popover above all; and a
keyboard and VoiceOver pass: Andy's.

### D84. Andy's second review of C2 (2026-12-20)

**Andy, eyeballing D83:** "This is looking great", with two notes.

**Decided (Andy, 2026-12-20):**

1. **Escape closes the open Preview,** as its close button does, while another pane doesn't have
   the focus.
2. **The no-tags label reads "Documents left with no tags".**

**Built (#297):**

- **Where Escape counts:** while the keyboard's focus is in the panel's own pane, the one Studio
  marks `data-ui="Pane"` around the Preview button, or nowhere. Not while it's in another pane,
  nor in a dialog or menu, which Studio draws outside every pane and which close on Escape
  themselves. Outside Studio's panes, as in tests, anywhere counts.
- **An Escape already handled is left alone:** on a row showing its concepts (D83), the first
  Escape hides them and marks itself handled, and the next closes the Preview.
- **Focus inside the Preview goes back to its button,** since closing removes what had it; from
  the button itself, the focus stays.
- **`useEscapeToClose`,** in `StagingPreview`: a `keydown` listener on the document while a Preview
  is open, which runs after React's own handlers, so a row's handled Escape reads as such. The
  button takes an `id` to find its pane and to return the focus to.

**Checked:** the gate, 106 files and 1,548 tests. In the DOM, drawn in a pane beside another:
Escape from the button closes the Preview and keeps the focus there; with nothing focused it
closes; from a row it closes the row's concepts first, then the Preview, the focus back on its
button; from the other pane, nothing; with no Preview open, nothing. Three of those were seen to
fail with their behavior broken: the pane check, the row's handled Escape, and the focus's return.
The Studio builds. **Not checked:** Escape in a real Studio, with a document open to the right;
Andy's.

### D85. The panel, piece C3a: Filter and sort, and staging a batch (2026-12-20)

**The sixth piece of the panel (D68), first half:** D76's Filter and sort, and the button that
stages its batch, from "Auto Tag — New Use, Happy Path 4" (`655:18523`). The run holder could
already stage to a release or to drafts (D53 to D56), but nothing in the panel called it since
the old field rows went (D68).

**Decided (Andy, 2026-12-20), as proposed except where noted:**

1. **C3 in two pieces:** C3a, Filter and sort and the stage button; C3b, the Tagged drafts list,
   "Discard draft documents" and "Publish {n} documents", the controls off while drafts wait, and
   in release mode "Clear staged documents" and "Open release".
2. **Filter and sort decides only what's staged** (Andy, changing the proposal): the Staging
   Preview doesn't follow the sort or mark where a batch ends, since it comes before Filter and
   sort. The bars and the Preview show the whole field.
3. **"{n} of {n} eligible documents" under the Tagged drafts heading** (Andy, added): the drafts
   made of the documents eligible, eligibility decided by everything above it. With C3b.
4. **No staging while a refresh waits** (the open question from D71): 2. Tune scores from stored
   scores then, which leave out what changed, so the button stays off and says why. A plan that
   costs nothing finishes as it's made (D33), so this follows edits.
5. **A type that publishes on edit can't be chosen where staging goes to drafts** (the open
   question from D77): staging to drafts skips it (D54), so counting it would promise drafts that
   aren't made. Its row says can't be tagged; where staging goes to a release, nothing changes.
6. **An automatic release title,** until the New release dialog: "AutoTag: {scheme}, {date}".
7. **Filter and sort opens on Newest first, every document, all of them,** and isn't kept between
   visits.

**Built (#298):**

- **`core/autoTag/batch`, pure:** the three orders and `byOrder`, which the Preview's newest first
  now shares; `batchSizes`, all of them up to 1,000 and each fixed size below the total;
  `batchSizeFor`, the size chosen while it's offered, else all of them, or 1,000 past that;
  `batchCount`; `batchFrom` and `untaggedIn`, eligible being a document that changes, under
  "Untagged documents only" one with no tags yet in any chosen field, ordered across every chosen
  type; and `planStaging`, the chosen fields narrowed, selected under the settings, and batched.
  The labels: `batchSizeLabel`, `stageLabel`, `releaseTitle`.
- **The run holder's `apply` takes Filter and sort** (`ApplyRequest.batch`) and stages the batch
  `planStaging` makes, the panel counting with the same plan, so what's staged is what the button
  counted. Without one, as before: every change, in read order. The documents left out of the
  batch count toward `remaining`, and the toasts say "left for the next batch", not round.
- **`canStage`** (`core/autoTag/fields`): AutoTag can tag the field, and its type doesn't publish
  on edit where staging goes to drafts. The panel's selection takes it in place of `isTaggable`,
  which still decides what a run covers; `panelSelection`'s type state, toggles and selected
  fields take the rule as a parameter. "Publishes on edit" is a can't-be-tagged note now, not a
  warning.
- **`useAutoTagPanel`'s `staging`:** Filter and sort's choices, the eligible count and the batch's,
  where staging goes, whether a refresh waits, staging's progress, and whether it can start: a
  finished run, no other scheme spending, where staging goes known, and something in the batch.
- **`StageControls`,** under the rows: the heading and its help tip, Figma's description, the sort
  order and batch size selects at 160px, "Untagged documents only" with its help tip, and the
  button at the panel's size (`fontSize={2}`, `padding={3}`), in the default tone. Beside it, the
  refresh note or staging's progress. The scheme's title reaches the panel from `AutoTagView`.

**Checked:** the gate, 107 files and 1,574 tests: the orders, the filter, the sizes and their
fallback, the labels and the title; the holder staging a batch in its order with the rest
counted; and in the DOM, Filter and sort's defaults and help, the batch sizes below the total,
both button wordings, a batch of 25 oldest first staged into a release titled for the day,
"Untagged documents only" counting fewer, the button off with the refresh note, a type that
publishes on edit refused under drafts and allowed under a release, and no axe violations. Each
of the gate, the batch passed to staging and the publish-on-edit rule was seen to fail with its
behavior broken. The Studio builds. **Not checked:** how it looks, and staging on `autotag`:
Andy's. Writing drafts there is a dataset write, Andy's to make.

### D86. Andy's review of C3a (2026-12-20)

**Andy, eyeballing D85 on `autotag`:** "Great", with four notes.

**Decided (Andy, 2026-12-20):**

1. **"Sort order" and "Batch size" on one line,** not wrapping.
2. **"Untagged documents only"'s help tip spaced from its text,** as the other help tips are.
3. **Each select's caret inside its box.** They sat at the row's far end, and Andy asked whether
   they'd been rebuilt from scratch: they're `@sanity/ui`'s Select, as they should be, given
   Figma's 160px on the component itself. A width there reaches only its inner `<select>`; the
   caret is drawn by the component's own wrapper, which filled the row. 2. Tune sizes its Select
   with a box around it, which is the fix.
4. **A batch of 10, and the sizes from the default down:** "All 78 documents", then 50, 25 and 10.

**Built (#298):**

- **`FieldLabel`** in `StageControls`: a label that doesn't shrink or wrap, 13px medium.
- **The help tip** 8px from its label (`gap={2}`), as `TuneSection`'s `Label` sets it.
- **Each Select in a `Box` 160px wide** (`SELECT_WIDTH`), as 2. Tune's matches select is.
- **`BATCH_SIZES` from 10,** and `batchSizes` lists all of them first, then each fixed size below
  the total, largest first. Past 1,000 documents, 1,000 comes first and stays the default.

**Checked:** the gate, 107 files and 1,574 tests: the sizes for 78, 107, 10, 1,000 and 1,500
documents, and the DOM's options for 30. The Studio builds. **Not checked:** how it looks, the
labels and carets above all: Andy's.

### D87. Andy's second review of C3a (2026-12-20)

**Andy, eyeballing D86:** "Great"; tighten the gap between Sort order and Batch size, and add a
little more space above the Create button.

**Built (#298), to Figma's measurements** ("Auto Tag — New Use, Happy Path 4", `655:18523`):

- **Sort order's row and Batch size's, 20px apart** (`gap={4}`), from 32. Figma draws them 20
  apart. The description stays 32 above them.
- **52px above the stage button** (`gap={6}`), from 32: Figma's Filter and sort ends 52 above its
  button.

**Checked:** the gate, 107 files and 1,574 tests; the Studio builds. **Not checked:** how it looks:
Andy's.

### D88. The panel, piece C3b: the Tagged drafts list, Publish and Discard (2026-12-20)

**The sixth piece of the panel (D68), second half:** "Tagged drafts", with "Discard draft
documents" and "Publish {n} documents", from "Auto Tag — New Use, Happy Path 4" (`655:18523`),
where staging goes to drafts.

**Decided (Andy, 2026-12-20), as proposed:**

1. **The drafts listed are those still as AutoTag left them,** which Discard can reach. One edited
   since is its editor's, and drops out. "Publish {n}" counts the drafts AutoTag made that nobody
   has edited; a draft that was there before AutoTag is listed, but Publish leaves it (D55).
2. **The status reads them:** the drafts record, and each draft's revision now, on open, after
   staging, publishing or discarding, and on tab focus while drafts wait.
3. **The eligible count is recorded with the drafts** when a batch is staged (a record field,
   `DraftedRecord.eligible`): once drafted, those documents read as tagged, so it can't be worked
   out again. A record from before reads "{n} drafts".
4. **The panel plans again after staging, publishing and discarding,** for free, so its bars and
   counts follow the dataset: drafted documents' new tags read as kept.
5. **Each action confirmed,** in the drafted wording (`notices-and-alerts.md`).
6. **Release mode as its own piece, C3c:** "Clear staged documents" and "Open release".

**Built (#299):**

- **`core/autoTag/rounds`:** `taggedDrafts`, the drafts to list, Publish's count and the recorded
  eligible count, `null` with none to list; `taggedDraftsLine`. **`draftedWrite`** takes the
  eligible count, and the run holder records it with a batch's drafts and keeps it when a settle
  leaves some recorded.
- **`AutoTagStatus.taggedDrafts`,** from the record and the revisions `useAutoTagStatus` now reads
  with it; the tab-focus read runs while drafts wait, as it does while setup stops a run.
- **`useAutoTagPanel`:** `taggedDrafts`, `publishDrafts` and `discardDrafts`, which read the status
  again and plan again; staging also plans again once it has written. Staging can't start while
  drafts wait.
- **`TaggedDrafts` and `DraftActions`:** the heading and its line; the drafts in a bordered list,
  each row the Preview's (`ConceptUseRow` in a bleed button, opening the draft to the right, the
  open one filled and marked current), through `useOpenDocument` and `useRowFill`, shared with the
  Staging Preview now; four rows, then Studio's toggle between two rules, rebuilt. Discard a
  critical bleed button with the reset icon, Publish in the default tone, each opening a Studio
  dialog. While drafts wait they replace the stage button, and the type rows and Filter and sort
  are off.
- **The fake port** keeps the drafts record it's written and counts document reads, so the DOM
  tests stage, publish and discard end to end.

**Checked:** the gate, 107 files and 1,590 tests: the list, Publish's count and the line; the record
keeping the count; and in the DOM, the list with its line and toggle, a draft opened to the right,
the controls off and the buttons in place, Publish and Discard each confirmed and sent, Cancel
sending nothing, the list gone and staging back after, a plan made again, a batch staged and
listed with its count, and no axe violations. Each of the controls going off, the status read
again and the plan made again was seen to fail with its behavior broken. The Studio builds. **Not
checked:** how it looks, and publishing or discarding on `autotag`: Andy's to do.

### D89. Andy's review of C3b (2026-12-20)

**Andy, staging 10 drafts on `autotag` and editing them in the next pane:** the Publish count
seemed to change at once while the list lagged, catching up later; and once caught up, Publish
counted one fewer than "{n} of {n} eligible documents".

**Found, from `autotag`'s record (a read):** of 10 drafts recorded, two had been edited since
staging and drop out, leaving 8 listed. One of those, "Tracing a Looted Temple Statue", had a
draft before AutoTag wrote to it: Discard puts that draft back, so it's listed, but Publish leaves
it to its editor so as not to publish someone's unfinished edits (D55). Hence 8 and 7. The list
and the count are worked out together, so the lag was the status alone: it read the drafts again
only on tab focus, and editing in the next pane isn't one.

**Decided (Andy, 2026-12-20), as recommended:**

1. **Keep the prior draft, and explain the gap:** staging and Publish stay as they are; when
   Publish counts fewer than the list, a muted line beneath the buttons says why. Not staging
   into such a document was the alternative.
2. **Watch the drafts live,** through a new data-port watch, as the Tree View watches concepts.
   Polling was the alternative.

**Built (#299):**

- **`draftRevisionsBuilder`** (`core/queries`): each draft's revision by id, and a listener on
  the same drafts.
- **A port member, `useWatchDraftRevisions`:** the adapter's chunked listening query under `raw`,
  the revisions by published id; a draft published or discarded drops out. The fake answers from
  its drafts and can `editDraft` one, as someone in the next pane would.
- **`useAutoTagStatus`** works out Tagged drafts from the watched revisions once they answer,
  keeping its one-shot read until then, so staging never opens up while drafts wait. The
  tab-focus read for drafts is gone: they're watched.
- **`priorDraftsNote`** (`core/autoTag/rounds`), and `DraftActions` shows it beneath the buttons.

**Checked:** the gate, 107 files and 1,598 tests: the builder; the watch's listener, answers and
no listener without documents; the note; and in the DOM, an edit dropping its draft from the list
and from Publish with no tab switch, and a prior draft listed, counted out of Publish and
explained. The edit test was seen to fail without the watch. The Studio builds. **Not checked:**
how fast the list follows an edit in a real Studio, and how the line looks: Andy's.

### D90. The panel, piece C3c: a staged release (2026-12-20)

**The sixth piece of the panel (D68), last part:** release mode, as D76 decided it: where
releases are supported, no drafts list, and once staged, "Clear staged documents" and "Open
release". Built as proposed with C3b (D88). Andy's weekly usage was at 90%, so the piece was kept
small.

**Built (#300):**

- **`releaseHref`** (`core/autoTag/staged`): `{basePath}/releases/{name}`, Studio's route to a
  release in its releases tool. **Unverified:** this repo's Studios stage to drafts, so the link
  can't be followed here.
- **`useAutoTagPanel`:** `stagedRelease`, the status's open release (D36); `clearStaged`, the run
  holder's clear, then a plan made again (the status reads again on every clear); and
  `stagingWaits`, drafts waiting or a release staged, which turns the rows and Filter and sort off
  and keeps staging from starting.
- **`ReleaseActions`,** in the stage button's place: "Documents are staged in “{title}”.", then
  "Clear staged documents" (a critical bleed button with the reset icon, off for a release no
  longer active) and "Open release" (a link at the panel's button size, with the launch icon).
  Clear opens a Studio dialog first.
- **The fake port** keeps the staged release it's written, beside the drafts record.

**Checked:** the gate, 107 files and 1,603 tests: the link's route; and in the DOM, the release
named and linked with the controls off, Clear confirmed and sent with staging back after, a batch
staged and its release shown, and no axe violations. The release holding staging back was seen to
fail with its behavior broken. The Studio builds. **Not checked:** release mode in a real Studio,
the link above all, for want of a project with Content Releases; and how it looks.

### D91. Andy's review of C3c, and drafts with unpublished edits (2026-12-21)

**Andy's notes** came with two screenshots, of 2. Tune's "different thresholds" message and of
Tagged drafts. None were on release mode itself (D90), which these Studios can't show.

**Decided (Andy, 2026-12-21):**

1. **"Apply {level} again" is a ghost button:** with no outline it looked indented at rest.
2. **One treatment for every draft with unpublished edits outside AutoTag,** whether they were
   there before it or made since: the draft stays in Tagged drafts with an "unpublished edits"
   pill in the caution tone. Before, one edited since dropped out (D88), and one there before was
   listed unmarked (D89).
3. **A notice above Discard and Publish** says Publish leaves them, replacing D89's muted line.
4. **Publish isn't confirmed:** the notice has said it. Its toast says what stays in draft.
5. **Discard is still confirmed,** in Andy's wording.
6. **Discard takes only AutoTag's tags out of a draft edited since** (asked, as recommended), which
   makes that wording true. Before, it left such a draft whole, AutoTag's tags included. A tag
   field its editor changed is left alone.
7. **Publish ends the batch** (asked; Claude recommended keeping the list): the list clears and
   staging reopens. The drafts left are in Studio's document list, and AutoTag can no longer take
   its tags out of them.

**Followed from 7, not asked:** when every draft left has unpublished edits, Publish has nothing
to publish, so it could never end the batch. Staging reopens then too: the rows and Filter and
sort are on, and the stage button takes Publish's place, with the list and Discard still there.

**Built (#299):**

- **The record says what AutoTag wrote** (a record field, `DraftedDocument.after`): each changed
  field's concepts, as ids in JSON text, never as references (D55). Drafts staged before this don't
  have it, so Discard leaves those alone once edited.
- **`undoSteps`** compares that with the draft's tag fields now, and puts back a field only where
  they match. Where the published document holds the same tags, they've been published since, and
  stay.
- **A port member, `useReadTaggedVersions`:** the draft and published tag fields of the documents
  edited since, read once, only by Discard.
- **`taggedDrafts`** lists every draft still there, with `edited`, those Publish leaves.
- **Each batch's record replaces the last one's.** `mergeDrafted` and `stillDrafted` are gone.
- **`unpublishedEditsNote` and `publishedLine`** (`core/autoTag/rounds`) hold the wording, with a
  singular of each.

**Expected, and unchanged:** discarding a draft's changes in Studio deletes the draft, AutoTag's
tags with it, so the document leaves the list. Nothing of the batch is left on it.

**Known gap:** a listed draft published by hand and then edited again is a new draft, but reads as
one edited since, so it's listed until the batch ends. Discard leaves its published tags alone.

**Checked:** the gate, 107 files and 1,611 tests, the new ones seen to fail first; the Studio
typechecks and builds. **Not checked:** how the pill, the notice and the ghost button look, and
Discard on an edited draft in a real Studio: Andy's.

### D92. Andy's second review of drafts with unpublished edits (2026-12-21)

**Andy, eyeballing D91 on `autotag`,** with four screenshots.

**Decided (Andy, 2026-12-21):**

1. **"Refresh matches before staging" is an info box,** as the panel's other notices are.
2. **Refreshing settles the thresholds,** and "Apply {level} again" is gone. This reverses D51,
   which held the thresholds last staged under and asked. The settings are still held; the
   thresholds are worked out from the matches every time, so tags near a threshold can change when
   content does.
3. **"Clear draft documents" takes Publish's place once every draft left has unpublished edits,**
   with "Publish or clear drafts with unpublished edits to continue applying tags." above. This
   reverses D91's item 7 and what followed from it: Publish keeps the drafts it leaves listed, and
   the next batch waits until they're published or cleared. Clear ends the batch and leaves the
   drafts as they are; Discard is still beside it.
4. **The notice above Publish** has Andy's new wording, without a count.
5. **A draft discarded in Studio comes back, ready to publish.** Studio's "Discard changes" deletes
   the whole draft, AutoTag's tags with it, so AutoTag writes a new one with only its tags (asked,
   as recommended; the other way was to write them on Publish). So discarding can't reject
   AutoTag's tags on one document: its editor takes them off in the draft instead.

**Added on review (Andy, 2026-12-22, "This looks good"):** both messages take the title
"Pre-existing unpublished edits", and Clear's reads "Publish drafts with unpublished edits
individually or clear them from this list to continue applying tags."

**Built (#299):**

- **`discardedSince`** (`core/autoTag/drafted`) sorts recorded documents with no draft into those
  to stage again and those done with. The record holds the published document's revision at staging
  (a record field, `publishedRev`): a discard leaves it, a publish moves it. What to stage again is
  worked out from the fields before and after, against the published document, so a prior draft's
  own tag edits aren't brought back.
- **The run holder's `restoreDrafts`** reads everything again before it writes, the draft and the
  published document in one read, so one just published is never staged again. It stages through
  `useStageToDrafts`, as a batch does, and says so in a toast. Documents published by hand leave
  the record then too.
- **The panel** calls it when a recorded draft goes, live while it's open, and on opening. The row
  stays listed for that moment. A failure isn't retried until something changes.
- **`DraftedRecord.discarding`,** written before AutoTag's own Discard takes any draft, so a panel
  open in another Studio doesn't put them back.
- **`clearDrafts`;** `onlyEditsLeft`; `thresholdsFor` always fresh; `levelDrift` and
  `freshThresholds` gone.

**Known gaps:**

- Drafts staged before this have no `publishedRev`, so one discarded just leaves the list.
- Two panels open on one scheme can both put a draft back. The tags are right, but the draft may
  read as having unpublished edits.

**Checked:** the gate; the new tests seen to fail first, and the two guards, a published document
and a Discard under way, seen to fail with each taken out. The Studio typechecks and builds. **Not
checked:** a real discard in Studio, and how it looks: Andy's.

### D93. Edited drafts lost their titles on coming back to AutoTag (2026-12-22)

**Andy, on `autotag`:** after leaving the AutoTag pane and coming back, with no code change, edited
drafts in Tagged drafts read "Untitled", "Type "" isn't in this Studio's schema".

**Found, a bug in the display only:** the drafts were whole, titles and types both, by a read of the
dataset. A row is drawn from its document's type, which came from the results 2. Tune shows. While
the panel stays open those are the last run's. On coming back with documents edited since, they're
drawn from stored scores (`storedOutcome`, #288), which leave out changed documents, and their types
went with them. Of the ten rows, those whose draft had been edited since staging were the ones lost.
It dates from D88, but showed only once edited drafts stayed listed (D91).

**Fixed (#299):** `storedOutcome` keeps every document's type. What a changed document scores is
still left out until a refresh.

**Checked:** the gate, 107 files and 1,621 tests, with a core test and a DOM test of the panel
opened again on an edited draft, both seen to fail first. **Not checked:** in a real Studio: Andy's.

### D94. A refresh never holds staging back (2026-12-22)

**Andy, on `autotag`:** after staging a batch, editing some of its drafts, publishing and clearing,
3. Tag said "Refresh matches before staging" and showed "All 0 documents". Edits made from this pane
can't force a refresh.

**Found: two things, not one.**

- **The refresh** was D85's item 4 working as decided: any changed document held all staging back.
  Four waited on `autotag` (Jōmon, Kinship terms, the Wedding and Charcoal posts), and scoring them
  costs a full pass, 36 searches.
- **The 0** was every document type unchecked, as Andy's screenshot shows, with 67 documents
  eligible. Studio draws a view before its document has loaded, handing it only `{_id, _type}`. With
  no `schemeId` yet, the panel found no fields and kept that as the choice. **Reproduced in a test;
  not seen happening in a real Studio,** so Andy is watching for it between batches.

**Decided (Andy, 2026-12-22):**

1. **Edited documents keep their last scores** and are staged with the rest. A new title or a copy
   edit is far likelier than a rewrite, so whether to refresh is the user's to decide.
2. **New documents are left out** until a refresh, with a message saying so: they have no scores.
3. **Concepts the same way:** edited ones keep their last scores, and new ones are left out.
4. **1. Match says the matches are stale,** counting what was edited and what's new.

**Built (#298):**

- **`storedOutcome` takes last scores** (`withLastScores`, `core/autoTag/run`), reading the records
  as though nothing had been edited. Nothing new is stored: a record already keeps an entry under
  the text it was scored on. `planRun` is unchanged, so a refresh still covers every edit.
- **A document's scores all come from one text.** The shortlist path rescores it against some
  concepts, so the others can still hold an older text's.
- **The run holder stages from a waiting plan** as from a finished run, and the plan goes on waiting.
- **`staleMatches`** (`core/autoTag/match`) words the box; 3. Tag says how many new documents of the
  chosen types are left out; and a type's status icon tells new from edited.
- **The document types** are first chosen only once there's a field to choose.

**Followed, not asked:** checking Recalibrate, or a plan over the search cap, held staging back the
same way. Neither does now.

**Known gaps:**

- A concept shared with another scheme, edited and then scored by that scheme's run, reads as new to
  this one, since a record answers one query (#251). It's left out until a refresh.
- A tag that's a new concept, put on by hand, is kept as it is: nothing has scored it.

**For later (Andy's plans, not built): scoring from a document, and from a concept.** A document's
input would score just that document as it's created; a concept's own AutoTag pane would score just
that concept over the documents.

- **Scores are kept raw** and anchored to the calibration when read, so a new calibration doesn't make
  one stale: a changed text or embedding model does. What needs recording is when, and from where.
- **A document scored on its own** already reads as current, by its text's fingerprint. `scoredAt` is
  one date for the whole concept record, though, so one for each document would be new.
- **A concept scored on its own** leaves the calibration behind the scheme. The calibration doesn't
  hold which concepts it measured, only how many, so saying so needs that recorded too.

**Checked:** the gate, 107 files and 1,635 tests; the new tests seen to fail first, and staging from a waiting plan and
keeping that plan each seen to fail when broken. On `autotag`'s records, read once with no searches.
**Andy's review (2026-12-22):** the checks on `autotag` look good. Whether the document types still
uncheck themselves between batches is Andy's to watch.

### D95. Recalibrating with a full pass (2026-12-23)

**Andy, on `autotag`:** the panel still advised recalibrating for a change seen on Dec 19, after
several refreshes of 36 searches each. With no documents changed, he'd have to spend 36 more. And
the advice came with Recalibrate unchecked and Refresh matches disabled.

**Found:** D41 working as decided. An update that costs a full pass becomes one, but "keeps the zero
point", so those refreshes held Dec 7's calibration and left the model change on the scheme record.
In a scheme of 36 concepts, two new articles already cost a full pass.

**Decided (Andy, 2026-12-23):**

1. **When a refresh needs the searches a recalibration does, it recalibrates,** reversing that part
   of D41. No one pays for the same searches twice.
2. **Recalibrate scheme starts checked while recalibrating is advised,** so the cost shows and
   Refresh matches is ready to click.

**Built (#303):**

- **`planRun`** sets `calibrate`, and `calibrationIncluded`, on a refresh that costs a full pass. It
  still searches the changed documents first, so a run stopped partway keeps those.
- **The panel** follows the advice (`calibrationAdvised`) until the user checks or unchecks the box,
  and goes back to following it once a run has recalibrated.
- **1. Match** treats an advised recalibration as an advised refresh: the cost card is the
  confirmation, with no dialog.

**Followed, not asked:** when a refresh includes the recalibration, the box is checked and disabled,
with a line saying why, since unchecking it would change nothing. The line's wording is a draft.

**What it costs:** recalibrating moves the zero point, so a few borderline tags can change though no
content did (D41). A small scheme now does that on most refreshes; a large one, rarely.

**Limits:**

- **A refresh that costs less than a full pass still holds the calibration,** and so does a full pass
  stopped before it finishes.
- **`autotag` needs one more full pass,** 36 searches. A calibration is measured from every pair's
  score, and records keep only each document's best, so it can't be rebuilt from what's stored.

**Checked:** the gate, 107 files and 1,642 tests, the new ones seen to fail first; the Studio builds.
**Not checked:** how it looks.

### D96. Scoring one document from its input (2026-12-23, design)

*Amended by D111: concepts rank by their best section, and "Needs review" covers Find's best match always.*

**In progress (#304).** Andy's design, with what checking it found.

**Decided (Andy, 2026-12-23):**

1. **Watch the fields the embeddings read.** With no projection, the whole document.
2. **Find matches,** with its cost, when they've changed. It searches from the document's chunks to
   the field's concepts, so an edit needs no wait. Matches get a green "Match" pill in the tree: at
   least one, and up to about 6 while the others pass a threshold.
3. **Then Refine matches, disabled, counting down** to when Sanity should have embedded the edit,
   sooner if that can be told without a search. Tooltip: "Once Sanity has embedded your recent
   document changes, AutoTag can provide more accurate tag recommendations."
4. **Refine matches, enabled, with its cost,** scores against the scheme's calibration.

**This settles two earlier questions.** Find matches needs neither a calibration nor a wait; only
Refine matches needs both.

**Measured, no searches:**

- **Find matches costs 1 to 5 searches** on `autotag`'s 78 articles and posts, a median of 3: one a
  chunk. Reading the title too adds 6 over all 78.
- **A threshold, from the first pass's stored scores** (72 articles, 36 concepts, against each
  article's intended concepts). A stand-in: these are concept-to-document scores, and Find matches
  scores the other way.

  | Shown: the best, and up to 5 more that are | Average shown | Intended | Of the intended, found |
  |---|---|---|---|
  | anything | 6.0 | 28% | 74% |
  | 1 standard deviation above the document's median | 5.1 | 31% | 71% |
  | **1.5 above** | 3.0 | 48% | 63% |
  | 2 above | 1.6 | 72% | 52% |

  The best match is intended on 94% of articles, the second on 33%, the third on 15%.

**Recommended:**

- **The threshold is relative to the document's own scores,** 1.5 standard deviations above its
  median over the whole scheme. Raw scores don't compare between searches, so a fixed number
  wouldn't hold. A scheme of a few concepts has no spread to measure and needs a rule of its own.
- **Refine matches scores the best 15 found, not only the pills,** since a shortlist of 15 held 90% of
  the intended concepts and 6 held 74%. So it can add tags as well as drop them.
- **Its first search checks the embedding.** Sanity returns the text fragments that matched
  (`_embeddings`). No score, or fragments no longer in the document, means it isn't ready: stop
  after that one search and count down again. An edit outside those fragments isn't caught.
- **A free check to measure:** whether the settings' `status` reads `updating` while one document
  is embedded. It needs an edit to a document, and no searches.

**Found, and settled (Andy, 2026-12-23):**

- **The text searched and the text embedded are set in two places.** Find matches reads the field's
  `contentFields`, which default to `body` without the title; Refine matches reads the projection.
  **The default becomes `title` and `body`.**
- **The tag fields are never watched,** or applying a match would ask for another search. A
  projection that embeds a tag field re-embeds the document on every tag (`tags-embedded`).
- **Fields on one scheme share a search,** so one press fills them all, and they show one state.
- **A document last edited more than a minute ago has nothing to wait for:** Find matches runs both
  steps and returns the refined results.
- **Editing after Find matches** keeps the matches and restarts the countdown, so a typo doesn't
  cost a step. Refine matches then searches the text again first, and its cost says so.
- **The button goes in the tree's dialog,** in a block at the bottom that doesn't scroll.

**To follow, planned with this phase:**

- **"Needs review" (#305, Andy):** a concept first or second in Find matches, past the threshold,
  that Refine matches scores below Good keeps a yellow pill. Tooltip: "This concept returned mixed
  results across matching algorithms and requires review to determine proper fit." Compared by score,
  not selection: a concept left out for a full field, or for a narrower one, isn't mixed.
  **A match that refining couldn't score, new or edited since the scheme's last refresh, gets the
  pill too (Andy, 2026-12-23),** rather than vanish. It needs a tooltip of its own: it hasn't been
  scored, so its results aren't mixed.
- **Pin and Block (#306, Andy):** left out of evaluation. The records and selection have both marks
  (D13, D40); nothing in Studio sets them. They're per field and a search serves every field, so a
  concept is left out of a search only when no field needs it.

**Built, the core of Find matches (#304),** pure, with nothing using it yet:

- **`core/autoTag/documentMatches`:** the best concept, and up to six that stand 1.5 standard
  deviations above the document's median. A branch's field is judged against the whole scheme's
  scores. Under 10 concepts scored, only the best shows: too few to say what stands out.
- **`core/autoTag/documentAction`:** what the button offers, its cost and its countdown; and
  `watchedFingerprint`, the text whose changes matter.
- **The content fields' default** is `title` and `body` (`fieldOptions`), for the scheme's runs too.
  It stales no score: fingerprints follow what's embedded. A document with a title and no body can
  now be shortlisted from its title alone in a refresh.

**Followed, not asked:**

- **An edit after Refine matches starts over at Find matches,** so new text never waits a minute for
  its first matches.
- **With no calibration, an edit after Find matches offers Find matches again:** there's no refining
  for the countdown to lead to.

**Limit:** a projection that renames a field names its output, so that field is watched only if it's
a content field too.

**Built, the core of Refine matches (#304),** nothing using it yet either: `core/autoTag/refine`, a
scheme run's shortlist path over one document.

- **`planRefine`** scores the best 15 found, each branch's own 15 and the existing tags, the closest
  first. A concept new or edited since the scheme's last refresh is left out and listed: scoring it
  here would mark it scored, and no refresh would search it over the other documents.
- **`driveRefine`** stops after one search when the document comes back with no score: Sanity hasn't
  embedded it.
- **`assembleRefine`** gives each field its Strong and Good matches by score, and every score, for
  "Needs review" to compare.
- **`scoreWrite`** saves only the document's own entry in each record, dated `at`, so two authors
  refining at once keep both. When the self-matches show a model change, that's saved and no scores.

**Followed, not asked:**

- **The thresholds are the panel's,** worked out from the scheme's stored scores at its precision
  level (D92), not those last staged under: a recalibration since would have moved the scale (D95).
- **Strong and Good go by score, not by what selection picks** (as D6 had the chips), so they can
  outnumber a field's room. Applying them will go through selection.

**Not built at first:** telling an edited document's old embedding from its new one. It is now, below.

**Measured on `autotag` (Andy's go-ahead, 2026-12-23): 62 searches,** after he recalibrated it (floor
4.8, 78 documents; the model change cleared, as D95 meant it to). `match-probe.ts`; the evidence is
`evidence/match-probe.json`.

- **The threshold, on Find matches' own searches:** every fourth article, 19 in all, 59 searches,
  against the 43 concepts they were written about. The most shown is six.

  | Above the median by | Average shown | Intended | Of the intended, found |
  |---|---|---|---|
  | nothing: always six | 6.0 | 31% | 81% |
  | 1.25 | 3.9 | 47% | 81% |
  | **1.5, kept** | 2.8 | 56% | 70% |
  | 1.75 | 2.2 | 64% | 63% |
  | 2 | 1.5 | 79% | 53% |

  1.5 was set beforehand, from other scores, so this is a fair test of it; 1.25 would be chosen on
  the sample it's judged by. It's a small sample: resampled, 1.5's intended share runs from 44% to
  67%. The best match is intended on 17 of 19, and the closest 15 hold 91% of the intended concepts.
- **One concept matches too much from this side:** Dendrochronology is in the top five of 13 of the
  19 articles, and was meant for one. It has only a label, as Migration, Museums and Warfare do.
  **Left as it is (Andy):** it shows what a term with no definition does to results. Give it one once
  the feature is built, and measure again: `match-probe.json` is the before.
- **Drafts are embedded on their own text,** and the drafts view scores the draft: Jōmon's draft, its
  title one word longer, scored 6.534 in `drafts` and in `raw`; the published one 6.551 in
  `published` and in `raw`. That settles D73's open question for drafts, not for release versions.
- **Sanity returns the text it embedded.** `_embeddings` lists each field's text as `fragments`,
  Portable Text blocks joined by a space: Jōmon's whole body, and its changed title. So Refine
  matches' first search can tell whether an edit has been embedded. One more search,
  over the five longest articles (`evidence/embedded-text.json`), found every field returned whole, in
  one part or two, with an apostrophe written `&#39;`. Unmeasured: one field long enough to be split
  (these run to 5,900 characters), and Portable Text with custom blocks.

**Built, the connection to the input (#304),** with nothing drawn: the button waits for Figma.

- **`DocumentMatchProvider`** holds each document's matches above the Studio, inside the scheme
  run's holder, by scheme, document and perspective. A document's fields share one search and its
  results, and closing the dialog stops nothing. One search at a time for each document; a scheme
  run elsewhere doesn't hold it back.
- **`DocumentWatch`** sits in each AutoTag field and draws nothing. It notices edits to the text,
  saved or not. The dialog covers the form, so those happen while it's closed.
- **`useDocumentMatches`** is what the button and the tree will use: what's offered and its cost,
  the countdown, run and cancel, the field's matches, and what went wrong.
- **`useReadRunDocuments`** can read one document, by `ids`.

**Followed, not asked:**

- **In a release's view, refined scores aren't saved.** A record holds one entry for a document, and
  the release's version would replace the draft's.
- **A failed refine keeps what was found,** and matches that couldn't be saved still show. An
  author's role may not be able to write AutoTag's records.

**Limit:** a scheme run finishing at the same moment writes its records whole, and can drop a
document's new scores. The next refresh scores it again.

**Built, the embedded-text check (#304):** `core/autoTag/embeddedText`. Refine matches' first search
asks for the text Sanity embedded and compares it with the document's, field by field, spacing and
escapes aside. If they differ, it stops after that one search and counts down again.

- **It stops a refine once for the same text.** The next goes on, and its scores aren't saved: a
  projection that renames fields could make the two never match.
- **It says nothing where it can't compare:** custom blocks, nested fields, names the projection made
  up. There, the minute's wait stands alone.
- **Limit:** text added to a field that was empty isn't noticed.
- **Checked on the real answers:** six articles read as current; Jōmon's published embedding reads as
  stale against its draft's title, and against a paragraph added at its end.

**Pieces:** the core (the threshold, the one-document plan, the smaller record write); the run behind
the input; the button, countdown and pills, from Andy's Figma; "Needs review"; Pin and Block.

### D97. The panel's December 23 revision (2026-12-23, design)

**All five pieces built (#308), below.** Andy's revision of the scheme's panel, to build before the
document search UI (D96), so new pieces start from the new patterns. Figma: "AutoTag — Scheme"
(`726:12464`), with annotations throughout. Where this differs from D68 to D94, this wins.

**The panels (Andy):** Configuration, Match, Tune and Tag, each collapsible, none numbered.

| On load | Open |
|---|---|
| Required configuration missing, calibrated or not | Configuration alone. Others can be opened, their actions disabled |
| Configured, never run | Configuration and Match |
| Configured and calibrated | Match, Tune and Tag |

- **When the first run finishes,** Tune and Tag open by themselves; Configuration stays as it is.
- **Closed, Configuration shows its items' status icons** in its header; open, it doesn't.
- **Before a first run, Tune and Tag each hold a blue card** saying what will appear there.

**Configuration** replaces Getting Started, its guide and Dismiss. Its items: check, half or empty;
a missing required one has `ErrorOutline`.

- **"Narrow embeddings projections to focus on meaning-rich fields":** empty with no projection,
  half when the projection embeds a tag field, done otherwise. Its tip says that completing it takes
  projections for both the documents and the tags (the concepts).
- **Definitions and examples:** half when some concepts have one.
- **"Copy AutoTag configuration prompt" works now,** filled in from the scheme's state, and is
  fleshed out later (#310).

**Match:**

- **The first run lives here:** what it does, its cost card, Find matches and its progress.
- **Each tile opens its details beside it,** never in a dialog or a tooltip, as Sanity's Vision does
  for Perspectives: a title, muted text, a link. Good states say what's measured. **The icon is the
  most severe:** error, then caution, then refresh, then good. That reverses D69, where refresh
  came first.
- **"Matches are stale" goes** (D94's box); its lines move into the tiles' details.
- **One card for the state,** blue with a title: "First matching run", "Refresh recommended" or
  "Recalibration recommended". Yellow when a run exceeds the plugin's own search cap, which is
  what Figma's "Query limit exceeded" means.
- **Refresh matches** is filled when advised; otherwise off, its tip "Refresh not needed: there have
  been no updates since your last match."
- **When a refresh includes the recalibration (D95),** the box is checked and disabled, and the
  reason is in its tip rather than a line beneath it.

**Informational labels:** a tip with nothing to act on is a label with a dotted underline, as Vision
draws its own (Andy, 2026-12-23), and a "?" cursor, its tooltip on hover: Precision, Existing tags,
Min and Max tag count, Recalibrate scheme, Filter and sort, Untagged documents only, and a type's
document count. **A warning or error keeps an icon, which opens its details on a click.**

**Tune and Tag:**

- **New intros (Andy).** Tune: "Refine matching behavior here to tune your taxonomy to your data
  set." Tag: "Select document types to tag and stage as drafts.", wherever staging goes.
- **"Strong matches", "Strong and good matches", "All matches";** and "Last edited" for "Recently
  updated".
- **Reset to default** is off at the defaults. **"Untagged documents only"** is off with none.
- **The Staging Preview stays inline** (D82 to D84).
- **Tag's rows all end at the body's right edge:** the document count or its icon, and Preview, in
  line with the controls below, 32px in from the panel's edge.
- **The charts and bars stay as the code has them:** Figma's are approximations.

**Links to AutoTag's docs stay out** until the pages exist: write them before AutoTag ships (#309).
**"Copy as prompt" on messages** is later (#310).

**Pieces, each with Andy's review:** the shared parts and the opening rules; Configuration, and the
first run in Match; Match's tiles, details and cards; Tune; Tag.

**Piece 1, built (2026-12-23): the shared parts.** Andy chose to see each in a real place rather
than build it ahead of its use.

- **`CollapsiblePanel`,** in Match, Tune and Tag, now unnumbered. Its content isn't drawn while it's
  closed, so what has to last (the settings, an open Staging Preview) is held above it.
- **What's open on load:** `panelsOnLoad` in `core/autoTag/panels`, kept by `useOpenPanels`. After
  the load, only the first run finishing opens any by itself. Nothing is kept between visits.
- **An item that couldn't be read isn't missing (Andy):** with the embeddings settings unreadable,
  the panels open as if configured, since AutoTag can still run (D2). Embeddings that are updating
  or in error count as configured too, so Match is open to say so.
- **It decides only on a settled reading** (`useAutoTagStatus`'s `settled`). Studio draws the view
  before the scheme document loads, with no fields, which reads as missing (D94's trap); then, for
  a moment, the fields are known and their coverage isn't, which hides a type left out of the
  projection. Deciding on either would leave the wrong panels open for the visit.
- **`InfoLabel`,** on Tune's four labels: a button, or the label of a control with `htmlFor`, where a
  click still reaches the control.
- **`DetailsPopover`,** on Match's tiles. It follows Vision's help for Perspectives: the box takes the
  focus, Escape gives it back, a click outside closes it. A Tab past either end closes it too, since
  it's portaled to the page's end.

**Measured in a browser:** the box is 280px, and flips to its icon's other side where the window has no
room. **The old `HelpTip` never drew its color:** `@sanity/ui`'s `Text` draws an icon in
`--card-icon-color`, whatever the color around it, so the tiles' green and yellow showed gray, and its
target was 17px, not the 25px it said. `DetailsIcon` sets the variable and is 25px; `HelpTip` is gone.

**Andy's review of piece 1 (2026-12-23),** which took in most of piece 3 and part of piece 5:

- **Panels are 20px apart (12 since, below), and a closed one is 47px.** Its header button sits 4px in
  from the card on every side, where it was 4 at the sides and 16 above and below, so its hover reads
  as the header's own, as Sanity's setup checklist does. Figma's 63px and 32px give way.
- **The whole tile opens its details,** not only its icon. **They open below the tile,** as Vision's do
  below their button: beside it, they covered the next tile. Tag's icons still open theirs beside.
- **The tiles' details are Figma's Match Messages:** each message a title with its icon, then text, then
  a bulleted list (`TileMessage`). A tile takes its most serious message's icon: error, warning,
  refresh, check. The refresh icon is the warnings' yellow.
- **Nothing says "Matches are stale" up front.** What changed is on the Documents and Concepts tiles.
- **The cost card has a title** and `Card`'s primary tone: "Refresh recommended", "Recalibration
  recommended", or "First matching run".
- **Recalibrate scheme and Refresh matches** say why in tooltips, as designed above.
- **Tag's hover notes are the document count's tooltip,** underlined with dots, with no icon; so are
  Filter and sort's and Untagged documents only's. **A warning, or why a row can't be tagged, opens
  on a click,** since it will link to the docs (#309). A count with nothing to say isn't underlined,
  though Figma underlines every one: there'd be nothing for its tooltip to say.
- **A `Card` drawn as a button** takes the selectable palette, whose border is invisible, so a tile's
  border is a `Card` around it.

**Piece 2, built (2026-12-23): Configuration, and the first run in Match.**

- **`ConfigurationSection`** replaces Getting Started, its guide and Dismiss; the port's
  `useGettingStarted`, its adapter and its fake are gone. `core/autoTag/configuration` holds the
  checklist and the prompt; what a run says moved from `gettingStarted` to `runText`.
- **Every item has a tip, done or not,** since its label is underlined either way: done, it says what's
  measured. Two items link to Sanity's page on dataset embeddings, which exists; AutoTag's own docs
  links stay out (#309).
- **What couldn't be read says so** at the line's end, with why in its tooltip: an empty circle alone
  reads as still to do. Not in Figma.
- **"Meaning-rich fields" is half** with a tag field embedded (D97), and also with a tagged type or the
  concepts left out, since its tip says completing it takes both. **With embeddings off,** the
  projection's two items aren't done: they were ticked.
- **The prompt** says each item's state and gives a step for each one left, with a projection built from
  the scheme's own fields, in the CLI's own command. It asks before anything that changes the dataset,
  runs no searches, and has settings the Studio couldn't read checked before they're replaced.
- **The first run is Match's** before a calibration: what it does, its cost, its progress, Find matches.
  Progress sits above the controls in both of Match's states, as Figma draws it. Its note keeps D67's
  wording, which says more than Figma's.
- **Tune and Tag say what will be there** before the first run, and have their new intros. Tune is
  always drawn now: calibrated with nothing to tune from, it says why in a line.
- **Icons on the filled action buttons (Andy):** Search on Find matches, Refresh on Refresh matches,
  Documents on Create (and on Add to a release), Publish on Publish, Copy on the prompt. The
  text-style buttons have none.

**The rest of pieces 3, 4 and 5, built (2026-12-23),** which completes the revision:

- **Sections are 12px apart, and 20px below the intro (Andy),** in Figma too. That replaces the 20px
  between them from the review of piece 1.
- **One card for Match's state.** Over the plugin's own cap it's yellow, "Query limit exceeded", with the
  run's cost, the limit and how to raise it, in place of the blue card and a message under it.
- **Tune's matches options** are Strong matches, Strong and good matches, and All matches, in Figma's
  order; All matches is still the default. **Reset to default** is off at the defaults.
- **Tag's orders** are Newest first, Oldest first and Last edited. **Untagged documents only** is off
  when every document to stage has tags, its tip saying so, but never while it's checked, so it can
  always be cleared.
- **Tag's rows end at one edge:** a row's icon, the document count, Preview and the button that stages
  all end 32px in from the panel's.

**The cards' colors, for piece 3:** the blue and the yellow are `Card`'s own primary and caution
tones. Figma's blue card had the badge's darker background and the default tone's link; it now takes
its background, border, link and link icon from the primary tone's tokens (Andy). So `tone="primary"`
and `tone="caution"` draw both, with no styles of our own, as the cost card now does.

### D98. The document search UI (2026-12-23, design)

**In progress (#304): the footer and the chips are built.** Andy's Figma for D96's UI: "AutoTag — Document" (`742:16112`). A first direction:
Andy expects to iterate on the chips' colors, dark mode's above all, and on the error messages.

**The footer** sits below the tree in its dialog and doesn't scroll. It has a line at the left, with an
icon, and the button at the right.

| State | The line | The button |
|---|---|---|
| Find matches | Finding matches will use {n} embeddings search queries. | Find matches (Search) |
| Searching | "Finding matches", "{n} of {n} searches" and a bar, with Cancel below | Find matches, off |
| Matches scored before an edit (Andy, 2026-12-24) | Refresh to update matches based on document edits. Uses {n} embeddings search queries. | Refresh matches (Refresh) |
| Waiting for the embedding | Rank matches once document embeddings are updated. Uses {n} embeddings search queries. | Rank matches in {seconds} (Clock), off |
| Ready to refine | Rank matches based on dataset embeddings for more detailed recommendations. Uses {n} embeddings search queries. | Rank matches (Filter) |
| Refined, nothing changed | Tag recommendations are up to date. (check) | None: a shorter footer |
| The same, with no match in the field | No strong or good matches for this field. (info) | None: a shorter footer |
| Scheme not calibrated | Concept scheme is not yet calibrated. AutoTag recommendations may be less accurate. Uses {n} embeddings search queries. (warning) | Find matches |
| Setup stops matching | AutoTag configuration is not available. (warning) | None: a shorter footer |

**The chips** (`742:15207`), at the right end of the concept's button: "strong match", "good match",
"match" and "needs review". This wording replaces D96's Match, Strong and Good.

**Decided (Andy):**

- **No chips until a search.** *Reversed 2026-12-24 (D99): saved scores show too.* The one in the first screen is a leftover. So every chip is about the
  document's text as it is now, and stored scores aren't shown.
- **When matches arrive, every branch holding one opens,** as branches holding the field's own terms do
  on load. Nothing closes, and a branch closed afterward stays closed.
- **A tag already applied shows its chip,** so applying a match keeps it. It needs colors that read on
  the selected row's blue.
- **"AutoTag configuration is not available"** is for setup that stops matching: embeddings off, the
  document's type or the concepts left out of the projection, or a scheme that couldn't be read. A
  document with no text and a scheme with no concepts get messages of their own.

**Assumed, and confirmed (Andy, 2026-12-23):**

- **The cost shows on an uncalibrated scheme too,** beside the warning. The screen has only the warning,
  but a search is always costed first (D46).
- **After Find matches on an uncalibrated scheme** the warning stays, with no button until the text
  changes. There's nothing to refine with, and no screen for it.
- **"Your calibrated scheme",** not "schema". *Reworded since: the line no longer mentions it.*
- **"Up to {n}"** where the cost is a ceiling, as in the scheme's panel.

**Piece 1, built: the footer.** `core/autoTag/documentFooter` words every state;
`components/autoTag/DocumentSearchFooter` draws it, as the `footer` of the dialog
`HierarchyInput` opens. It's there only where the field has AutoTag. No chips yet: a search
changes the footer and nothing in the tree.

- **`@sanity/ui`'s `Dialog` draws its footer outside the part that scrolls,** with no padding or
  border of its own. Checked under a 40-row tree.
- **`SearchBar`** is the title, count and bar out of `RunProgress`, which the scheme's panel still
  uses with its Cancel and note.
- **The hook now returns `calibrated` and `readError`.** A scheme that couldn't be read is "not
  available"; a search that failed isn't, so the two are no longer one `error`. A search in progress
  also says whether its estimate is a ceiling (`busy.upTo`).
- **Measured in a browser, on fake data:** a line alone is 42px, as in Figma. With a button it's 76
  to Figma's 78, and searching 151 to 153, since our 16px button is 35px tall to Figma's 37.

**Followed, not asked:**

- **While the scheme is read,** the footer holds its place: the button off, and no line.
- **Refining has its own progress,** "Refining matches", with Refine matches off beside Cancel. One
  press that does both steps changes from one to the other partway.
- **Wrapped lines are balanced** (`text-wrap: balance`), which keeps close to a sentence a line, as
  Figma has them.
- **A screen reader hears** a search start, "Refine matches is ready", and a line that has no button.
  The countdown is silent, and the button's name stays "Refine matches" through it.

**Decided before piece 2 (Andy, 2026-12-23):**

- **An edit keeps the chips,** after refining as after finding, until the next search replaces them,
  so a typo doesn't discard results that were paid for. The footer offering Find matches again is the
  only sign they're from earlier text. So "about the document's text as it is now", above, holds
  until an edit.
- **Refining that leaves a field no match says so** in the footer, in place of "up to date".
- **"Needs review" (#305) joins this PR,** as piece 4.

**Piece 2, built: the chips.** `core/autoTag/matchChips` says what each concept's chip is, and
`components/interactions/MatchChip` draws it at the right end of the row's button.

- **`DocumentSearch`** goes around the open dialog and holds one search for the footer and the tree.
  Rows read `FieldMatchesContext`, apart from the footer's, so a countdown doesn't redraw the tree each
  second. The Tree View's move picker has neither, and shows no chips.
- **A row opens itself.** It asks whether its own concept holds a match (`holdsTerm`) as it mounts and
  as each new set arrives (`arrival`, from the hook), and at no other time. So a closed branch stays
  closed, and opening the dialog again opens them again. One press that finds and refines is two sets.
- **The colors are the chips' own on a selected row too,** as Figma has them, read from the theme:
  a row's button redefines the `--card-*` variables when it's hovered.
- **A strong match's text isn't Figma's in dark mode.** `card/positive/fg` is 5.6:1 on the fill in
  light and 1.2:1 in dark; the positive button's own text is 2.6:1 and 12.9:1. It takes whichever
  reads better.
- **A chip adds no height.** It's 15px over an 11px label, so it overhangs: otherwise each row
  grew 4px as matches arrived.
- **A chip describes its row's button** to a screen reader rather than joining its name. The footer
  says how many matches were found.

**Piece 3, built: what stops a search** (session 14, 2026-12-24). The wording is in
`notices-and-alerts.md`, "What stops a search"; `documentFooter` puts the lines in its order.

- **The setup's rules and words are the panel's:** `core/autoTag/documentSetup` asks `readinessReport`
  about the document's type and the concepts, and leaves out what doesn't stop one document: embeddings
  updating, and settings that can't be read (D17).
- **Settings that stop a search are read again** as the dialog finds them. They were read when Studio
  loaded, and would otherwise hold a search back until it was reloaded.
- **Sanity types a refused write `insufficientPermissionsError`,** on the mutation in the error's details,
  and Studio's own code tells it that way (`isRoleRefusal`). Any other 403 isn't put down to the role.
- **Studio can say beforehand,** through `useDocumentValuePermissions`, but it's marked internal. Not
  used: it would warn an author before a search whose matches can't be kept. *For Andy.*
- **Save matches** writes the mutations still held (`DocumentMatchProvider.save`), and only while they're
  of the document's text.
- **Text taken out after Find matches** is "no text" too. It had offered to rank, with nothing to read.
- **Escape closed the details and the dialog with them,** checked in a browser: `@sanity/ui`'s `Dialog`
  hears it on the window, by when the box has gone. The box now keeps the key to itself. jsdom doesn't
  show it with the real dialog, so `DetailsPopover`'s own test holds it.

**Piece 4, built: "needs review"** (#305, session 14, 2026-12-24). `core/autoTag/review` decides it, from
the text's searches and the ranking of the same session.

**Decided (Andy, 2026-12-24):**

- **Its tooltip is the row's,** under what a click does, and every chip is explained there.
- **It lasts the session.** What was found isn't saved, only scores. It stays through the dialog closing,
  though the dialog then reads the saved scores: they're known for this session's own by their date.
  A scheme's run since has scores of its own, and ends it.
- **A field's best two are always ranked** (`SURE_MATCHES`). Three misses never stopped before them, but
  the best three of three branches filled the eight searches, and left none for a field that takes the
  whole scheme. Such a document now takes up to 11, and its cost says so.

**Followed, not asked:**

- **"Past the threshold" is held to:** the best match of a text where nothing stood out shows as a match,
  but isn't in doubt when it ranks low. Nor is any in a scheme of under 10 concepts. *(Reversed by D111.)*
- **Any match found that's too new to rank is marked,** not only the first two.
- **It isn't counted as a match,** so a field with only these still says "No strong or good matches for
  this field."

**Limits:** a concept Sanity hasn't embedded, or one that doesn't match its own text, can't be scored
either, and goes unmarked, since neither tooltip is true of it. And once Block exists (#306), a blocked
concept has to be left out here.

### D99. Stored matches in the dialog (2026-12-24)

**Andy, on `autotag`:** a tagged article offered to find matches for up to 22 searches, and an
untagged one for up to 17. Full runs had already scored both, and the dialog showed none of it.

**Found:** D98 had saved scores left out on purpose, so every document began as though it had never
been scored. The costs were a few searches of its text, the 15 concepts a run shortlists, and one for
each tag already there.

**Decided (Andy, 2026-12-24):**

1. **Saved scores show when the dialog opens,** tagged or not, reversing D98.
2. **Refining one document searches at most 8 concepts, stops after 3 misses in a row,** and searches
   no existing tag for its own sake.

**Measured, no searches:** 19 articles' own searches (`evidence/match-probe.json`) against the first
pass's scores (`evidence/autotag-pass-1.json`), at its minimums. 41 pairs are Strong, 107 Strong or Good.

| Searched | On average | Strong found | Strong or Good found |
|---|---|---|---|
| 15, as a run does | 15 | 41 | 96 |
| 10 | 10 | 41 | 85 |
| 8 | 8 | 40 | 77 |
| **8, stopping after 3 misses** | 6.7 | 40 | 77 |
| 6 | 6 | 37 | 68 |

Eight held every article's best match. Stopping early missed one of the 19, whose best wasn't Good,
and lost no Strong or Good match. The text itself takes 3.1 searches on average, and 5 at most, so
an edited article costs about 10, and never more than 13.

**Built:**

- **`core/autoTag/storedMatches`** gives a document's matches from the records, as refining would, on
  the panel's own thresholds. An edited document keeps its last scores, as in the panel (D94).
- **While the scores are of the document's text there's nothing to search for:** the footer says "Tag
  recommendations are up to date". A search is for a new document, or one edited since.
- **`useDocumentMatches`** reads the saved document and its concepts' records as the dialog opens, with
  ordinary queries, and shows whichever results are newest: saved, found or refined.
- **`documentShortlist`** keeps each branch's best 3 among the 8, searched whatever misses come before
  them. A document whose fields are all filtered to branches is searched against those alone.

**Followed, not asked:**

- **`rules.shortlistSize` still sets a run's shortlist,** 15 by default. A document's is that or 8,
  whichever is less.
- **Saved scores that can't be read leave the search on offer,** with a console warning.
- **A published document's first draft is the same document,** so applying its first tag doesn't read
  everything again.

**Limits:**

- **A refined document counts as scored for the scheme too,** by at most 8 concepts and not by its tags
  outside them, which Tag then lists as not weighed. Before, it was 15 and every tag.
- **Opening the dialog reads every concept's record,** since the thresholds come from every document's
  best. Unmeasured on a large scheme.

**The panel's two points from the same review** are #312: Recalibrate's cost, and tiles that move.

**Andy's review (2026-12-24):** he edited an article's title, refined it, then undid the edit. The chips
went, and the button said Find matches.

**Found, in its records:** refining the edited title had replaced the article's five best scores and
left eight of the original text's, its weakest. With the original title back, those eight read as its
scores: current, and none of them Good. The scheme's panel read them the same way: it would have
counted the article as unchanged, and staged from its weakest matches. A refresh's own shortlist
leaves the same.

**Fixed:**

- **Scoring a document clears what it leaves of an older text** (`leftoverClear`), from its input and in
  a refresh on the shortlist path. An entry another scheme keeps is only given up.
- **A text scored from the document's input since is the one its scores are of** (`scoredTexts`), even if
  another matches again. That reads right the records written before, which only the dates can tell
  apart.
- **So an undone edit counts as an edit:** the last matches stay, and a refresh brings them up to date.

**Andy's Figma, added:** "Refresh matches" where a field has scored matches from before an edit
(`748:16283`), and matches that are current, with no button (`747:16115`). Refine's line now says what it
waits for: "once document embeddings are updated".

**Followed, not asked:**

- **It's Find matches still, by another name:** the same searches, then the countdown to refining, so its
  "match" chips stand in for Strong and Good until then. While it searches it says "Refreshing matches".
- **Scored matches that came to none are refreshed too.** Found ones lead to Refine matches, as before.
- **On an uncalibrated scheme the warning and Find matches stay.**

**Limit:** going back to a text once scored costs a refresh: only the last text's scores are kept.

**Reworded (Andy, 2026-12-24):**

- **"Rank matches" for "Refine matches",** on screen alone: it says better that the step is optional.
  It does more than rank, since it also drops weak matches and can add others. The code and these
  notes still say refine.
- **Uncalibrated recommendations "may be less accurate",** and every line ends with a period.
- **The footer's buttons are the size of Studio's own,** such as Publish: 25px tall, `padding: 2` and
  `gap: 2`, which is what Studio's own `Button` sets. **The scheme panel's text buttons too** (Andy, once
  he'd seen these in place), with its confirmations': `components/autoTag/studioButton` is the one
  setting. They were 33px and 35px. Figma's are the same, in both sections.
- **"Up to" still only where the cost is a ceiling.** Finding from the text is exact, a search for each
  part of it, so just after an edit Refresh matches says "Uses 3", and "up to 11" once it ranks too.

### D100. The recalibration's cost, and tiles that stay put (2026-12-24)

**Andy, on `autotag` (#312):** checking Recalibrate with nothing advised showed no cost, which waited for
the confirmation behind Refresh matches. And the Concepts and Documents tiles moved as "{n} new or
edited" went and came back, and everything below moved with them.

**Decided (Andy, 2026-12-24): the card replaces the confirmation,** as it already did for a refresh or a
recalibration that's advised (D95). It says what recalibrating does, then the cost, and a filled Refresh
matches runs it. Concepts that won't be evaluated as they stand are still confirmed first (#289).

**Followed, not asked:**

- **The card goes by the box, not the plan,** so it comes with the check and says the cost is being worked
  out until it's known, at the same height. Unchecking takes it away at once.
- **Refresh matches waits for a plan of the box as it is.** With a refresh advised, it had stayed live on
  the old plan for the 0.4 seconds before the next was started. Not before a first run, whose plan
  calibrates whatever the box says.
- **The tiles hold their last counts** while the next plan is made, and before the first an empty line.

**Measured in a browser, on fake data,** each frame through a slowed plan: the tiles stay 77px, in one
place, and the card 117px, before and after its cost.

### D101. Pin and Block in the tree's dialog (2026-12-24)

**Built (#306).** The names and rules are D13's and D40's, and selection has honored both since then.

**Decided (Andy, 2026-12-24):**

- **One icon button at the row's right,** beside the details icon, on hover or focus. A tag is applied or it
  isn't, so a row needs only one: Pin, or Block.
- **Only a concept with a chip can be blocked,** as D13 had it. A blocked one keeps its button, to undo it.
- **Icon only.** What's pinned keeps its match's chip; what's blocked loses it. The icon's own tooltip says
  what the mark means and what undoing it does, above or below its row (Andy, in review).
- **A row with no details keeps their button's place,** so its chip and its icon stay in line with the others
  (Andy, in review). In every input tree, not only AutoTag's.
- **The scheme's panel** respects marks as it stages, and shows none in this PR.

**Followed, not asked:**

- **Saved as they're set,** in the concepts' records, one after another, not in the document's draft. So
  discarding the draft doesn't undo one, and a role without Publish access can't set one. It shows at once,
  and is put back with a toast if it can't be saved.
- **Set only in the drafts view.** A record holds one mark for a document's field, and a release's version of
  the field has terms of its own. There, what's marked shows, with its button off.
- **The field clears what a change makes stale** (D13), not the dialog: picking a term for a single reference
  closes it. Never from a form that can't be edited, which may be showing an old version. A change made
  before the dialog was first opened is caught when it opens.
- **Blocked matches are left out as they're shown,** not as they're scored, so unblocking one brings its chip
  back with no search.
- **No calibration needed:** the marks are read on any scheme.
- **`AccessDenied`** is Block's icon. `RemoveCircle` already means removing a concept, in the Tree View.

**The second piece: what's settled isn't searched for** (`core/autoTag/reach`, `settledTerms`). A search
serves every field on a document, so a concept is left out only when each field that could take it has it
pinned or blocked.

- **In the dialog,** the next in line takes its place among the 8 ranked, and among the matches found. So
  the cost shown falls only where a document's fields have fewer than 8 concepts left to take, as small
  branches do; elsewhere the same searches go to concepts still undecided.
- **A pinned tag keeps its chip until the next search,** as D101 has it, which then finds none for it. It
  shows a strength again only if another field needed its score.
- **Each field's best two are searched whatever comes before them** (`SURE_MATCHES`), since what one field
  has settled, another may still need.
- **In a scheme's refresh,** only where edited documents are scored from their own shortlists. A search over
  the collection scores a concept against 199 documents at once: leaving one out saves nothing.
- **A pinned tag with no score isn't listed as one not weighed:** it stays whatever it would score.

**Limits:** a concept unblocked after a ranking that left it out has no chip until the next. And a document
whose best match is pinned counts by its next best where the thresholds are worked out (D92), which moves
them a little.

### D102. The docs pages, and the panel's links to them (2026-12-24)

**Decided (Andy): three pages** (#309), one a reader: `docs/setting-up-autotag.md` for developers,
`docs/tagging-with-autotag.md` for taxonomists and authors, and `docs/autotag-costs.md` for whoever plans
it. `autoTag` is on Getting Started and Configuring Fields too, each pointing to the first.

- **The panel's links are Figma's,** in its words: "Read more about AutoTag configuration", "Read more about
  AutoTag calibration", "AutoTag documentation" in Tune and Tag before a first run, and "AutoTag docs" in a
  tile's details. Tag's status icons have the last one too, as D97 planned.
- **`core/autoTag/docs` has every address,** and its test reads the pages, so renaming a heading fails there.
- **They go to the public site, which publishes from `main`:** until the pages are there, they lead to
  nothing. A beta that shows the panel to others needs the pages out first.
- **Screenshots are placeholders,** six dashed boxes that say what to capture (`image-placeholder`). None
  should reach `main`.

**A test that hung, found on the way:** `TagSection`'s helper clicked inside a `waitFor`. Each click changes
the page, and each change tries again, so text that never matches looped for good rather than failing.

### D103. Scope notes aren't matched on (2026-12-24)

**Decided (Andy, #315), amending D16:** a concept's query is its label, definition and example, in that
order. A scope note is written for people, and often says what a concept *isn't*: "For visits to working
farms and vineyards, use Farm Visits." As search text, that brings farms and vineyards to the wrong concept.
Taxonomists shouldn't have to write scope notes to suit AutoTag.

- **The suggested projection changes with it,** to `{ prefLabel, definition, example }`. A concept's own
  document, scored against its own query, is what every match is measured from. Both now read
  `QUERY_FIELDS`, so they can't part.
- **Scope notes stay where people read them:** the concept's form, and the details in the Tree View and the
  inputs. AutoTag no longer reads the field at all.
- **Only a concept with a scope note is searched again.** A missing field was never part of the query, so
  every other concept keeps its fingerprint, which a test pins. In Human Past that's 6 of 36 candidates.
- **Editing a scope note costs nothing now:** it isn't a change to the concept's text.

**Followed, not asked:**

- **A projection that still includes `scopeNote` runs as before,** and the panel says nothing about it. It
  weakens two things, for concepts with a scope note only: their score against their own text, and what a
  document's own text finds, since that search reads the concepts' embeddings. The docs say to leave it out.
- **The corpus's scripts follow:** `pass.ts` records the fields it queried with from `QUERY_FIELDS`.

**Measured on Human Past, before and after** (36 searches, Andy's recalibration): `themes` on its 78 articles
and posts, as if every field were empty, on the default settings.

- **Almost nothing is lost:** 166 of 167 tags stayed, 65 documents had the same tags, and no strong match went.
  Bioarchaeology left Çatalhöyük at nearly the same score, passed by two others in a field that holds four.
- **15 tags were added, most of them borderline:** five from scores that rose, ten only because the good
  threshold fell from 0.428 to 0.418. Of the four that rose on a concept with a scope note, one is in its
  article's `intent`.
- **What it can't say:** why the threshold fell, since the article it rests on and its best match, Oral
  History, were both edited the same day. Nor what's gained: all six scope notes say what a concept
  *includes*, never what it isn't. The golden test scores the research's stored matrix, so it doesn't move.

**Changing a projection in use:** embedding everything again didn't move the rest this time. The 29 concepts
whose text hadn't changed kept their scores against their own text to within 0.006, under the model check's
0.01 (D59), where D82 had seen 30 of 36 move. So it needn't mean recalibrating. But a refresh that searches
only changed concepts compares none of the others, so it can't say whether they moved.

### D104. AutoTag's narrow layout, from 320px (2026-12-26)

Andy found AutoTag's views break in narrow panes, and wants them fixed before the beta. The choices made, from a
survey of every view on fake data, 280 to 900px wide:

- **320px is the narrowest width supported:** the least Studio lets a document pane be dragged to. It opens
  them at 600 or wider.
- **AutoTag's panel turns narrow in a pane under 600px,** at a threshold of its own, `AUTO_TAG_NARROW_WIDTH`
  in `core/paneLayout`. At the trees' 500 its steppers had already collided. It's 560 in the code, since it's
  measured inside the view's 20px sides, as the trees' is; so a scrollbar that takes room counts against it,
  and the panel then turns narrow in a pane of about 615.
- **The panel measures itself once,** with `useNarrowPane`, and its sections read `NarrowPaneContext`, as the
  trees' rows do.

**2. Tune, narrow:**

- **Precision's choices** are a column, and Existing tags sits above the two counts, which are side by side
  where they fit. − and + become 25px targets, from 17.
- **The Tag overview's cards** are stacked, their counts sharing three columns. Its select goes under the
  heading where the two don't fit.
- **The chart's** columns give up width to keep their gaps, and its totals are 10px. With a max of 8, columns
  touched below about 440px, which the survey had missed.
- **The same elements at every width,** so dragging a pane across the threshold loses neither the focus nor a
  setting. A wide pane is drawn as before.

**A limit:** at 320px with a max of 8, a column is 17px, and a four-digit total is wider than that: two such
totals side by side at nearly the same height would touch. The column's tooltip and the table have them.

### D105. Match and Configuration in a narrow pane (2026-12-26)

At D104's threshold, both approved by Andy in the survey's list:

- **Match's three tiles stack.** Side by side, their icons spilled out below 460px and their text ran together
  by 340.
- **Refresh matches goes under Recalibrate scheme** where the two don't fit on a line, about 400px and below. It
  stays at the right, as the panel's other actions are.
- **A closed Configuration shows one icon for its six in a pane under 450px,** since at 320 they ran over its
  title. The threshold is its own, `AUTO_TAG_NARROW_HEADER_WIDTH`: at the panel's 600 they collapsed too early
  (Andy's review). The one icon is Missing's while something required is to do, Done's when everything is, and
  Partly done's otherwise. A screen reader hears the same words at either width, "4 of 6 done, 2 partly done".
- **"Copy AutoTag configuration prompt" wraps** at 320px. `@sanity/ui`'s `Button` keeps its own `text` on one
  line, whatever its style says, so the button draws its icon and words itself, at the same size.

### D106. Tag and a run's progress in a narrow pane (2026-12-26)

At D104's threshold, from the survey's list and Andy's choice on the Staging Preview:

- **A type's document count, with its status icon, goes under its title.** Beside a long title both were
  pushed out of the panel.
- **Preview stays beside its field's bar,** down to 320px. It first went under the bar, to give the bar the whole
  width; but every bar shares a scale of ten tags to a full row (D79), so a max of 4 never used the room, and the
  button dropped for nothing (Andy's review). The summary is two lines, with no rule between them. The fields of
  a type with several are indented 12px in place of 32, which keeps their ticks apart at 320px.
- **In the Staging Preview each document's bar goes under its title, starting where the title does,** clear of
  its icon (Andy's review: at the row's edge it read as the icon's). The list keeps its height, so about three
  documents show at once in place of five (Andy). Beside the bar, a title had no room at all at 320px.
- **In Tagged drafts the "unpublished edits" pill goes under the title.** Publish and Open release stay at the
  right when they're on a line of their own.
- **A run's progress** has its count under its title. The dialog's footer draws the same bar, and stays as it
  was until its own piece.

### D107. The field's dialog in a narrow pane (2026-12-26)

The last of the survey's pieces. The dialog turns narrow in a pane, or on a phone's screen, under 450px, at a
threshold of its own, `AUTO_TAG_NARROW_DIALOG_WIDTH`. It measures itself: on a wide screen Studio draws it in its
pane, and on a small one in the window.

- **A match's chip goes under its concept's name** (Andy's choice, over shortening the chips' words). Beside it, a
  third-level name was one letter long at 320px. Only a row with a chip is taller.
- **The "top concept" badge comes off,** since the name's bold says as much. A screen reader still hears it.
- **The footer's button goes under its line,** at the right. Beside it the line broke into as many as nine. A
  search's count goes under its title, as in the panel (D106).

**Followed, not asked:**

- **Only a field with AutoTag on.** Its chips and its action's slot are what the dialog has no room for, so any other
  field's dialog, already released, is as it was.
- **Never the Move dialog,** which draws the same rows, and takes its narrow pane from the Tree View.

**Checked against the branch before D104,** by the place of every text, icon and control on fake data: nothing
moved in the Tree View, Stats or the Move dialog at 320 and 900px, nor in AutoTag's panel or the field's dialog
at their wide layouts.

### D110. A minimum under every matches option: tried, and set aside (2026-12-26)

**Settled for now (Andy, #318): the three matches options stay as D31 and D46 have them.** The minimum applies under
All matches alone, and is off under the other two. All matches, min 1 is the default. #318 was built, core and panel,
and taken out again before it was pushed. The code is
on a local branch, `claude/318-minimum-under-strong`.

**What was tried:** the minimum under every option, Strong matches with a minimum of 1 as the default, and two options
in the panel, since All matches then gave the same tags as Strong and good matches.

**Why it was set aside:** using it, Andy found it hid too much for a casual user to decode. What a field got came from
two controls working together, neither saying so. With three options, each says what it does.

**What it would gain,** on the six demo packages' stored scores, no searches. Precision, recall, in percent:

| | Travel | Shop | University | Human Past | Health | Museum |
|---|---|---|---|---|---|---|
| **Kept: All matches, min 1** | 48, 66 | 39, 71 | 63, 57 | 50, 51 | 90, 52 | 21, 45 |
| Tried: Strong matches, min 1 | 66, 60 | 47, 61 | 72, 50 | 65, 39 | 93, 49 | 39, 40 |

**To come back to** once others have used it. If it does come back:

- **An option's name could carry the minimum,** as in "Strong matches, at least one per field", so that no one has to
  work out two controls.
- **Settings already saved on a scheme** need care: a minimum saved under Strong matches does nothing now, and would
  start to.
- **"Next best" can mislead** under Strong matches, where the tag there for the minimum is often the field's best: 334
  of the 574 on the demo packages scored as good matches.

### D111. A document's matches rank by its best section (2026-12-26)

**Decided (Andy, #319).** It amends D96, and one of D98's "Followed, not asked".

- **A concept scores its best section, not the mean of its best two** (`rankConcepts`). The mean pulls down a
  concept that one section is about. Find matches, the concepts Rank matches searches, and a refresh's shortlist
  all follow it.
- **"Needs review" covers the first or second match Find showed,** even where nothing stood out, as in a scheme of
  under 10 concepts. D98 had left that one out, so it could vanish after ranking without a word.
- **`MATCH_SPREAD` stays at 1.5.** It was tuned for the mean of two, and could be measured again.

**The research chose the mean of two** for reproducing v5's tags on 72 of 73 documents with a shortlist of 20,
against 69. Two things have changed. The plugin's shortlist is 15, where the two tied at 68. And v5's tags were made
from the concept's side, which misses the same single sections.

**Measured through this code, no new searches:** 90 documents picked at random from three demo packages, whose 213
searches are saved in each package's `results/document-side-random.json`. 136 fields.

| | Before | Now |
|---|---|---|
| Intended concepts that Find matches shows | 69% | 74% |
| Shown concepts that were intended | 48% | 50% |
| Intended concepts among the 8 Rank matches takes | 86% | 89% |
| Intended concepts among a refresh's 15 | 93% | 94% |
| Best match that vanishes after ranking | 5 of 136 | 0 of 136 |
| "Needs review" marks, and how many were intended | 58, 55% | 78, 56% |

**More is marked for review,** nearly all of it from the new ranking: a concept one section is about now comes
first or second in the text, and can still score low against the whole document. About the same share are worth it.
And a field with no strong or good match now always has one mark, its best, even in a branch the document isn't
about.

**Costs no more searches,** and a document with one section ranks as before.

**Limits:** one model wrote all 90 documents. Ranking was read from the scheme's saved scores, not from new Rank
matches runs, and a concept outside a document's best 12 counts as below Good.

### D112. Precision levels that give the same tags: a message tried, and set aside (2026-12-26)

**Settled (Andy, #320): Tune doesn't say when Precision levels give the same tags.** A line under Precision was built
and taken out again before it was pushed.

- **Other controls stop making a difference too,** past some point, such as the max. Saying so for one makes its
  absence on the others look like an oversight.
- **The display stays as simple as possible.**

**What it would have said, still true:** in all six demo taxonomies of 22 concepts or fewer, Acceptable and Permissive
give the same tags, and in the one with the fewest, 11, all four levels do. There the strong floor sets the threshold,
not the level (D41). The floors stay, since they keep out chance matches.

### D113 to D116. Review pass 1: what authors do while AutoTag works (2026-12-26)

The first pass of the review before the beta covered saved data, writes and options, and found five ways to lose or
misreport someone's work. Andy asked for them to be fixed. None changes matching or scores.

**D113. Publish leaves a draft that's out of date.** AutoTag's draft holds its document as it was when it was tagged.
Publish guarded the draft's revision (D55) but not the published document's, so one changed since by a release, a
script or a sync was put back as it was. The record already held the published revision (D92). Publish now sends it as
`ifPublishedRevisionId`, and reads the published versions first, so it can say which drafts are out of date.

**D114. Drafts are checked just before they're discarded or published.** All were read once, then up to 1,000 requests
sent, so an edit made meanwhile went with its draft. The Actions API has no revision guard for a discard, or for an
edit. So drafts go ten at a time (`WRITE_GROUP`), read and then sent. **An edit in the second or so between can still be
lost.**

- A read that fails partway stops there. The rest stay listed, and the toast says how many weren't tried.
- When only the record couldn't be saved, it said "Nothing was changed" after discarding or publishing. It now says
  what it did, and that the list may be out of date.

**D115. Staging keeps what authors changed since the plan.** The panel plans when it opens, and a round read its
documents once and could take minutes. Each ten documents, with their pins and blocks, are now read just before
they're written (`core/autoTag/changedSince`).

- **Merged where it can be:** a tag added to an array since is kept beside AutoTag's.
- **Skipped, field by field, where it can't:** a single reference chosen since; an array that would go past the
  field's own maximum; a tag pinned since that the plan takes out; a concept blocked since that it adds.
- **Any other change isn't a reason to skip.** Skipping whatever had changed at all was considered. It would leave out
  documents whose change does no harm, and, with the panel in the published view, any whose draft has other tags.
- **The tag count can pass the panel's max** when an author has added tags since, but never the field's own.
- Staging to drafts and to a release now share one loop, and a group is one more read for every ten writes.

**D116. Drafts are recorded as they're written.** The record that Publish and Discard work from (D55) was saved once a
whole batch had been staged, so a tab that closed or crashed partway left up to 1,000 drafts AutoTag knew nothing
about. Now it's saved after every ten. At most the last ten can go unrecorded.

**Checked:** each new test was seen to fail against the old code. The query staging now sends was run through GROQ's
own JavaScript engine. **Not checked:** any of it against a real dataset, and staging to a release in a real Studio at
all (D90).

### D117 to D122. Review pass 2: matching and search costs (2026-12-27)

The second pass of the review covered matching and what it spends. **What held:** over 200 random schemes no run spent
more than it quoted, or left anything to pay for again; and 60 runs stopped at random points ended with the same
matches as one that wasn't. Andy asked for the six problems it found to be fixed.

**D117. Matches are measured against the published concept.** Every score is measured against the concept's score for
its own text (D12). D73 made that text the published concept's, and meant the score to be too. But the search ran in the
panel's perspective, where `_id == $self` is the concept's draft, and D96 found that the drafts view scores a draft on
its own text. An unpublished rewrite lowers that score and raises every match: with a floor of 4.9, a raw 6.5 is 0.33
against 9.7 and 0.52 against 8. Now `useForwardSearch` looks up the version of each document the view shows
(`_originalId`), and searches those and the published concept under `raw`, which D96 found scores the same. It costs no
more searches. A run's chunk searches read published concepts too. **Scores saved while a concept had a draft stay
until it's searched again.** Not measured against a real concept with a draft.

**D118. Documents with no text are left out.** With nothing to embed, one was never scored, so it stayed new, and
Refresh stayed recommended. One blank article in a scheme of 36 concepts cost 36 searches at every refresh, and ruled
out the cheaper path for the rest: one edited article cost 36, not 16. Having no text means no chunks, and no words or
numbers in what the projection gives, or in the whole document less its system and tag fields.

**D119. A narrower concept replaces a broader tag with no score.** AutoTag never scores a top concept that only groups
others (D11), and keeps a tag it has no score for (D13). So a grouping concept tagged by hand kept its narrower concepts
out, and removed those there already. **Decided (Andy):** the narrower concept wins, as it does elsewhere; pin the
grouping tag to keep it. The other choice was to keep both.

- **The same goes for a broader tag added by hand** since the last run, which has no score yet.
- **Found with it:** a broader tag was dropped for a narrower one that then lost its own place, and a weaker tag could
  take the room. Rare: it takes a field that already holds both.

**D120. Sanity's escapes, and saying when matches aren't saved.** Rank matches compares a document's text with what
Sanity embedded, and saves nothing when they differ (D96). Only `&#39;` had been seen, and `&quot;` was a guess. **One
search, with Andy's go-ahead** (`evidence/embedded-quotes.json`): Sanity writes `"` as `&#34;`, and `&` as `&amp;`. So
a document with a quotation mark always looked edited: it waited a minute, ranked, and never saved. Half of the health
package's articles have one. Any numbered escape is read now. When the texts really differ, the footer says the matches
weren't saved. It said they were up to date.

**D121. Concepts with no text are left out.** Only an import or an API write can publish one. Its search had nothing to
query with, and failed the run after others had been paid for.

**D122. Stored scores are indexed.** Rebuilding matches looked through a concept's scores for every document. At 250
concepts and 5,000 documents it took 2.8 seconds, and takes 0.1. At 1,000 documents it was already quick.

**Left as they are,** both small:

- **Deleted documents' scores stay in the records,** and count in a document's own Strong and Good thresholds, though not
  the panel's.
- **A refresh within about a minute of an edit** can score the old text and call it current. A document's own input
  waits for this (D96).

### D123 to D127. Review pass 3: the panel over time (2026-12-27)

The third pass of the review covered the run holder, the hooks and the field inputs. Each problem was reproduced before
it was fixed, and Andy asked for all five, and the redraw, to be.

**D123. A plan is checked again when it's started.** A plan is made as the panel opens (D33), and Refresh sent it however
old it was. When someone else had refreshed the scheme since, it paid for every search again, and its last write put the
records back over scores saved in between. Refresh now makes the plan again first, with ordinary reads, unless it's
under ten seconds old (`PLAN_FRESH_MS`).

- **Nothing left to search:** nothing is spent, a toast says so, and the status is read again.
- **The same cost or less:** it goes ahead with the plan as it is now.
- **More than the user was told** (Andy): it waits, the card says what it would have cost, and choosing Refresh again
  goes ahead.
- **Still possible:** two people who press Refresh at once both pay. Nothing in the dataset says a run is going on.

**D124. A plan belongs to its perspective.** Studio doesn't remount the pane when the perspective changes, and the panel's
plan didn't follow it. It went on showing, refreshing and staging the view it was opened in, beside a status read in the
new one.

**D125. Changing what's staged takes the turn, and says so.** Publishing, discarding and putting back drafts already held
the one turn schemes share (D33), but only `runs` said who had it. So Refresh and Stage did nothing and said nothing, and
leaving the page didn't ask. A panel that opened on a draft to put back (D92) had its plan turned away, and never made
another. The holder now says who has the turn, whatever for.

**D126. A read that fails is said above the panel.** It took the panel's place, Cancel included, and nothing read it again
until the scheme was reopened. A plan that couldn't be made has Try again too.

**D127. Fields ask only whether AutoTag is on.** `DocumentWatch` is a component of its own so that the field around it
isn't drawn again at each keystroke. But the field read the whole holder, to see whether there was one.

**Left as they are,** both small:

- **A pin can outlive its tag.** It's cleared as the tag comes off only once the field's dialog has been opened in that
  session. Take a pinned tag off without opening it, add it back later, and it's pinned again.
- **A field's dialog reads every score in the scheme,** for each document's best (D92): about 2 MB at 1,000 documents.

### D128 to D131. Review pass 4: the panel's UI and wording (2026-12-27)

The last pass of the review read the panel's components and all of its wording, and looked at the real panel in a browser,
on fake data, in light and dark at 640 and 340px. Andy asked for everything it found to be fixed.

**D128. Long lists are drawn a few rows at a time** (`useRowsInView`). The Staging Preview drew every document. With 1,095
it took 1.7 seconds to open, and 0.8 for each change in Tune while it was open, before Studio's own live preview for each
row. "Show all" in Tagged drafts did the same, up to 1,000. Now 50 rows are drawn, and 50 more as the end comes within
400px. No library: the rows' heights differ, and nothing needs the ones already passed taken away.

**D129. Publishing and discarding say how far they've got.** A batch goes one document at a time, and only turned its
buttons off. The count is of every document in the batch, those left alone included, and goes up in tens (D114). Beside
the buttons, as staging has it, it pushed Publish onto a line of its own.

**D130. Two panels on a page keep to themselves.** Radios that share a name are one choice to a browser, so with two
schemes open side by side the first showed no Precision and no Existing tags. Only the display was wrong. And Publish,
Discard and Clear go once they've done their work, which left the keyboard at the top of the page.

**D131. One name for what's billed, and one way to write a count** (`core/autoTag/count`). Sanity's plans count semantic
searches. The panel's cost card had Figma's "Semantic Search Embedding Queries", the dialog "embeddings search queries",
and the tiles, toasts, progress, cap and docs "searches". **Decided (Andy):** searches. Figma needs the change too. With
it: the first-run card names what's matched on (D103), and clearing a release says it deletes what others staged there.

### D132. A press shows at once, and progress is beside its button (2026-12-27)

From Andy's check in the Studio. **Create draft documents** did nothing for about a second: three requests went by before
the panel heard that staging had started. Now it says "Writing 0 of 10…" and goes off on the press. Staging to a release
does the same.

**Publish** showed "Publishing 0 of 10…" on the button until the end: D129 counted groups of ten, so a batch of ten never
moved. It now counts each document. **Decided (Andy):** the message goes beside the button, as Create's does, one pattern
for buttons pressed one after the other. It takes the room between Discard and Publish, on two lines where that's short,
so neither button moves. The button keeps the count it was pressed with.

All of them stay off until the status has been read again and shows the result. Create came back on for a moment, after
its last draft and before Tagged drafts took its place, over a batch already staged.

### D133. Saved records say which format they're in (2026-12-27)

The first beta puts AutoTag's records in other people's datasets, where they outlive the version that wrote them. Every
record is now created with `format: 1` (`RECORD_FORMAT` in `records.ts`), so a later version can tell what it's reading
and convert it, or leave it out. Nothing reads it yet. Records already in the test datasets don't have it: they count as
format 1, and aren't rewritten to say so.

Raise it for a change that would be read wrongly, not for a new field that may be absent. **An older version doesn't check
it,** so a change it would damage by writing to needs a new record id or type as well.

### D134. Staging to a release, tried live (2026-12-27)

**Checked on `autotag`, with Andy's go-ahead, no search.** The project has no Content Releases, so `contentReleases` was
added to the `/features` answer in one browser page. Studio and the panel then both offered releases. The panel created
one, staged 10 of Human Past's documents, found it again after a reload, and cleared it. The versions were right, Studio's
Releases tool listed them, and afterward all 11 drafts and everything published were as before. It took about 1.2 seconds
a document: 1,000 would take around 20 minutes, on a sample of one.

**Not covered:** a plan that has Content Releases, its limit on active releases, and roles that can't create them.

It found three things, all fixed:

- **A document is staged from its draft** (D27), so whatever else is in the draft goes into the release. The plan for
  staging said to tell the user, and nothing did. A post went in with an unpublished title. Now a caution above the
  button counts them: "2 of these documents have unpublished edits. Those edits will be included in the release." The
  batch's drafts are watched, so an edit in the next pane counts at once.
- **Clear** took over four seconds with nothing said, then came back on for a moment once the release was gone. D132
  covered the other buttons and left this one out.
- **Open release** was a plain link, which loaded the whole Studio again. It goes through Studio's router now, and a click
  for a new tab is still the browser's.

## 4. A short plan of pieces after the first

This follows the phases in `auto-tag-direction.md`. The one change: its phase 1 is split, so the
golden test (piece 1) lands before the existing-tag rules (piece 3), which need D10 settled.

| Phase | Piece | Depends on | Searches |
|---|---|---|---|
| 0 | **2. Remove the old suggestions** (`feat!:`) | D8 | 0 |
| 0 | Stream issue and sub-issues; push the branch (yours) | D9 | 0 |
| 0 | The dev corpus and projection | D1, your go-ahead for the dataset writes | 0 |
| 1 | **3. Existing tags:** sticky and excluded marks, field limit, the two run options, top concepts | D10, D11, D13 | 0 |
| 1 | **4. Calibration and tiers:** floor and percentile bands from a matrix, strength tiers | D6, D12, D14 | 0 |
| 1 | **5. The chunker** for Portable Text (heading seams, paragraph splits, packing, ≤ 2,000 characters), shortlist ranking (the mean of the best two chunks), the over-query rule | D15 | 0 |
| 2 | **6. The record type:** gating, ids, fingerprints | D3 | 0 |
| 2 | **7. Readiness:** the settings read, evaluating the projection, the schema walk through the filter helpers, `Rule.max`, all measured in dev | D2, D4, D5 | 1–2 |
| 2 | **8. Port members:** the forward query, the chunk query, reading and writing records, each checked with `explain=true` | D3 | one pass ≈ one per concept, stated first |
| 3 | **Scenario 2**, after your UI design: the panel with readiness and the estimate; the pass (query, calibrate, write records); staging (the plan and the Release writer, then the review screen) | D7 | per pass, stated first |
| 4 | **Scenario 1**, after its design: the dialog's controls, strength chips, sticky tags | Scenario 2's calibration | per document, stated first |
| 5 | **Scenario 3** | | 1 per concept |
| 6 | Validation on the dev corpus, user docs, an ADR | | |
