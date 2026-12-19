# The scheme panel: a brief for its design

*Written 2026-12-08, after #215, as input to Andy's UI design for Scenario 2's panel on the
scheme document. It lists what the panel can offer, show and do, from what is built and decided
so far. Each item is marked **built**, **decided** (agreed, not built) or **open** (for the
design). The decisions it cites are in `session-1-decisions.md`.*

## Two facts that shape the panel

- **Cost depends on the number of concepts, not documents.** A full pass is one search per
  candidate concept, whether it covers 10 documents or 10,000. Later runs spend only on what
  changed: concepts whose text was edited, and new or edited documents. A run with nothing
  changed costs nothing.
- **Calibration isn't a separate step.** It comes from a full pass's scores, so the first run
  always calibrates, and "recalibrate" turns a later run into a full pass. A checkbox below the
  run button fits. Records are written either way (D24), so "calibrate only" is simply a run
  that isn't staged.

## 1. What the panel offers

**Built** (`useSchemeRun` takes these):

- **Fields to tag, by document type.** The schema walk finds every field bound to this scheme,
  with Auto Tag on and not always read-only. Fields with Auto Tag off are found too, so the panel
  can say why they aren't offered.
- **Recalibrate.** This means something only once a calibration exists. Turning it on raises the
  estimate to a full pass.
- **Existing tags:**
  - *Re-evaluate*, the default: tags that aren't sticky can be bumped by stronger matches, or
    replaced by a narrower concept.
  - *Keep all*: existing tags stay, and new tags fill free room only.
- **Matches** moved to staging (D26): the user applies strong matches or all matches after the
  run, each with its own counts.

**Decided, not built:**

- **Where to stage:** a Release (a new one with a title, or an existing one) first, then the
  review screen (D7).
- **No which-documents filter in v1 (D27).** Applying stages every document the chosen option
  changes; the review-by-document screen gives per-document control.

**Open:**

- **Per-scheme rules.** The scheme record has a slot for rule overrides (D4, D15). Whether the
  panel edits them, and which ones, isn't decided.
- **Matches moved to after the run (D26).** The existing-tags choice could follow, for the same
  reason: it changes only selection, so its effect (tags removed) could be shown at staging too.

## 2. Where each option is set

**a) The field's input component:** nothing for Auto Tag. D4 put field options in the filter
helper, because the panel finds fields by walking the schema and can't see props passed to a
component. The panel does read three things from each field's schema:

- whether it's an array or a single reference;
- `Rule.max`, the field's limit. A single reference is 1. With no readable max, the limit is the
  bands' total slots, and the panel says so (D5).
- `readOnly`: always-read-only fields are left out; a function is decided per document.

**b) The filter helper:** `schemeFilter` / `branchFilter({schemeId, branchId, expanded,
browseOnly, autoTag})`

- `autoTag: true` turns Auto Tag on for the field, when the plugin option is on too.
- `autoTag: {contentFields: ['summary', 'body']}` names the fields chunked for the shortlist. The
  default is `['body']`.
- Content fields feed only the cheap way of scoring new or edited documents. A full pass scores
  what the dataset's embeddings projection embeds.

**c) The plugin:** `taxonomyManager({autoTag: true | {rules, searchCap}})`

| Option | Default | Notes |
|---|---|---|
| `rules.bands` | `{count 3, min 0.45, share 0.15}`, `{count 3, min 0.54, share 0.05}` | Calibration replaces the minimums; the shares are its targets |
| `rules.minimum` | 1 | Tags a field gets even with no band match |
| `rules.specificity` | `narrower-wins` | or `off` |
| `rules.topConcepts` | `leaves` | `never`, `always` |
| `rules.shortlistSize` | 15 | |
| `searchCap` | 1,000 (100 until D64) | The most searches one run may spend |

**d) Outside the plugin:**

- **The dataset's embeddings settings** (on or off, and the projection) are set in Sanity's
  project settings. Auto Tag reads them and never writes them.
- **The scheme's rule overrides** are stored data in the scheme record, not configuration.

## 3. What the panel can show

**From the `skosConceptSchemeAutoTag` record:**

- **Calibration status:** not calibrated yet (the next run is a full pass), or calibrated on a
  date.
- **The floor, and each band's minimum** with the share of pairs that clear it. On the dev corpus,
  for example: floor 4.8; band 1 at 0.36, clearing 16.1%; band 2 at 0.43, clearing 5.1%.
- **What the calibration came from:** how many pairs, documents and concepts. It's flagged
  **thin** under 20 documents, and the panel warns (D14).
- **Any rule overrides** for this scheme.
- **After a recalibration:** how far the held values had drifted, beside the new ones.

**Readiness** (built, pure; the settings and coverage reads are in the port):

- **Blocks a run:** embeddings off, updating or in error; no field to tag.
- **Warnings:**
  - the settings can't be read, because the user's role can't see them (the run goes ahead, D2);
  - there's no projection;
  - concepts aren't projected, or their coverage can't be checked;
  - per type: a type the projection leaves out is embedded whole (D19).
- **Concepts whose text will cost them results:** no definition, no example, or text too long.
  They are listed and never block.

**The plan, free before spending:**

- **Mode:** a full pass, changes only, or nothing to do.
- **The estimate, an upper bound,** against the cap.
- **What changed:** which concepts' text, and how many documents are new or edited.
- **Over the cap, the run is refused, and the reason should name the lever.** For a full pass,
  only raising `searchCap` helps. For a changes-only run, tagging fewer types can also help.
- **The perspective being read:** drafts, or a release.

**During and after a run:**

- **Progress:** searches spent against the estimate. On the shortlist path the estimate tightens
  partway.
