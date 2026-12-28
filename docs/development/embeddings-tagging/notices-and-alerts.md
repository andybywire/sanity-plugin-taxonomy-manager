# AutoTag notices and alerts

*Started 2026-12-18. Every message AutoTag can show, with its severity, where it shows, its title
and text, and why it exists. Use it to stock Figma with messages to vet, and to tune their wording.*

**Where wording lives.** Figma is the source of truth for the panel's copy, with one exception:
the wording of notices and alerts lives here while it settles, since it will change a lot at
first. Figma shows them in context. When wording changes in either place, change it here too, and
in the code when the message is already in the panel.

## How to read an entry

Each entry's heading gives its **code**, its **severity** and its **type**: where it shows.

- **Code:** the engine's identifier, where it has one, such as a readiness warning or a field
  warning. Toasts and panel messages with no code are named in plain words.
- **Placeholders** are in braces: `{n}`, `{type}`, `{field}`.
- **Status:**
  - *In the panel:* the copy is in the code today, quoted exactly.
  - *Engine only:* the engine raises it, and the panel doesn't show it yet. The copy is a draft.
  - *Planned:* decided, not built yet. The copy is a draft.

### Severity

| Severity | Means | Today's nearest look |
|---|---|---|
| **Notice** | Information. Nothing is wrong, or nothing needs doing now | `AutoTagMessage` `info` or `off`; a toast's `info` or `success` |
| **Caution** | Results may be weaker, or something needs checking. The user can go on | `AutoTagMessage` `caution`; a toast's `warning` |
| **Warning** | Results will be wrong or missing, or work wasn't saved, unless the user acts | a toast's `warning`. The panel has no warning look of its own yet |
| **Error** | Something stopped, or failed | a toast's `error`. The panel has no error look of its own yet |

The severities are first guesses, for Andy to settle.

### Types

- **Inline:** an `AutoTagMessage` box in the panel, below what it's about.
- **Tooltip:** a label underlined with dots, with the message on hover: information with nothing to
  act on (#308, D97).
- **Details:** a status icon, or one of Match's whole tiles, that opens a box by it on a click (#308,
  D97): a warning, an error, or anything that links to the docs. It can hold several messages.
- **Toast:** Studio's toast, after an action.
- **Card:** a box with an action, such as the refresh cost card (D46).
- **Modal:** a dialog that asks before acting.

## Index

