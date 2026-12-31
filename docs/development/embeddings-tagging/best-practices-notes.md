# AutoTag best-practices notes

*Started 2026-12-18. Raw material for documentation, for people and for agents: everything in a
Studio's configuration, embeddings projection or taxonomy that leads AutoTag to poor results, or
none. A developer should be able to hand an agent this file and say "check our setup against
it". It isn't structured as documentation yet. Each note says what to check, why, and how to fix
it, with the decision behind it, so the facts can be checked again before they're published.*

*Sanity's limits and behavior change. Notes marked **measured** were measured on this repo's dev
project. Re-check **documented** ones against Sanity's docs before publishing.*

## The embeddings index

- **Embeddings must be on for the dataset, and `ready`.**
  - *Check:* the dataset's embeddings settings (the project API's
    `/datasets/<name>/settings/embeddings`): `enabled: true`, `status: "ready"`.
  - *Why:* every match is a semantic search against the index. While it's `updating`, a run
    would mix old and new embeddings, so AutoTag waits.
  - *Fix:* turn embeddings on in the project's settings, and wait for `ready` after enabling
    them or changing the projection. (`readiness`: `embeddings-off`, `-updating`, `-error`.)
- **The user running AutoTag needs to read the embeddings settings.**
  - *Why:* without them AutoTag can't say whether the index is ready or what it embeds, and
    warns instead (D2, `settings-unknown`).
- **An author who ranks a document's matches needs to publish `skosConceptAutoTag` documents.**
  - *Check:* the roles that tag documents have Publish access to that type. Sanity's Contributor role
    writes only drafts, and AutoTag's records aren't drafts.
  - *Why:* without it the matches show, but can't be saved. They're gone on a reload, and the next
    person to open the document pays to search again (#304).
  - *Fix:* have someone who can publish refresh those documents, or run the scheme's refresh, which
    scores them all. A custom role can be given the access, on Enterprise plans.
  - *From Sanity's docs* (**documented**): not tried as a Contributor.
- **Searches are billed.** Each semantic search is one read of the organization's
  `embeddings-reads` quota, whatever it scores, and overage is billed (Andy was charged). The
  quota is per organization, shared by every project in it.

## The projection

The projection decides what text stands for each document in the index. It matters more for
AutoTag's results than any setting.

- **Set it with the Sanity CLI,** from the Studio's folder (in this repo, from the root, prefix
  with `pnpm --filter studio exec`):

  ```bash
  sanity datasets embeddings enable <dataset> --projection '{ _type == "skosConcept" => { prefLabel, definition, example }, _type == "article" => { title, shortDescription, body } }' --wait
  ```

  - *Naming:* one branch per type: the concepts, with exactly the three fields matching reads, and
    each type AutoTag tags, with the fields that carry its text and never its tag fields (below).
  - *On a dataset that already has embeddings,* `enable` replaces the projection. Re-embedding is
    free (`embeddings-writes`), and every document of a changed type is embedded again.
  - *`--wait`* returns only once processing is done. Without it, wait a few minutes: the status
    reads `ready` while documents are still being embedded (D62), so it can't say when they are.
  - *Check it:* `sanity datasets embeddings status <dataset>` gives the status; the panel reads
    the projection itself, and its setup checklist ticks "Include the tagged types and concepts in
    the embeddings projection" once the projection covers them (D74). No Studio reload is needed:
    the panel reads the settings again when it opens and, while they stop a run, when you come
    back to its browser tab (D75). A tick doesn't mean the documents are embedded yet: that's what
    `--wait` is for.
  - *The same command enables embeddings in the first place;* `sanity datasets create <name>
    --embeddings --embeddings-projection '…'` does it when creating a dataset.