- **Per document and field:**
  - tags added and kept, each with its tier. Only tags that clear a band get Strong or Good.
  - tags removed, and why: the field was full, or a narrower concept or a sticky tag took the
    place (naming it).
  - fields already over their limit.
- **Concepts skipped:** no self-match (most likely not embedded yet), or not above the floor.
- **Searches spent** on a cancel or failure, and an error if the records couldn't be written.
- **A summary,** derivable and not built: documents changed, tags added and removed, concepts
  that tagged nothing, documents left with only their minimum tag.
- **From the concept records:** each document and field's sticky and excluded marks, for review,
  and when each concept was last scored.

**For a Scheme Health panel later** (Andy, 2026-12-08): the run's summary and its data are good
inputs. Concepts that tagged nothing, concepts skipped, concepts whose text costs them results,
documents left on their minimum tag, and the calibration's drift all say something about the
scheme, not just the run. D21 already pointed there: Funerary Practices missed all three of its
burial articles, the kind of concept whose text needs work.

## 4. What the user can do

**Built** (in the hook):

- **Prepare** is free: it reads and plans. It could run on its own as the choices change, so the
  estimate is always live.
- **Run** spends, within the cap only.
- **Cancel** stops between searches and writes nothing.
- **Recalibrate** is a choice that changes the run, not an action of its own.

**Decided, not built:**

- **Stage to a Release,** new with a title or an existing one. A document with a draft is seeded
  from the draft. A document already in the release has its version there edited, not created
  twice.
- **The review screen:** accept a proposal (it writes the draft), reject one (it records an
  exclusion), and open the document in the pane beside the panel.
- **Mark a tag sticky, or exclude a proposed term,** per document and field, each undone with one
  click (D13). The pure layer is built.
- **Apply strong matches, or all matches** (D6, D26).

**Not planned yet, but might be wanted:**

- **Editing the scheme's rules.**
- **Clearing the calibration or the records.** Today that takes Vision, since the record types
  aren't registered (D17).
- **Where the panel lives.** A third view on the scheme document, beside Tree View and Stats,
  seems natural.

## 5. Leaving mid-run (decided, D25)

**Decided (Andy, 2026-12-08): a run keeps going while the user moves around Studio, and leaving
the page warns first.** The design needs a place to show a run in progress.

**As #214 built it, leaving the panel cancels the run.** `useSchemeRun` aborts when it unmounts, so
nothing is written (D24). Any way the panel leaves the screen does this: switching to another
view on the scheme, closing the pane, opening another tool, or leaving the Studio. The searches
already sent are spent.

**What can be warned about** (checked in Studio 6.20, 2026-12-08):

- **Leaving the page** (closing the tab, reloading, going to another site): yes. The browser's
  `beforeunload` event shows its own "Leave site?" dialog while a run is going. Browsers no
  longer show custom text there.
- **Moving within Studio:** no. Studio's router is client-side, so `beforeunload` never fires,
  and Studio offers no hook to intercept or block navigation; it uses `beforeunload` itself only
  to disconnect presence. Intercepting its links or its history calls would be fragile and could
  break Studio.

**So the run will be held above the view,** in a component the plugin mounts around the Studio
(`studio.components.layout` or `provider`, both in Studio 6.20's plugin API), and the panel will
show whatever run is in progress. Moving around Studio won't cancel anything. Coming back to the
panel will show its progress, and a toast will say when it finished, with its records already
written (D24). Only leaving the page will end it, and the browser's dialog warns first.

## 6. Design direction (Andy, 2026-12-08)

> **Superseded 2026-12-10 by D30** (`session-1-decisions.md`): an ordered three-step workflow,
> redesigned in Figma ("Auto Tag — Subjects First Run"). What follows is kept as the history of
> how the layout got there.

In the design file, on the Plugin page: **B1 · Ready**, **B2 · Running** and **B3 · First run**.
Layout A (a guided form) gave B two of its blocks.

- **Status first.** Three tiles: Calibration, Concepts and Documents. Each has an info icon that
  opens a popover with a longer explanation and a link to the docs site, which opens in a new
  window. The Auto Tag pages on the docs site are needed for those links (phase 6).
- **The run card** holds A's blocks, because a less-used feature wants to be as explicit as it
  can:
  - **The fields list,** with A's heading and description. Each row is a type, with its field,
    limit and document count. Several fields on one type would each get a row.
    - A type the projection leaves out gets a caution line.
    - A field with Auto Tag off is disabled, with a line saying how to turn it on.
    - A type the user unchecks keeps its count, and needs no line.
  - **The existing-tags choice,** A's two radios, made before the run.
  - **The footer:** what changed since the last run, the cost against the cap, Recalibrate, and
    the run button, labeled for a first run or a later one. While a run is going, the footer
    becomes its progress, with Cancel and the note that leaving the view doesn't stop it (D25).
- **The last run's results, right under the tiles** (Andy, 2026-12-08), not below the run
  card: they aren't downstream of pressing the run button. They show the tier counts, then two
  apply cards, one each for strong matches and all matches, with their own counts (D26). Then
  links to the concepts that matched nothing and the documents left on their minimum tag, and a
  way to review by document.

The order is a start. Andy expects to rearrange it once the panel can be clicked through a few
times, so the interaction follows the content and the actions.

**The copy lives in Figma** (Andy, 2026-12-08): labels, descriptions, warnings and the popovers'
text are approved there and fine-tuned in one place. This brief records structure and behavior,
not wording.

**What the build needs that it doesn't have yet:**

- a document count per type (an ordinary count query, no search);
- each concept's text notes, counted;
- the run outcome assembled once per matches option (D26);
- the docs pages the popovers link to.