| Code | Severity | Type | Status |
|---|---|---|---|
| `embeddings-off` | Error | Inline | In the panel |
| `embeddings-updating` | Caution | Inline | In the panel |
| `embeddings-error` | Error | Inline | In the panel |
| `no-fields` | Caution | Inline | In the panel |
| `types-not-projected` | Error | Inline | In the panel |
| `settings-unknown` | Caution | Inline | In the panel, as a setup tooltip |
| `no-projection` | Caution | Inline | In the panel, as a setup tooltip |
| `concepts-not-projected` | Error | Details | In the panel, Concepts tile |
| `concepts-coverage-unknown` | Caution | Details | In the panel, Concepts tile |
| `unprojected` (a type) | Caution | Details | In the panel, Tag's status icon |
| `unknown` (a type's coverage) | Notice | Tooltip | In the panel, Tag's document count |
| `tags-embedded` | Warning | Details | In the panel, Tag's status icon |
| `branch-missing` | Warning | Details | In the panel, Tag's status icon |
| `branch-empty` | Warning | Details | In the panel, Tag's status icon |
| AutoTag disabled | Notice | Details | In the panel, Tag's status icon |
| Read-only field | Notice | Details | In the panel, Tag's status icon |
| Publishes on edit | Notice | Details | In the panel, Tag's status icon, can't be tagged under drafts |
| `no-definition`, `no-example`, `too-long` | Caution | Details | Counted in the setup's tooltips and the Concepts tile |
| Setup checklist | Notice | Tooltip | In the panel, Configuration |
| Configuration prompt copied, or not | Notice, or Error | Toast | In the panel |
| Waiting for the first run | Notice | Card | In the panel, Tune and Tag |
| Staging Preview | Notice | Inline | In the panel |
| Changes since last matching run | Notice | Inline | Replaced by New since, and Edited since, the last refresh |
| Refresh recommended, on a tile | Notice | Details | In the panel, Documents and Concepts tiles |
| New since the last refresh | Caution | Details | In the panel, Tag's status icon |
| Edited since the last refresh | Notice | Tooltip | In the panel, Tag's document count |
| First run's cost | Notice | Card | In the panel |
| Refresh advised, with its cost | Notice | Card | In the panel |
| Recalibration asked for, with its cost | Notice | Card | In the panel |
| Matches up to date | Notice | Tooltip | In the panel |
| Recalibrate scheme's help | Notice | Tooltip | In the panel |
| Match tiles | Notice | Details | In the panel |
| Only published concepts are evaluated | Caution | Details, then Modal | In the panel |
| Over the search cap | Error | Card | In the panel, Match |
| AutoTag is working on another scheme | Notice | Inline | In the panel |
| AutoTag is updating this scheme's staged documents | Notice | Inline | In the panel, drafted |
| The cost has gone up | Notice | Card | In the panel, drafted |
| Nothing left to refresh | Notice | Toast | In the panel, drafted |
| Couldn't work out this run | Caution | Inline | In the panel |
| The last run failed | Caution | Inline | In the panel |
| `thin` | Caution | Details | In the panel, Calibration tile |
| `model` | Warning | Details | In the panel, Calibration tile |
| Tune's help | Notice | Tooltip | In the panel |
| Needs review | Caution | Tooltip | In the dialog |
| A match's strength | Notice | Tooltip | In the dialog |
| Pinned, and blocked | Notice | Tooltip | In the dialog |
| A mark not saved | Error | Toast | In the dialog, drafted |
| Tags not weighed | Notice | Tooltip | Engine only |
| Concepts skipped | Caution | Details | In the panel, Concepts tile |
| Documents not scored | Caution | Details | In the panel, Documents tile |
| Documents with no text | Notice | Details | In the panel, Documents tile, drafted |
| A long refresh ahead | Notice | Card | In the panel |
| Refresh in progress | Notice | Inline | In the panel |
| Leaving mid-refresh | Warning | Browser dialog | In the panel |
| Run finished | Notice | Toast | In the panel |
| Run finished, scores not saved | Warning | Toast | In the panel |
| Run finished, not all scores saved | Warning | Toast | In the panel |
| Run canceled | Notice | Toast | In the panel |
| Run failed | Error | Toast | In the panel |
| Status unreadable | Error | Inline | In the panel |
| Still checking for Content Releases | Notice | Toast | In the panel |
| Last round waiting | Caution | Toast | In the panel |
| Already staged | Caution | Toast | In the panel |
| Couldn't stage | Error | Toast | In the panel |
| Nothing to stage | Notice | Toast | In the panel |
| Staging stopped | Warning | Toast | In the panel |
| Partly staged | Warning | Toast | In the panel |
| Written to drafts, no undo | Warning | Toast | In the panel |
| Written to drafts | Notice | Toast | In the panel |
| Staged | Notice | Toast | In the panel |
| Tagged drafts | Notice | Inline | In the panel |
| Drafts with unpublished edits | Notice | Inline | In the panel |
| Discard the drafts | Caution | Modal | In the panel |
| A staged release | Notice | Inline | In the panel |
| Clear the staged release | Caution | Modal | In the panel |
| Drafts undone, published or cleared | Notice | Toast | In the panel |
| AutoTag's tags restored | Notice | Toast | In the panel |
| Couldn't undo or publish | Error | Toast | In the panel |
| Release can't be cleared here | Caution | Toast | In the panel |
| Staged documents cleared | Notice | Toast | In the panel |
| Release archived, not deleted | Warning | Toast | In the panel |
| Couldn't clear | Error | Toast | In the panel |
| A document's search cost | Notice | Inline | In the dialog |
| A document's matches to refresh | Notice | Inline | In the dialog |
| A document's search, uncalibrated | Caution | Inline | In the dialog |
| A document's search in progress | Notice | Inline | In the dialog |
| A document's matches up to date | Notice | Inline | In the dialog |
| No match for this field | Notice | Inline | In the dialog |
| A document's search not available | Error | Inline | In the dialog |
| A document with no text | Notice | Inline | In the dialog |
| A field with no concepts | Notice | Inline | In the dialog |
| A document's search failed | Error | Inline, then details | In the dialog |
| A document's matches not saved, by role | Warning | Inline, then details | In the dialog |
| A document's matches not saved, for now | Warning | Inline, then details | In the dialog |
| A document's matches not saved, of an earlier version | Warning | Inline, then details | In the dialog, drafted |
| Why a search isn't available | Error | Details | In the dialog |

## Readiness: what stops a run

Raised by `readinessReport` (`core/autoTag/readiness`) as `problems`. Any one stops a run.
They're read with the panel's status: when it opens, after each run, and, while one of those the
embeddings settings decide stands, whenever the browser tab regains focus (D75). So a message
clears once the user fixes its cause with the CLI and comes back, with no Studio reload.

### `embeddings-off` · Error · Inline

- **Title:** Embeddings are off for this dataset
- **Text:** AutoTag matches with the dataset's embeddings. Turn embeddings on for this dataset in
  the project's settings, then come back.
- **Purpose:** No search can run without an embeddings index.
- **Status:** In the panel, in Match (#285, #308), with a caution's look:
  the panel has no error look yet. The setup checklist leaves "Enable dataset document
  embeddings" to do, with this text in its tooltip.

### `embeddings-updating` · Caution · Inline

- **Title:** Embeddings are updating
- **Text:** Sanity is still embedding this dataset's documents. Matching can start once they're
  ready.
- **Purpose:** Scores taken mid-update would mix old and new embeddings. A countdown is planned
  after the `updating` test on `autotag`.
- **Status:** In the panel, in Match (#285, #308).

### `embeddings-error` · Error · Inline

- **Title:** The embeddings index has an error
- **Text:** Sanity reports an error with this dataset's embeddings. Check the dataset's
  embeddings settings in the project's settings.
- **Purpose:** Searches against a broken index fail or mislead.
- **Status:** In the panel, in Match (#285, #308), with a caution's look.

### `types-not-projected` · Error · Inline

- **Title:** {Article} isn’t embedded, or {Article and Post} aren’t embedded
- **Text:** The dataset’s embeddings projection leaves out {Article}, so its documents aren’t
  embedded and AutoTag can’t match them. Add it to the projection, with the fields that carry its
  text.
- **Purpose:** D74: measured on `dev`, a type the projection leaves out isn't embedded, as
  Sanity's docs say, and every one of its documents scores 0. A first run then has nothing to
  calibrate from. It stops a run, where D19 had it only warn. With no projection, nothing is
  left out: every document is embedded whole.
- **Status:** In the panel, with a caution's look; the same text in the setup checklist's
  required line, "Include the tagged types and concepts in the embeddings projection". Tag's
  status icon on the type says "Not embedded" (#295).

### `no-fields` · Caution · Inline

- **Title:** none
- **Text:** No field bound to this scheme has AutoTag on, so there’s nothing to tag. Add autoTag to
  a field’s filter.
- **Purpose:** A scheme with no field AutoTag can write has nothing to run for.
- **Status:** In the panel (Tag, and Match before the first run, where
  the checklist's field line carries it too).

## Readiness: what costs results

Raised by `readinessReport` as `warnings`. A run goes on.

### `settings-unknown` · Caution · Inline

- **Title:** Couldn't read the embeddings settings
- **Text:** Your role may not be allowed to read them. AutoTag can still run, but can't say
  whether embeddings are ready. Anything missing from the results is reported after the run.
- **Purpose:** D2: warn, and let the user go on.
- **Status:** In the panel as the setup checklist's tooltip on its embeddings and projection
  lines, marked unknown (#285): "Couldn’t read the embeddings settings. Your role may not be
  allowed to read them. AutoTag can still run, but can’t say whether embeddings are ready." Not
  inline yet.

### `no-projection` · Caution · Inline

- **Title:** No embeddings projection
- **Text:** Every document is embedded whole, tag fields and all, so matches are weaker. Add a
  projection that names each tagged type's content fields and the concepts' text fields.
- **Purpose:** A projection decides what text stands for a document (D19).
- **Status:** In the panel as the setup checklist's tooltip on "Add embeddings projections"
  (#285). Not inline yet.

### `concepts-not-projected` · Error · Details

- **Title:** Concepts aren’t embedded
- **Text:** The dataset’s embeddings projection leaves out concepts, so they aren’t embedded and
  AutoTag can’t measure a match against them. Add skosConcept to the projection, with its
  prefLabel, definition and example.
- **Purpose:** A concept's own document anchors every score (`./scale`). Left out of the
  projection it isn't embedded (D74), so it stops a run, where D19 had it only warn.
- **Status:** In the panel, in the Concepts tile's details (#286), with the error icon (#308).

### `concepts-coverage-unknown` · Caution · Details

- **Title:** Couldn't tell how concepts are embedded
- **Text:** There was no concept to test the projection against, or the test failed.
- **Purpose:** Says the check above couldn't be made.
- **Status:** In the panel, as an item under the Concepts tile's Concept issues (#286, #308).

### `unprojected` (a type) · Caution · Inline, then tooltip

- **With a projection that leaves the type out,** title: Not embedded. Text: “{type}” isn’t in
  the embeddings projection, so its documents aren’t embedded and can’t be matched. Add it to
  the projection. A run stops on it (`types-not-projected`, D74).
- **With no projection,** title: Document embedded whole. Text: With no embeddings projection,
  “{type}” is embedded whole. Expect weaker matches.
- **Purpose:** D19 found a left-out type embedded whole on `autotag`, and only warned; D74 measured
  on `dev` that it isn't embedded, as Sanity's docs say.
- **Status:** In the panel: Tag's status icon on the type, can't be tagged with a
  projection, a warning with none (#295).

### `unknown` (a type's coverage) · Notice · Tooltip

- **Title:** Couldn't tell how {type} is embedded
- **Text:** There's no {type} document yet to test the projection against.
- **Purpose:** Says the coverage check couldn't be made for this type.
- **Status:** In the panel: the type's document count's tooltip in Tag (#295, #308).

## A field's warnings

Raised by `fieldWarnings` (`core/autoTag/readiness`, #277) on each field AutoTag can write, as
`status.fields[].warnings`. None stops a run.

### `tags-embedded` · Warning · Details

- **Title:** This field's tags are embedded
- **Text:** The embeddings projection includes {field}, so tagging changes what's embedded. Each
  document tagged counts as edited, and costs searches to match again, and its own tags shape
  its matches. Take {field} out of the projection for {type}.
- **Purpose:** D41: tagging should never change what's matched. Found by name among the fields
  the projection outputs, so a renamed or folded-in field isn't caught.
- **Status:** In the panel: Tag's status icon (#295).

### `branch-missing` · Warning · Details

- **Title:** This field's branch isn't in the scheme
- **Text:** {field} is filtered to a branch that no concept in this scheme carries, so there's
  nothing to propose for it, in AutoTag or in the field itself. Check the branch in the field's
  filter.
- **Purpose:** D44: a branch field takes only its branch's terms. The branch concept may have
  been deleted, moved to another scheme, or named wrongly.
- **Status:** In the panel: Tag's status icon (#295).

### `branch-empty` · Warning · Details

- **Title:** This field's branch has no terms
- **Text:** {field} is filtered to a branch with no concepts beneath it, so there's nothing to
  propose for it. Add narrower concepts to the branch, or filter the field to another branch.
- **Purpose:** D44, as above.
- **Status:** In the panel: Tag's status icon (#295).

### AutoTag disabled · Notice · Details

- **Title:** AutoTag disabled
- **Text:** AutoTag is off for this field. Turn it on with autoTag in the field’s filter.
- **Purpose:** A field bound to the scheme that AutoTag won't write.
- **Status:** In the panel: Tag's status icon, can't be tagged, its checkbox off (#295).

### Read-only field · Notice · Details

- **Title:** Read-only
- **Text:** {field} is always read-only, so AutoTag can’t write to it.
- **Purpose:** D35: a field whose `readOnly`, or its type's, is `true` can't be staged.
- **Status:** In the panel: Tag's status icon, can't be tagged, its checkbox off (#295).

### Publishes on edit · Notice · Details

- **Title:** Publishes on edit
- **Text:** “{type}” publishes on edit, so its changes can’t be staged as drafts.
- **Purpose:** D54, D85: a draft can't hold a change to a `liveEdit` type, so where staging goes
  to drafts the type can't be chosen. Only there.
- **Status:** In the panel: Tag's status icon, can't be tagged, its checkbox off (#298). A
  warning until D85 (#295).

### None of a type's fields can be tagged · Notice · Details

- **Title:** none
- **Text:** None of {type}’s fields can be tagged.
- **Purpose:** A type with several fields, all off or read-only: each field's own icon says why.
- **Status:** In the panel: Tag's status icon on the type (#295).

### What Tag's rows say · Details, or tooltip

- **A warning, or why a row can't be tagged,** is an icon that opens its details on a click (#308,
  Andy): a warning is outlined in the caution icon color; can't be tagged is filled, in the text
  color. One icon a row, the most serious reason's (`rowStatus`).
- **Its details list every reason,** most serious first, each a title with its icon, and its text, the
  notices above. Each tile links to the docs (`AUTO_TAG_DOCS`, #309).
- **A note with nothing to act on** is the document count's own tooltip, "73 documents" underlined with
  dots, and no icon.
- **A row with nothing to say has neither** (D78): its summary is in plain text beneath its bar,
  "{average} average · {n} new · {n} removed" and "{changed} of {documents} documents change ·
  {empty} with no tags".
- **The icon's name** is the row and its level: "Article: can’t be tagged", "Article: warning", "Post
  Topics: can’t be tagged".
- **Status:** In the panel (#295, #308).

### Staging Preview · Notice · Inline

- **The button** beside a chosen field's bar reads "Preview"; open, it's a close icon hugging its
  icon at the right edge. Its name says what it previews: "Preview Article, Themes", "Close
  preview of Article, Themes". It's off when no document changes or is left with no tags, except
  while open, so it can always close. Escape closes the open Preview too, while the focus is in
  the panel's own pane or nowhere (D84).
- **The button's tooltip,** on "Preview" only, and its description for screen readers: Preview
  the tags recommended by this configuration for each document. No changes are made to document
  drafts until you create drafts in the next step below. *To revisit with C3:* where releases are
  supported, staging adds documents to a release, not drafts.
- **The Preview** is a region named "{type}, {field}: staging preview", with two lists in one
  scrolling field: "Documents that change", then, under a label, "Documents left with no tags",
  the documents staging won't change that hold no tags. No heading: the row above names the type and
  field, and the section has the legend.
- **With nothing to change,** when the settings change while it's open or only documents with
  no tags are left: "No documents change with these settings."
- **A segment's tooltip** names its concepts: "New strong: Oral history, Migration". A concept the
  scheme's published concepts don't include reads "(not in this scheme)"; one with no label,
  "Untitled".
- **A row with the keyboard's focus** shows the same, a line a part, in a popover above it;
  never on hover or a click, and Escape dismisses it. A row left with no tags shows "No tags."
- **Each row's description,** for screen readers, every part with its count and concepts, in the
  bar's order: "Removed 1: Warfare. New strong 2: Oral history, Migration." A row left with no
  tags: "No tags."
- **Purpose:** D82 to D84: a field's documents as staging would change them, and those that get no
  tags, before anything is staged.
- **Status:** In the panel (#297).

## A concept's text

Raised by `conceptTextNotes` (`core/autoTag/query`), listed by readiness for the candidates.
None stops a run.

### `no-definition`, `no-example`, `too-long` · Caution · Details

- **Titles:** No definition · No example · Text too long to be read whole
- **Texts:**
  - {concept} has no definition. A short definition, the kind of thing it is and what sets it
    apart, improves its matches more than any setting.
  - {concept} has no example. A short, typical example improves its matches.
  - {concept}'s label, definition and example run past about 2,500 characters, and the rest isn't
    read. Shorten them.
- **Purpose:** The research found definitions and examples moved results more than any ranking
  rule.
- **On the Concepts tile,** counted, as items under the title Concept issues, from Figma's Match
  Messages (#308):
  - {n} of {canTag} concepts have no definition. Providing definitions for all concepts improves
    match accuracy.
  - {n} of {canTag} concepts have no example. Providing examples for all concepts significantly
    improves match accuracy.
  - {n} concepts have no label, definition or example to match on, so they’re left out. (Drafted, D121)
  - {n} of {canTag} concepts run past about 2,500 characters of label, definition and example,
    and the rest isn’t read.
- **Status:** Counted in the setup checklist (#285), below, and in the Concepts tile's details. Not
  shown per concept yet.

## Configuration, and the first run

### Setup checklist · Notice · Tooltip

- **Lines,** from Figma's Configuration (`setupChecklist`), part of each underlined with dots for its
  tooltip, or a link to Sanity's page on dataset embeddings:
  - Required: "Enable dataset embeddings" · "Include tagged types and concepts in the embeddings
    projection" · "Configure `autoTag` for at least one reference field".
  - Recommended: "Add concept definitions" · "Add concept examples" · "Narrow embeddings projections
    to focus on meaning-rich fields".
- **States:** a green check, half a circle, an empty circle, and an exclamation mark for something
  required that's missing. Closed, the header shows all six, or one
  for them all in a pane under 450px (D105), read as "{n} of 6 done, {n} partly done".
- **Tooltips,** on every line, done or not. Drafts, but for those from D74 and #285:
  - *Tagged types and concepts:* what the projection leaves out (`types-not-projected`,
    `concepts-not-projected`). Otherwise: AutoTag can match only what’s embedded. A projection has to
    name each type AutoTag tags, and skosConcept for the concepts. With no projection, every document
    is embedded.
  - *Configure `autoTag`:* AutoTag is on for {field} ({type}) and {field} ({type}). It’s turned on in a
    field’s filter: schemeFilter({schemeId, autoTag: true}). With none, `no-fields`' text.
  - *Concept definitions:* All {canTag} concepts have a definition, or {n} of {canTag} concepts have no
    definition. Then: A short definition, the kind of thing it is and what sets it apart, improves its
    matches more than any setting.
  - *Concept examples:* the same, then: A short, typical example improves its matches.
  - *With no concepts that can tag,* both: This scheme has no concepts to tag with yet.
  - *Meaning-rich fields,* empty: Every document is embedded whole, tag fields and all, so matches are
    weaker. To complete this, add a projection for both the documents and the tags: each tagged type’s
    content fields, and the concepts’ text fields. Half, with a tag field embedded: The projection
    embeds {field} ({type}), which AutoTag tags, so tagging changes what’s embedded. Take it out of the
    projection. Half, with a type or the concepts left out: To complete this, the projection has to
    name both the documents and the tags: each tagged type’s content fields, and the concepts’ text
    fields. Done: The projection names both the documents and the tags, and leaves out the fields
    AutoTag tags.
- **When the embeddings settings can't be read,** the three lines they decide end with "couldn’t be
  read", whose tooltip is `settings-unknown`'s text.
- **Purpose:** #285, D97: what AutoTag needs, and what improves its matches.
- **Status:** In the panel, in Configuration (#308).

### Configuration prompt copied, or not · Notice, or Error · Toast

- **Copied:** Configuration prompt copied
- **Refused,** title: Couldn’t copy the prompt. Text: Your browser refused access to the clipboard.
- **The prompt itself** is `configurationPrompt`'s: the scheme, each line's state, and a step for each
  one left. It asks before changing the dataset, and spends no searches. A first version (#310).
- **Status:** In the panel, from Configuration's "Copy AutoTag configuration prompt" (#308). Drafts.

### Waiting for the first run · Notice · Card

- **In Tune,** title: Tuning controls will appear here after the first matching run. Text: The first
  matching run will calibrate AutoTag’s algorithm based on your document embeddings and concept
  examples, titles, and descriptions. You’ll be able to fine-tune that calibration here.
- **In Tag,** title: Tagging controls will appear here after the first matching run. Text: The first
  matching run will calibrate AutoTag’s algorithm based on your document embeddings and recommend tags
  for selected documents. You’ll be able to select document types, create tagged drafts, and publish
  tagged documents here.
- **In Tune once calibrated, with nothing to tune from yet,** muted, a draft: Tuning controls appear
  here once AutoTag has read this scheme’s matches. Or: There’s nothing to tune until a field has
  AutoTag on.
- **Purpose:** D97: say what will be there. Figma's copy, and its link, "AutoTag documentation" (#309).
- **Status:** In the panel (#308).

### First run's cost · Notice · Card

- **Title:** First matching run
- **Text:** Finding matching tags will use {n} searches. "Up to {n}"
  on the shortlist path, where the estimate is a ceiling. Then the link "Searches included in your plan",
  to sanity.io/pricing.
- **Purpose:** A run spends searches, which can be billed; say how many first (D46). Figma's
  copy; "up to" only where the count isn't exact (#285).
- **Status:** In the panel, in Match before the first run (#285, #308).

## Before a run

### Changes since last matching run · Notice · Inline

- **Title:** Changes since last matching run
- **Text:** a list, one line each: {n} {type} documents have been edited · {n} {type} documents
  have been added.
- **Purpose:** D30, D34: what a refresh would cover.
- **Status:** Replaced by New since, and Edited since, the last refresh, in Tag's status icon (#295,
  D94).

### Refresh recommended, on a tile · Notice · Details

- **Title:** Refresh recommended
- **Text:** a bulleted list, on the Documents or the Concepts tile, each line only when it applies:
  - {n} documents were edited since the last refresh. Their last scores are still used.
  - {n} documents are new since the last refresh. They have no scores yet, so they’re left out until
    you refresh.
  - With edited documents: Small copy edits may not warrant a refresh. Larger edits may change which
    tags match.
- **Purpose:** D94: advises a refresh and never blocks; whether to run one is the user's to decide.
  It replaces "Matches are stale", which said the same up front (Andy, 2026-12-23).
- **Status:** In the panel, with the yellow refresh icon (#308). From Figma's Match Messages, whose
  last line stops at "Larger edits may": its end is a draft.

### New since the last refresh · Caution · Details

- **Title:** New since the last refresh
- **Text:** {n} new documents have no matches yet. They’re left out until the matches are refreshed.
- **Purpose:** D94: a new document has no scores to be tagged from.
- **Status:** In the panel: Tag's status icon on the type, a warning. Wording is a draft.

### Edited since the last refresh · Notice · Tooltip

- **Title:** Edited since the last refresh
- **Text:** {n} documents edited since the last refresh are tagged from their last matches.
- **Purpose:** D94: an edited document keeps its last scores.
- **Status:** In the panel: the type's document count's tooltip in Tag (#308). Wording is a draft.

### Refresh advised, with its cost · Notice · Card

- **Title:** Refresh recommended, or Recalibration recommended when that's what is advised.
- **Text:** as the first run's cost: Finding matching tags will use {n} Semantic Search Embedding
  Queries ("up to" on the shortlist path), the long-run line past about a minute, and "Included
  plan queries". A card in the primary tone, with a filled Refresh matches.
- **Purpose:** A refresh spends searches, which can be billed; say how many first (D46). Shown
  when the plan has something new or edited, or anything else to search (`refreshAdvised`), and
  when recalibrating is advised, which checks Recalibrate (D95). With Recalibrate checked, the cost
  is the full pass's.
- **Status:** In the panel, in Match (#286, titled in #308).

### Recalibrate scheme's help · Notice · Tooltip

- **Text:** Recalibrating measures the matching scale again from every document, then refreshes every
  match. A few borderline tags can change though no content did.
- **When a refresh includes it,** checked and disabled: Included: this refresh already needs every
  search a recalibration does.
- **Purpose:** D97: a tip with nothing to act on is its label's own. D95: a refresh that costs a full
  pass recalibrates whatever the box says.
- **Status:** In the panel, on Match's Recalibrate scheme, underlined with dots (#308). Wording is a
  draft: the first is the recalibration's card's, below.

### Recalibration asked for, with its cost · Notice · Card

- **Title:** Recalibrate and refresh matches
- **Text:** Recalibrating measures the matching scale again from every document, then refreshes every
  match. A few borderline tags can change though no content did. Then the full pass's cost, as above:
  until it's known, "Working out what finding matches will cost…".
- **Purpose:** D46: a refresh nobody needed still spends, so say what it costs first. It shows as soon
  as Recalibrate is checked, with nothing advised, and goes when it's unchecked. Beside it, a filled
  Refresh matches that runs it: the card replaces the confirmation there was (#312, Andy).
- **Status:** In the panel, in Match (#312).

### Matches up to date · Notice · Tooltip

- **Text:** Refresh not needed: there have been no updates since your last match.
- **Purpose:** #286: why Refresh matches is disabled when nothing changed and Recalibrate isn't
  checked.
- **Status:** In the panel, on Refresh matches.

### Only published concepts are evaluated · Caution · Details, then Modal

- **Title:** none on the Concepts tile, where it opens an item under Concept issues: Only published
  concepts are evaluated. Only published concepts will be evaluated, as the confirmation before a
  run.
- **Text,** each part only when it applies (`unevaluatedText`): {n} concepts have unpublished
  changes: their published versions are evaluated. {n} concepts aren’t published yet, so
  they’re left out. Publish them to include them. In a release's view: {n} concepts changed or
  added in this release are evaluated only once the release is published.
- **Buttons, in the confirmation:** Cancel, and Find matches or Refresh matches. It confirms a
  recalibration too, whose cost is in the card behind it (#312).
- **Purpose:** #289 (Andy): AutoTag matches on published concepts only, as the field input offers
  only published concepts. Every time a run would leave some, since a run is deliberate and
  spends searches.
- **Status:** In the panel: the Concepts tile, with its warning icon; the confirmation before
  Find matches and Refresh matches, both in Match.

### Match tiles · Notice · Details

- **Calibration, with nothing advised:** Calibrated on {date} from {n} documents. Recalibrating
  searches every concept over every document again, {cost} searches, and can change a few
  borderline tags though no content did. With advice, `thin`'s or `model`'s text instead.
- **Concepts, nothing to say:** All {canTag} concepts that can tag have a definition and an
  example.
- **Documents, nothing to say:** Every document in scope has its matches.
- **New or edited, either tile:** Refresh recommended, above.
- **Its messages,** most serious first, each a title with its icon: an error, a warning, a refresh, or
  a check with the tile's own name. The tile's icon is the first one's (D97, reversing D69, where a
  refresh came first). A refresh is yellow, as a warning is (Andy, 2026-12-23).
- **Purpose:** #286: each tile's icon says why it shows. The whole tile opens them, below it (#308).
- **Status:** In the panel.

### Over the search cap · Error · Card

- **Title:** Query limit exceeded
- **Text:** the run's cost, as when it's within the cap. Then: AutoTag is currently limited to {cap}
  searches per run. To find matches for this scheme, raise autoTag.searchCap in the Taxonomy Manager
  plugin options. Then "Searches included in your plan".
- **Purpose:** D22: a run over the cap is refused, with the reason shown. D97: it's the one card for the
  state, yellow, in place of the blue one, not a message beneath it.
- **Status:** In the panel, for a first run (#285) and a refresh (#286), as one card (#308). The title is
  D97's, and the text Andy's (2026-12-23).

### AutoTag is working on another scheme · Notice · Inline

- **Title:** AutoTag is working on another scheme
- **Text:** AutoTag works on one scheme at a time. This one can start once that’s finished.
- **Purpose:** D33, D125: one scheme searches, stages or changes what it staged at a time. It said
  "Another scheme is finding matches", which wasn't so for the rest. Redrafted.
- **Status:** In the panel, for a first run (#285) and a refresh (#286).

### AutoTag is updating this scheme's staged documents · Notice · Inline

- **Title:** AutoTag is updating this scheme’s staged documents
- **Text:** You can refresh matches or stage more documents once that’s finished.
- **Purpose:** D125: while its drafts are published, discarded or put back, or its release cleared.
- **Status:** In the panel. Drafted.

### The cost has gone up · Notice · Card

- **Text:** It was {n} when you opened this panel. Something has changed since, so nothing was
  searched. Choose Refresh matches again to go ahead. (Or "Find matches", for a first run.)
- **Purpose:** D123: in the cost card, under the new cost.
- **Status:** In the panel. Drafted.

### Nothing left to refresh · Notice · Toast

- **Title:** Nothing left to refresh
- **Text:** These matches have been refreshed since you opened them. No searches were used.
- **Purpose:** D123: someone else got there first.
- **Status:** In the panel (`SchemeRunProvider`). Drafted.

### The last run failed · Caution · Inline

- **Title:** The last run failed
- **Text:** the error's own message. A first pass with nothing to calibrate from says why
  (`UnmatchedRunError`): "None of the scheme’s concepts matched its own text, so AutoTag can’t
  calibrate. Their documents may not be in the embeddings index yet: wait for embeddings, then
  find matches again." or "No document in scope was matched, so AutoTag can’t calibrate. Their
  types may be left out of the dataset’s embeddings projection, or the documents not embedded
  yet: check the projection, or wait for embeddings, then find matches again."
- **Purpose:** #287: a run that failed after searching said only "AutoTag run failed" in a toast,
  and the panel planned again at once, losing the reason. It stays in view until the next run
  starts, beside the toast: since D74 the run holder keeps it, so it survives leaving the panel.
- **Status:** In the panel, in Match.

### Couldn't work out this run · Caution · Inline

- **Title:** AutoTag couldn’t work out this run
- **Text:** the error's own message.
- **Purpose:** Preparing a run reads the scheme's concepts, documents and records; a failed read
  leaves nothing to run.
- **Beside it:** Try again (D126).
- **Status:** In the panel, for a first run (#285) and a refresh (#286).

### `thin` · Caution · Details

- **Title:** Recalibration recommended
- **Text:** a bulleted list: The matching was calibrated on {calibrated} documents, too few to be
  reliable. · With {documents} in scope now, recalibrating would set it properly: {cost} searches.
- **Purpose:** D14, D37: a calibration on fewer than 20 documents is thin. The cost is a full
  pass's, one search per concept for every 199 documents (D64), where the draft said one per
  concept.
- **Status:** In the panel, in the Calibration tile's details (#286), with its warning icon.

### `model` · Warning · Details

- **Title:** Recalibration recommended
- **Text:** Sanity’s embedding model may have changed. Then a bulleted list: {moved} of {compared}
  concepts matched their own text differently on {date}. · Scores from before and after don’t
  compare, so matches may be off. · Recalibrate to measure them again: {cost} searches.
- **Purpose:** D3, D59: a concept's self-match moving past run-to-run noise means a new model.
  The scheme's status carries the change held on its record (#286), so it shows without a run.
- **Status:** In the panel, in the Calibration tile's details (#286), with its warning icon. From
  Figma's Match Messages (#308).

### Tune's help · Notice · Tooltip

- **Precision:** How closely a concept must match to count as strong. Each level sets the share
  of documents that get a strong match: Rigorous about half, Strict two-thirds, Acceptable
  four-fifths, Permissive nine-tenths. Good matches start at 85% of strong.
- **Existing tags:** Re-evaluate replaces an existing tag with a better-scoring match, never a
  pinned one. Keep leaves every existing tag in place, counting toward the max.
- **Min tag count:** Under All matches, a field with fewer tags than this takes its next-best
  matches up to it. Off otherwise: The minimum applies only under All matches: Strong matches
  and Strong and good matches stage only matches that clear their thresholds.
- **Max tag count:** The most tags a field holds in all, existing tags included, or the field’s
  own limit if lower.
- **Purpose:** #288: Figma has the info icons and no copy; Andy approved these drafts.
- **Status:** In the panel, on Tune's labels, underlined with dots (`TUNE_HELP`, #308).


### Filter and sort's help · Notice · Tooltip

- **Filter and sort:** Stage smaller batches of documents to keep each review manageable. Sort
  order sets which documents are added first. Batch size sets how many are staged per batch. The
  remaining documents stay ready for the next batch, once the current batch is published or
  discarded. A batch holds at most 1,000 documents.
- **Untagged documents only:** Stage only documents with no tags yet in any of the selected
  fields. Documents that already have tags wait for a later batch. Off, with none (#308, a draft):
  Every document to stage already has tags in the selected fields.
- **Purpose:** D76: Figma has the info icons and no copy.
- **Status:** In the panel, on their labels, underlined with dots (`FILTER_HELP`, #298, #308).

### Filter and sort, and staging · Notice · Inline

- **Filter and sort's description,** from Figma: Limit the number of documents staged to a single
  batch. Excluded documents remain available for staging to subsequent batches.
- **The orders** (D97): Newest first, the default, Oldest first, Last edited.
- **The batch sizes:** "All {n} documents" first, the default, then "1,000 documents" down to
  "10 documents", only those below {n}; past 1,000 documents, "1,000 documents" first (D86).
- **The button:** "Create {n} draft documents", or "Add {n} documents to a release" where
  releases are supported; "Stage {n} documents" while that's being read. {n} is the batch: the
  documents that change, each once.
- **With new documents of the chosen types,** in an info box above the button, which stays on (D94):
  {n} new documents are left out of staging: they have no matches yet. Refresh matches to include
  them. Replaces "Refresh matches before staging" (D85, D92). Wording is a draft.
- **Into a release, with drafts in the batch,** in a caution box above the button (D134): {n} of these
  documents have unpublished edits. Those edits will be included in the release.
- **While staging writes,** beside the button: "Writing {done} of {total}…" for drafts, "Staging
  {done} of {total}…" for a release.
- **A release's title,** until the New release dialog: "AutoTag: {scheme}, {Mon D, YYYY}".
- **Purpose:** D76, D85: staging in batches, from Tag.
- **Status:** In the panel (#298).

### Needs review · Caution · Tooltip

- **The chip:** needs review, yellow, on a concept in the tree's dialog after Rank matches, until the
  next search or a reload.
- **The tooltip** is the row's own, under "Add …" (Andy, 2026-12-24): the chip is inside the button that
  has it. Every chip is explained there, below; a pin or a block (#306) is explained on its own icon.
- **The two searches disagree:** This concept returned mixed results across matching algorithms and
  requires review to determine proper fit.
- **It couldn't be scored,** the concept being new or edited since the scheme's last refresh: This
  matching concept couldn’t be scored accurately because it is new or has changed since the scheme’s
  matches were last refreshed. Review its descriptions to determine if it is a proper fit.
- **Purpose:** D96, #305: a match worth a look isn't dropped without a word.
- **Status:** In the dialog (#305). Both tooltips are Andy's (2026-12-23, the second
  reworded 2026-12-24).

### A match's strength · Notice · Tooltip

*Worded by Andy, 2026-12-24.* In the row's tooltip, under "Add …" or "Remove …".

- **strong match:** AutoTag ranks this concept as one of the best matches for this document.
- **good match:** AutoTag ranks this concept as a better than average match for this document.
- **match:** AutoTag matched this concept to the document’s text. Rank matches to determine the
  strength of fit. On a scheme that isn't calibrated, where there's no ranking, the first sentence alone.
- **Purpose:** What each chip means, where it's met.
- **Status:** In the dialog (`CHIP_TIPS`).

### Pinned, and blocked · Notice · Tooltip

*Worded by Andy, 2026-12-24* (`MARK_TIPS`).

- **Pinned:** This concept is pinned. AutoTag won’t remove or replace this tag. Unpin to let AutoTag
  replace this tag with a better match if one is found.
- **Blocked:** This concept is blocked. AutoTag won’t recommend this concept for this field. Unblock to let
  AutoTag recommend this concept for this field if a match is found.
- **Before either:** Pin this concept to keep AutoTag from removing or replacing this tag. · Block this
  concept to keep AutoTag from recommending this concept for this field.
- **All of it is on the icon** (Andy), which stays while the mark is set, and none in the row's own tooltip.
  It opens above or below the row, never over it.
- **Purpose:** D13, #306: an author's own yes or no, which AutoTag never infers. In a release's view, where
  they can't be cleared, it stops before "Unpin" or "Unblock".
- **Status:** In the dialog.

### A mark not saved · Error · Toast

*Drafted 2026-12-24, for Andy to tune* (`markFailed`).

- **Title:** Couldn’t pin “{concept}”, or unpin, block or unblock
- **Text:** {error} · Or, where the role can't: Your role can’t save pinned or blocked concepts. Ask an
  administrator to give it Publish access to skosConceptAutoTag documents.
- **Purpose:** The mark shows at once and is saved behind it, so one that wasn't is put back, and says so.
- **Status:** In the dialog.

### Tags not weighed · Notice · Tooltip

- **Title:** Tags added by hand since the last refresh
- **Text:** {n} tags added since the last refresh haven't been matched, so they're kept as they
  are. Refreshing the matches weighs them.
- **Purpose:** D43: an existing tag with no stored score is kept, and said.
- **Status:** Engine only (`RunOutcome.unweighed`).

### Concepts skipped · Caution · Details

- **Title:** {n} concepts weren't matched
- **Text:** Their own documents aren't in the embeddings index yet, which happens just after a
  concept is created or edited. Refresh once embeddings are ready.
- **Purpose:** A concept with no self-match, or one below the floor, can't be anchored.
- **Status:** In the panel, as an item under the Concepts tile's Concept issues (#286, #308), after a
  run or a rebuild.

### Documents not scored · Caution · Details

- **Title:** {n} documents weren't matched
- **Text:** AutoTag has no score for them yet, so they get no tags this time. They may not be
  embedded yet; the next refresh tries them again.
- **Purpose:** D63: a score of 0 is no score. Since searches go in groups of 199 (D64), a
  document comes back at 0 when it isn't embedded yet, as just after it's created or edited.
- **Status:** In the panel, in the Documents tile's details (#286), after a run or a rebuild.

### Documents with no text · Notice · Details

- **Title:** {n} documents have no text
- **Text:** There’s nothing to match them on, so they’re left out, and use no searches.
- **Purpose:** D118: Sanity has nothing to embed, so they can’t be scored until someone writes in them.
- **Status:** In the panel, in the Documents tile's details. Drafted.

## A run

Large runs take minutes (Andy, 2026-12-18): a first run or a recalibration searches each
concept once for every 199 documents (D64), and searches go one at a time (D24). **Measured
(D64):** a grouped search takes 0.21 to 0.30 seconds, a median of 0.27, so 216 searches take
about a minute and 936 about four. What users need to know, before and during:

- **A large refresh can take several minutes.** Say so, with an estimate, before it starts.
- **They can leave the pane and keep working anywhere in Studio** while it runs (D25). The run is
  held above the panel, and its progress is there when they come back.
- **Studio should stay open in that browser tab until it finishes.** Closing or reloading the tab
  stops the run, and the searches already sent still count (D24). A run saves what it finished
  about every 200 searches, about a minute's worth (D67), so a closed tab loses at most that, and
  the next refresh picks up the rest. The browser warns first. Canceling, or a failure, saves
  everything the run finished. Once a run has finished, its scores are saved, and the tab can
  close.

### A long refresh ahead · Notice · Card

- **Title:** none: a line of the cost card.
- **Text:** This may take about {minutes} minutes. You can keep working anywhere in Studio while
  it runs. Keep this browser tab open until it finishes: closing or reloading it stops the run,
  and keeps what it finished up to the last minute or so.
- **Purpose:** Set expectations before a long, paid run. Part of the cost card and modal (D46).
  Shown when the estimate passes about a minute: {minutes} is the estimate times 0.3 seconds,
  rounded up (`longRunText`).
- **Status:** In the panel, in every cost card: the first run's (#285), a refresh's and the
  recalibration's (#312).

### Refresh in progress · Notice · Inline

- **Title:** Finding matches, for a first run; Refreshing matches, for a refresh.
- **Beside it:** {spent} of {searches} searches, or "of up to" on the shortlist path. Then
  Cancel, and an 8px progress bar.
- **Text:** About {minutes} minutes left, once more than a minute is. Then: You can leave this
  pane and keep working in Studio. Keep this browser tab open until it finishes: closing it
  keeps what the run finished up to the last minute or so.
- **Purpose:** D25: a run keeps going while the user moves around Studio, and shows its progress
  when they come back. Figma's line, "Closing the Studio stops it.", predates D64 and D67.
- **Status:** In the panel, in Match (#285, #286).

### Leaving mid-refresh · Warning · Browser dialog

- **Title, text:** the browser's own "Leave site?" dialog. Its wording can't be set: browsers
  ignore a page's text here.
- **Purpose:** D25: leaving the page ends the run, so the browser asks first. Since D67 the run
  keeps what it saved, up to the last minute or so, but the rest is lost.
- **Status:** In the panel (`SchemeRunProvider`, while a run is searching).

### Run finished · Notice · Toast

- **Title:** AutoTag run finished
- **Text:** {searches}.
- **Status:** In the panel (`SchemeRunProvider`).

### Run finished, scores not saved · Warning · Toast

- **Title:** AutoTag run finished, but its scores weren’t saved
- **Text:** {searches} The next run will search again.
- **Purpose:** D24, D57: a run counts as done only once its records are in. Shown when the
  run saved nothing as it went: a run under about 200 searches, or one whose saves all failed.
- **Status:** In the panel.

### Run finished, not all scores saved · Warning · Toast

- **Title:** AutoTag run finished, but not all its scores were saved
- **Text:** {searches} The scores from {saved} of them were saved; the next refresh picks up the
  rest.
- **Purpose:** D67: a run that saved as it went, whose last writes failed. What it saved stands,
  and the next refresh searches only the rest.
- **Status:** In the panel.

### Run canceled · Notice · Toast

- **Title:** AutoTag run canceled
- **Text:** {searches} The scores from {saved} of them were saved; the next refresh picks up the
  rest. Or, when it finished no round: {searches} Nothing was saved.
- **Purpose:** D67: a canceled run saves the rounds it finished. {saved} counts the searches
  whose scores were kept: not those of the round it was in, nor a changed concept's, which waits
  until a run completes.
- **Status:** In the panel.

### Run failed · Error · Toast

- **Title:** AutoTag run failed
- **Text:** as Run canceled: what was saved, or "Nothing was saved."
- **Purpose:** D67: a failed run saves the rounds it finished, as a canceled one does.
- **Status:** In the panel.

### Status unreadable · Error · Inline

- **Title:** AutoTag couldn’t read this scheme’s status
- **Text:** the error's own message.
- **Beside it:** Try again. It's read again too when the tab is focused or the connection is back.
- **Status:** Above the panels (`AutoTagPanel`), as a caution today, and never in their place (D126).

## Staging

All in the panel (`SchemeRunProvider`), as toasts. `{verb}` is "staged" for a release and "written
to drafts" for drafts. `{later}` adds "{n} documents left for the next batch." when a batch
leaves some: past Filter and sort's batch size, or past a round's 1,000 (D56, D85).

### Still checking for Content Releases · Notice · Toast

- **Title:** Couldn’t stage the matches
- **Text:** Nothing was staged. Still checking whether this project has Content Releases. Try
  again in a moment.
- **Purpose:** D54: staging waits for the check.

### Last round waiting · Caution · Toast

- **Title:** Couldn’t stage the matches
- **Text:** Nothing was staged. {n} documents from the last batch are still waiting to be
  published or undone. Publish or undo them, then stage the next batch.
- **Purpose:** D56: a drafts round waits until the last is settled.

### Already staged · Caution · Toast

- **Title:** Couldn’t stage the matches
- **Text:** Nothing was staged. Documents are already staged in “{release}”. Clear them, or
  publish or archive that release, then stage again.
- **Purpose:** D36: one release at a time.

### Couldn't stage · Error · Toast

- **Title:** Couldn’t stage the matches
- **Text:** Nothing was staged. {error}
- **Purpose:** Any other refusal, such as settings the rules refuse. The three above share this
  title today; they may want titles of their own.

### Nothing to stage · Notice · Toast

- **Title:** Nothing to stage
- **Text:** These settings change no documents.

### Staging stopped · Warning · Toast

- **Title:** Staging stopped
- **Text:** {n} documents {verb}, then the same error repeated: {reason}. {n} documents left to
  stage.
- **Purpose:** D56: a round stops cleanly after five documents in a row fail the same way, such
  as a dataset at its document limit.

### Partly staged · Warning · Toast

- **Title:** Matches partly staged · Matches partly written to drafts
- **Text:** {n} documents {verb}, {n} failed, {n} with read-only fields skipped, {n} that
  publishes on edit skipped, {n} skipped because their tags or pins have changed since.{later}
- **Purpose:** D35, D54, D115: read-only fields, `liveEdit` types, and what an author changed since
  the plan are skipped, and said. The last is drafted.

### Written to drafts, no undo · Warning · Toast

- **Title:** Matches written to drafts
- **Text:** {n} documents written to drafts. Discard and Publish may not cover them all: the record
  of what changed couldn’t be saved.
- **Purpose:** D55, D116. Drafted: it said "Undo won’t cover them", a button the panel doesn't have.

### Written to drafts · Notice · Toast

- **Title:** Matches written to drafts
- **Text:** {n} documents written to drafts, ready to review and publish.{later}

### Staged · Notice · Toast

- **Title:** Matches staged
- **Text:** {n} documents staged.{later}

## Undo, publish and clear

### Tagged drafts · Notice · Inline

- **Beneath the heading:** "{n} of {eligible} eligible documents": the drafts listed, of the
  documents eligible when the batch was staged. "{n} drafts" in a record from before the eligible
  count was kept.
- **The toggle,** Studio's wording: "Show all {n} items", "Show fewer items".
- **The buttons:** "Discard draft documents" and "Publish {n} documents", {n} the drafts AutoTag
  made that nobody has edited since. Once every draft left has unpublished edits, "Clear draft
  documents" takes Publish's place (D92). While it works, "Publishing {n} of {total}…" or
  "Discarding {n} of {total}…" shows beside the button pressed (D129, D132).
- **A pill on a row,** in the caution tone: "unpublished edits", for a draft that was there before
  AutoTag or was edited since (D91).
- **Purpose:** D76, D85, D88, D89, D91: AutoTag's drafts waiting to be published or discarded.
- **Status:** In the panel (#299).

### Drafts with unpublished edits · Notice · Inline

- **Title,** on both: Pre-existing unpublished edits
- **While Publish has others to publish:** Documents with unpublished edits made outside of
  AutoTag will not be published as part of this batch. You can publish them individually here, or
  clear them in the next step and publish them later from the standard Studio document list.
- **Once only they are left:** Publish drafts with unpublished edits individually or clear them
  from this list to continue applying tags.
- **Purpose:** D91, D92: above the buttons, in place of Publish's confirmation.
- **Status:** In the panel (#299). Andy's wording.

### A staged release · Notice · Inline

- **Text:** Documents are staged in “{release title}”.
- **The buttons:** "Clear staged documents", off for a release that's no longer active, and
  "Open release", a link to the release in Studio's releases tool. While it clears, "Clearing…" shows
  beside the first (D134).
- **Purpose:** D76, D90: where staging goes to a release, while the release AutoTag staged into is
  open. No drafts list: the release lists its documents.
- **Status:** In the panel (#300), checked live (D134).

### Clear the staged release · Caution · Modal

- **Title:** Clear staged documents?
- **Text:** This archives and deletes “{release title}”, with every document staged in it,
  including any that others have added. Published documents aren’t affected.
- **Buttons:** Cancel, "Clear staged documents", in the critical tone.
- **Purpose:** D36, D90: clearing is confirmed.
- **Status:** In the panel (#300). Drafted for D90.

### Discard the drafts · Caution · Modal

- **Title:** Discard draft documents?
- **Text:** Changes AutoTag made to documents will be discarded. Published documents and
  unpublished edits made outside of AutoTag are not affected.
- **Buttons:** Cancel, "Discard draft documents", in the critical tone.
- **Purpose:** D55, D76: discarding is confirmed.
- **Status:** In the panel (#299). Andy's wording (D91).

All in the panel (`SchemeRunProvider`), as toasts.

### AutoTag's tags restored · Notice · Toast

- **Title:** AutoTag’s tags restored
- **Text:** A draft’s changes were discarded, so AutoTag put its tags back in a new draft. / {n}
  drafts’ changes were discarded, so AutoTag put its tags back in new drafts.
- **When it fails,** an error: Couldn’t restore AutoTag’s tags. The changes to {n} documents were
  discarded, and AutoTag’s tags couldn’t be put back.
- **Purpose:** D92: the panel writes a draft nobody clicked for, so it says so.
- **Status:** In the panel (#299). Drafted for D92.

### Drafts undone, published or cleared · Notice · Toast

- **Title:** Drafts undone · Drafts published · Tagged drafts cleared
- **Undone:** {n} documents undone, {n} failed, {n} left to their editors.
- **Published** (Andy, D91): {n} documents published. {n} documents with unpublished changes
  outside of AutoTag remain in the draft state. The second sentence only when there are some;
  ", {n} failed" ends the first when any did.
- **Out of date** (drafted for D113), added to Published: 1 draft is out of date: its published
  document has changed since AutoTag tagged it. Discard the draft, then tag the document again. / {n}
  drafts are out of date: their published documents have changed since AutoTag tagged them. Discard
  the drafts, then tag the documents again.
- **Stopped partway** (drafted for D114): titled "Drafts partly undone" or "Drafts partly
  published", it adds: {n} documents not tried: {error}
- **Its record not saved** (drafted for D114), added to either: AutoTag couldn’t update its list, so
  they may still show here. Discard again to clear them. For Publish: …so they may still show here
  for now. Then {error}
- **Cleared** (drafted for D92): {n} documents with unpublished changes remain in the draft state.
- **Purpose:** D55, D91, D113, D114. A warning when any failed, or any of the last three apply.

### Couldn't undo or publish · Error · Toast

- **Title:** Couldn’t undo the drafts · Couldn’t publish the drafts · Couldn’t clear the
  drafts
- **Text:** Nothing was changed. {error}
- **Purpose:** Only when nothing was (D114).

### Release can't be cleared here · Caution · Toast

- **Title:** This release can’t be cleared here
- **Text:** “{release}” is {state}. Unschedule it in Releases first, then clear it.

### Staged documents cleared · Notice · Toast

- **Title:** Staged documents cleared
- **Text:** “{release}” was deleted, with its versions.

### Release archived, not deleted · Warning · Toast

- **Title:** Release archived, not deleted
- **Text:** “{release}” was archived. {error}

### Couldn't clear · Error · Toast

- **Title:** Couldn’t clear the staged documents
- **Text:** Nothing was changed. {error}

## A document's search

The footer of the dialog a field's "Browse taxonomy tree" opens (#304, D98), worded in
`core/autoTag/documentFooter`. Each is one line beside its icon, with no title. *In the dialog* means
the copy is in the code, quoted exactly. {queries} is "{n} searches.", or "1
search.", with "up to" before it where the cost is a ceiling.

**What stops a search** (#304, piece 3) is at the end of this section.

### A document's search cost · Notice · Inline

- **Text:** Finding matches will use {queries}
- **Once found:** Rank matches once document embeddings are updated. Uses {queries}
- **When the countdown ends** (Andy, 2026-12-24): Rank matches based on dataset embeddings
  for more detailed recommendations. Uses {queries}
- **Purpose:** A search is always costed before it's run (D46). Beside Find matches, or Rank
  matches, which counts down, "Rank matches in {seconds}", until Sanity should have embedded the
  last edit (D96).
- **Status:** In the dialog.

### A document's matches to refresh · Notice · Inline

- **Text:** Refresh to update matches based on document edits. Uses {queries}
- **Purpose:** The field shows matches scored before the document's text last changed (D99). Beside
  Refresh matches.
- **Status:** In the dialog.

### A document's search, uncalibrated · Caution · Inline

- **Text:** Concept scheme is not yet calibrated. AutoTag recommendations may be less accurate. Uses
  {queries}
- **Once found:** the same without the cost, and no button until the text changes: there's nothing to
  rank with.
- **Purpose:** Find matches needs no calibration, but Strong and Good do (D96).
- **Status:** In the dialog.

### A document's search in progress · Notice · Inline

- **Title:** Finding matches, or Refreshing matches, then Ranking matches.
- **Beside it:** {spent} of {n} searches, or "of up to {n}". Then a bar, and Cancel.
- **Purpose:** Closing the dialog doesn't stop it, and it shows its progress when the dialog opens
  again.
- **Status:** In the dialog.

### A document's matches up to date · Notice · Inline

- **Text:** Tag recommendations are up to date.
- **Purpose:** The matches are refined, here or by a scheme's run, and nothing has changed since, so
  there's no button (D99).
- **Status:** In the dialog.

### No match for this field · Notice · Inline

- **Text:** No strong or good matches for this field.
- **Purpose:** Refining can leave a field with no chip in its tree, though Find matches showed one. In
  place of "up to date", so a paid search doesn't look like it did nothing (Andy).
- **Status:** In the dialog.

### A document's search not available · Error · Inline

- **Text:** AutoTag configuration is not available.
- **Purpose:** The setup stops matching, which an author can't fix from here, so there's no button.
- **Why** opens from its icon: "Why a search isn't available", below.
- **Status:** In the dialog.

### What stops a search

*Settled with Andy, 2026-12-24, and built (#304, piece 3).* One line shows at a time, the first that
applies in this order: a search in progress; not available; no concepts; no text; failed; not saved;
then the lines above.

**Saved matches come first.** While a document's saved matches are of its text there's nothing to search
for, so none of the lines about setup shows over "Tag recommendations are up to date."

**An edit ends "not saved".** The matches are then of an earlier text, so the line goes back to
refreshing them: a role that can't save can still search. *Followed, not asked.*

**Details open from the line's icon,** above it, in the scheme page's own box (`DetailsPopover`), for
failed, not saved and not available. "Copy agent instructions" buttons join them with #310.

**Left without a message (Andy):** a document not embedded yet, whose countdown starts again with its usual
line, and a dataset whose embeddings are updating, which is brief. A search stays on offer in both.

### A document with no text · Notice · Inline

- **Text:** This document has no text to match yet. Add a {Title} or {Body} to find matches.
- **Beside it:** Find matches, off.
- **Purpose:** AutoTag reads the content fields of every AutoTag field on the document, `title` and `body`
  by default. They're named by their titles in the schema, so an author knows where to write. One the
  type doesn't have is left out, and with none of them there it's the first sentence alone.
- **Status:** In the dialog.

### A field with no concepts · Notice · Inline

- **Text:** This field has no concepts to match yet.
- **Beside it:** no button.
- **Purpose:** The scheme has no concepts that can be tags, or the field's branch has none. An author
  can't fix either from here.
- **Status:** In the dialog.

### A document's search failed · Error · Inline, then details

- **Text:** Matches couldn’t be found. Verify your connection and try again. Uses {queries}
- **Refreshing, or ranking:** Matches couldn’t be refreshed. · Matches couldn’t be ranked.
- **Beside it:** the same button, to try again.
- **Details,** from the line's icon: **The last search failed.** {error} Searches already sent still
  count toward your plan.
- **Purpose:** The matches already showing stay. A search is never retried on its own, since each is
  billed (D24). During a countdown its line shows instead: there's nothing to try yet.
- **Status:** In the dialog.

### A document's matches not saved, by role · Warning · Inline, then details

- **Text:** Your role can’t save these matches, so they’ll be gone when you reload Studio.
- **Beside it:** no button.
- **Details:** **These matches weren’t saved.** Ask someone who can publish to refresh this document’s
  matches, or ask an administrator to give your role Publish access to skosConceptAutoTag documents.
- **Purpose:** AutoTag's records aren't drafts, and Sanity's docs say writing anything but a draft takes
  Publish access. So its Contributor role would meet this on every document, and only Enterprise plans
  can change a role, which is why asking a colleague comes first. The author's own tags are saved
  separately, and aren't affected. *From the docs and the code: not tried as a Contributor.*
- **Known by** the `insufficientPermissionsError` type Sanity gives the refused write, as Studio's own
  code tells it. Any other refusal is "for now", below, with its error.
- **Status:** In the dialog.

### A document's matches not saved, for now · Warning · Inline, then details

- **Text:** These matches weren’t saved. Saving again uses no searches.
- **Beside it:** Save matches.
- **Details:** **These matches weren’t saved.** {error}
- **Purpose:** Anything else that stops the write, such as a dropped connection. The scores are still
  held, so they can be saved again free; otherwise the next person to open the document would pay to
  search again.
- **Status:** In the dialog.

### A document's matches not saved, of an earlier version · Warning · Inline, then details

- **Text:** These matches may be of an earlier version, so they weren’t saved.
- **Beside it:** no button.
- **Details:** **These matches weren’t saved.** The text Sanity has embedded for this document doesn’t
  match its text here. You can still use these matches, but they’ll be gone when you reload Studio.
  Refreshing the scheme’s matches ranks this document again.
- **Purpose:** D120: Rank matches stops once for this, then ranks what's there. It used to say the
  matches were up to date.
- **Status:** In the dialog. Drafted.

### Why a search isn't available · Error · Details

- **The line stays Andy's:** AutoTag configuration is not available.
- **Details,** from the line's icon, in the panel's own words for each: embeddings are off
  (`embeddings-off`); the index has an error (`embeddings-error`); the projection leaves out the
  document's type (`types-not-projected`) or the concepts (`concepts-not-projected`). For a scheme that
  couldn't be read: **The concept scheme couldn’t be read.** {error}
- **Purpose:** An author can't fix these, but can tell someone who can, and a search would be spent on
  nothing. The settings are read again as the dialog opens on one, since they change outside Studio.
- **Status:** In the dialog.