- **Use a projection, and make it one type-conditional object projection.**
  - *Check:* the settings' `projection` is set, and is a single `{ … }`, such as
    `{ _type == "skosConcept" => { prefLabel, definition, example }, _type == "article" => { title, shortDescription, body } }`.
  - *Why:* with no projection, every document is embedded whole: system fields, references, tag
    fields and all, which weakens matches (`no-projection`). AutoTag refuses a projection that
    isn't one object projection rather than build a query around it.
- **Name every document type AutoTag tags. AutoTag won't run without it.**
  - *Why:* Sanity's docs say a type the projection leaves out isn't embedded. **Measured on `dev`
    (D74):** its articles, left out, scored 0 against every concept, so a first run had nothing to
    calibrate from. D19 had measured the opposite on `autotag`, where a left-out type was scored
    by its own text, perhaps because those documents were written after embeddings were turned
    on; it can't be relied on. Since D74 a tagged type left out stops a run (`types-not-projected`).
- **Name the concepts, with exactly the fields matching reads:** `prefLabel`, `definition`,
  `example`.
  - *Why:* each concept's query is its label, definition and example, in that order, and its own
    document's score against that query anchors every score of it (`./scale`). Concepts left out
    stop a run (`concepts-not-projected`, D74), for the same reason as a type.
- **Leave scope notes out of the projection.** AutoTag doesn't search with them (D103).
  - *Why:* a scope note often says what a concept isn't. Embedded, it lets a document's own text
    find the wrong concept, in Find matches and in a refresh's shortlist. It also adds text to the
    concept's document that its query doesn't have, so its score against itself isn't like for like.
  - *What it costs to leave one in:* a projection with `scopeNote` still runs. Only concepts that
    have a scope note are affected.
  - ***Measured* on `autotag` (D103):** without them, 166 of Human Past's 167 tags stayed. Its scope
    notes all say what a concept includes, so what's gained where one says what it isn't is unmeasured.
- **Keep tag fields out of the projection.**
  - *Check:* no field AutoTag writes appears in what the projection outputs for its type, under
    its own name or renamed. **Documented** (read 2026-12-24): a projection can't expand references, so
    a tag's label can't be folded into another field.
  - *Why:* tagging then changes what's embedded (D41). Every document tagged counts as edited, so
    the next refresh searches it again, and its own tags push its matches toward the concepts it
    already holds (`tags-embedded`). AutoTag catches the field by name only.
- **Project a type's most telling text first.**
  - *Why:* **documented:** Sanity embeds at most 10 chunks per document, and drops the rest. Long
    documents are matched on their opening sections. A title and summary before the body keeps
    the best text in.
- **Expect a projection change to cost a refresh.**
  - *Why:* AutoTag fingerprints what the index embeds of each document, so a new projection makes
    every document of the changed types look edited. Changing it for many types at once can cost
    a full pass: one search per concept.
- **A projection change can move scores, even for types it didn't change.**
  - ***Measured* on `autotag` (D82):** re-enabling the projection to add posts and pages left the
    articles' branch as it was, yet the refresh after it found 30 of 36 concepts' scores against
    their own documents moved, by a median of 0.053, and the articles' scores with them (Benin
    Bronzes against Museums, 0.628 to 0.538). Re-embedding the unchanged types, or a model change
    on Sanity's side in the same window: nothing measured tells them apart.
  - *What AutoTag does:* its model check (D59) holds the change and advises Recalibrate, a full
    pass. Until then, matching runs on the old calibration against the new scores.
  - ***Measured* again on `autotag` (D103):** taking `scopeNote` out left the 29 concepts whose text
    hadn't changed within 0.006 of their scores against their own documents, under the model check's
    0.01. So embedding everything again doesn't always move them.
  - *Fix:* recalibrate after a projection change once the panel advises it, at a full pass's cost. A
    refresh that searches only new or edited concepts can't tell, since it compares none of the rest.
- **Open question:** AutoTag's own records (`skosConceptAutoTag`, `skosConceptSchemeAutoTag`)
  may be embedded whole by the fallback D19 saw on `autotag`, which `dev` doesn't show (D74).
  They never touch AutoTag's results, which are always filtered by type or id, but an unfiltered
  semantic search elsewhere could meet them.

## Concepts and schemes

- **Publish concepts, and the scheme, before matching.** Only published concepts are evaluated
  (Andy, 2026-12-18, #289), as the field input offers only published concepts: the published
  scheme's members, with their published text, whatever the panel's view. A concept that
  exists only as a draft, or that only the scheme's draft names, is left out; one with
  unpublished changes is matched on its published version until they're published. The panel
  says what it leaves, and asks before a run.
  - *In a release's view,* concepts changed or added in the release are evaluated only once it's
    published: whether Sanity embeds release versions isn't documented, or measured.
- **Give every concept a definition and an example.**
  - *Why:* the research found that genus–differentia definitions ("a kind of X that Y") and
    short, typical examples improved matches more than any ranking rule. A concept with only a
    label still tags, more weakly (`no-definition`, `no-example`).
  - **They do different jobs. The definition explains, and tells concepts apart. The example
    demonstrates, and finds content like itself** (Andy, 2026-12-25).
  - ***Measured* on three demo packages (171 searches,
    [`query-text-experiment.md`](../demo-packages/query-text-experiment.md)):** without definitions,
    each concept ranked documents about as well, but AutoTag chose between concepts less well:
    precision fell from 46% to 42%, and recall from 65% to 62%. On one package, without examples,
    results held at the default settings and the strongest matches got a little worse.
  - *Fix:* for a concept that misses its documents, rewrite the example to read like them. For
    concepts confused with each other, sharpen what sets each apart in their definitions.
  - ***Measured* on `autotag` (D96):** searched from the document's side, a concept with only a label
    tends to match everything a little. Dendrochronology, label only, came in the top five for 13 of
    19 articles and was meant for one. To be measured again once it has a definition and example.
- **Keep each concept's label, definition and example under about 2,500 characters together.**
  Scope notes don't count: they aren't matched on, so they can be written for people (D103).
  - *Why:* a semantic query is read to about that length (the research); the rest is ignored
    (`too-long`).
- **Pin a grouping concept you want kept on a document.** By default AutoTag doesn't score a top
  concept that has narrower ones, and replaces one tagged by hand when a narrower concept earns a
  place (D119).
- **Decide what top concepts are.**
  - *Check:* the scheme's top concepts, and the `topConcepts` rule in `autoTag.rules`.
  - *Why:* by default (`'leaves'`) a top concept with narrower concepts is a grouping term and
    never a tag; a top concept with none, as in a flat scheme, is a tag (D11). If grouping top
    concepts should tag too, set `topConcepts: 'always'`; if no top concept should, `'never'`.
- **A field never holds a concept beside its own broader concept,** by default
  (`specificity: 'narrower-wins'`). If a field should be able to hold both, set
  `specificity: 'off'`.
- **A concept that never matches anything** may be a structural term, a gap in the scheme, or
  outside the content's subject (D37, D41). Recalibrating doesn't fix it; better text, or a
  different scheme, might.
- **A new or edited concept isn't matched until its own document is embedded.** Right after
  creating or editing concepts, a refresh may skip them for want of a self-match. Refresh again
  once embeddings are `ready`.
- **A concept in several schemes** keeps one record of scores, shared, and each scheme keeps
  its own choices of what to keep (D39). Editing it re-scores it for every scheme.

## Fields

- **Turn AutoTag on per field, in its filter helper:**
  `schemeFilter({schemeId, autoTag: true})`, or `autoTag: {contentFields: ['summary', 'body']}`.
  The plugin itself needs `taxonomyManager({autoTag: true})`, or `{autoTag: {rules, searchCap}}`.
- **Name the content fields a document's text is in.**
  - *Check:* `contentFields` names fields that exist and hold the document's main text. The
    default is `['title', 'body']` (D96), and one a type doesn't have is skipped.
  - *Why:* a changed document is matched from its own text: its content fields are chunked and
    searched to shortlist concepts, which costs a search per chunk. A document with no text in
    those fields can't be shortlisted, and is matched by a search per concept instead, so an
    update that touches such documents costs a full pass. Portable Text is split at its
    headings, in chunks of up to 2,000 characters (D15).
- **Give array fields a `Rule.max`.**
  - *Why:* AutoTag reads it as the field's limit (D5). With none, the panel's max applies.
- **Point a branch filter at a branch the scheme holds, with terms beneath it.**
  - *Check:* `branchFilter({schemeId, branchId})`: some concept in the scheme carries `branchId`
    as its `conceptId`, and has narrower concepts within five levels.
  - *Why:* a branch field takes only the branch's terms, not the branch concept itself (D44).
    A branch no concept carries, or one with nothing beneath it, leaves the field nothing to
    propose, in AutoTag or in its own input (`branch-missing`, `branch-empty`).
- **Every branch field adds to what's stored and to what an update costs** (D58).
  - *Why:* each document keeps its best 12 concepts in each branch its fields use, beside its
    best 12 overall: up to 12 more scores per branch field. A changed document also shortlists
    each of its branches, so an edited article with one branch field cost 18 to 20.5 searches in
    place of 16 (**measured** offline on `autotag`). Branch fields that together cover most of a
    scheme make every edit cost a full pass.
- **Read-only fields are skipped when staging.** A `readOnly` function is checked per document
  (D35).
- **A type that publishes on edit (`liveEdit`) can't be staged to drafts,** and is skipped there
  (D54).
- **A custom reference `filter` must take one argument.** The inputs treat a zero-argument
  filter as misconfigured.

## Search cost and the cap

- **Large collections and large taxonomies need more searches, and the two together need many
  more.** Tell users early (Andy, 2026-12-18). A semantic search scores at most 200 documents
  (D62), so a first run, or a recalibration, searches each candidate concept once for every 199
  documents:

  | Candidate concepts | 200 documents | 1,000 | 5,000 | 10,000 |
  |---|---|---|---|---|
  | 36 | 72 | 216 | 936 | 1,836 |
  | 100 | 200 | 600 | 2,600 | 5,100 |

  Searches cost little for now: Growth includes 1,000 a month, for the organization. Later runs
  search only what changed: an edited article about 17 searches, and a batch of new or edited
  documents about one search per concept for every 199 of them (D65), 108 for 500 at 36
  concepts. A run where nothing changed costs nothing. The panel's estimate
  counts the groups (D64).
- **Why it's worth it:** grouped forward searches are the cheapest way to consider every
  document for every concept. Scoring each document from its own text costs at least one search
  per document: 5,000 or more for 5,000 articles, against 936 grouped at 36 concepts. And once
  documents are tagged, similarity between them can be worked out from their tags by ordinary
  algorithms, for free, rather than by a semantic search at every build or visit.
- **Large runs take minutes, and Studio should stay open until they finish.** Searches go one at
  a time, each about 0.27 seconds (**measured**, D64): 216 take about a minute, 936 about four.
  Users can leave the pane and work anywhere else in Studio meanwhile (D25). A run saves what it
  finished about every 200 searches (D67), so closing or reloading the tab loses at most the last
  minute or so, and the next refresh picks up the rest; the searches already sent still count
  (D24). Canceling loses only the round in progress. Plan a first run, or a recalibration, of a
  large collection for a time the tab can stay open anyway: a first run stopped partway
  calibrates from what it finished, and has no floors until a full pass completes.
- **A run stopped partway searches its changed concepts again in full.** A concept whose text
  changed is saved only once all its rounds finish (D66), one search per 199 documents. Editing
  many definitions at once, then refreshing a large collection, is the run to leave the tab open
  for.
- **Raise the cap for a very large run.**
  - *Check:* `autoTag.searchCap` against the table above: 1,000 by default since D64 (Andy,
    2026-12-18), 100 before.
  - *Why:* a run over the cap is refused (D22). The panel shows a run's cost before it spends.
- **An update that would cost as much as a full pass becomes one** (D41): the same searches,
  widened to every document. It recalibrates too (D95).

## Calibration

- **Calibrate on at least 20 documents.** A first run over fewer is thin; AutoTag advises
  recalibrating once 20 are in scope (D14, D37).
- **Otherwise, recalibrate only when advised.** More content of the same kind barely moves a
  calibration (D37), and recalibrating nudges every score, so a few borderline tags can change
  though no content did (D41). AutoTag also advises it when Sanity's embedding model seems to
  have changed (D59), and checks Recalibrate for you. A refresh that needs every search anyway
  recalibrates with them (D95), which in a small scheme is most refreshes.

## Staging

- **Content Releases are needed to stage into a release.** **Measured (D53):** Studio offers
  releases when the project's `/features` list includes `contentReleases`. Without it, or with
  the workspace's `releases: {enabled: false}`, AutoTag writes drafts instead. Creating releases
  through the API on a plan without Content Releases is a bug, by Sanity's account, and not to
  be relied on.
- **Staging goes in batches of at most 1,000 documents** (D56), and a drafts batch waits until the
  last is published or undone. Drafts with unpublished edits of someone's own don't hold it up:
  Publish leaves them to be published by hand, and Discard takes out only AutoTag's tags (D91).
  - *Filter and sort* (D85) chooses a smaller batch: newest created, recently updated or oldest
    first, optionally only documents with no tags yet in the chosen fields. Smaller batches keep
    each review manageable; the rest wait for the next.
  - *A type that publishes on edit* (`liveEdit`) can't be staged to drafts at all, since a draft
    can't hold its changes: where staging goes to drafts, it can't be chosen.
- **Leave room under the plan's document limit.** **Documented:** drafts and release versions
  count toward documents per dataset (Free 10,000; Growth 25,000, or 50,000 with the add-on). A
  round adds up to 1,000.
- **One release at a time per scheme** (D36): clear, publish or archive it before staging again.

- **Edits don't have to mean a refresh.** AutoTag goes on tagging an edited document or concept from
  its last scores, and Match counts them. A new title or a copy edit seldom changes what matches;
  a rewrite, or a new definition for a concept used widely, can. New documents and concepts always
  need a refresh, which scores the edits too (D94).

## Scale

- **Records take about 2 KB per document per scheme** (D39), more with branch fields (D58).
  Writes go in requests under 3.5 MB (D57).
- **One semantic search scores at most 200 documents** (**measured**, D62): the 200 nearest to
  its query, which all the evidence says are its 200 highest-scoring. Every other document in
  its scope comes back with a score of 0, and no error. Sanity's docs don't say so.
  - *For a search box,* that's all it needs: the best 200.
  - *For a question asked of every document,* such as "which concepts fit each one?", one query
    per concept can't answer it once a concept fits more than 199 documents. A concept's 201st
    document isn't anyone's 201st-best tag: it may be a document whose best tag that concept is.
    In the dev corpus, Dendrochronology tags 27% of articles; at 5,000 articles that's about
    1,370 documents, and 30 of its 36 concepts would each fit more than 199. That's why AutoTag
    searches in groups of 199. Checks run in GROQ never meet the cap.
  - *AutoTag* sends every forward search in groups of 199 and the concept's own document
    (D64), so every document in scope is scored, takes no score of 0 as a score (D63), and lists
    any document it still couldn't score, such as one not embedded yet.
- **The embeddings status doesn't say whether new documents are embedded yet.** It stayed
  `ready` while 1,500 documents were added (D62). Sanity's docs give the lag as usually under a
  minute per update.
