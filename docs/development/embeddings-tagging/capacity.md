# AutoTag at scale: capacity notes for the user docs

*Written 2026-12-12, for the feature documentation. Users ask whether AutoTag works on large
content collections. These are the facts to answer from, each marked **measured** (on the dev
corpus, `autotag`), **documented** (in Sanity's docs, as read on 2026-12-12) or **projected** (worked
out from the two). Re-check the documented limits before publishing: Sanity's numbers can change.*

## The short answer

- **One semantic search scores at most 200 documents** (**measured**, D62, 2026-12-18): the 200
  nearest to its query, the concept's own document among them. Every other document in scope
  comes back with a score of 0, and no error. AutoTag's engine assumed a search scores every
  document in scope, so as built it's right only while each forward search covers 199 documents
  or fewer: a collection of up to 199 documents. Past that, the zeros were taken as scores, the
  calibration's floor fell to 0, and most tags were chosen among zeros (D62, measured offline).
  Since D63 a zero is never a score. **Since D64 (Andy, 2026-12-18), every forward search goes
  in groups of 199 and the concept's own document,** so every document in scope is scored, and
  the search cap's default is 1,000.
- **What a run costs grows with the collection and the taxonomy, and fastest with both.** A run
  that calibrates spends one semantic search per concept that can tag for every 199 documents:
  36 concepts cost 36 searches up to 199 documents, 216 at 1,000 and 936 at 5,000 (**measured**
  offline against Sanity's cap, D64). A later run spends only on what changed: concepts whose
  text changed, and documents added or edited since they were last scored, which a batch scores
  concept by concept for about one search per concept for every 199 of them (D65). A run where
  nothing changed spends nothing.
- **Several hundred documents is comfortably inside every limit.** Thousands work too, with two
  changes planned (below).
- **One release holds at most 1,000 documents,** so a staging that changes more needs to go in
  rounds. That's covered in "Staging" below.

## Cost

| | |
|---|---|
| A run that calibrates | One search per candidate concept for every 199 documents in scope (D64): one semantic search scores at most 200 (D62), so each goes in groups of 199 and the concept's own document. **Measured:** the first pass on `autotag` spent 36 searches on 36 concepts over 73 articles; offline, against a search that applies Sanity's cap, 216 over 1,000 documents and 936 over 5,000, with the same tags as scoring every pair |
| A run that covers changes | An edited or new concept is searched over every document: one search for every 199 documents. Changed documents are scored the cheaper of two ways (D65): from their own text, each one's chunks and its shortlist; or narrowed, every other concept over just them, one search per concept for every 199 changed documents. Never more than a full pass, and one that would cost as much becomes a full pass (D41). **Projected** by the planner at 5,000 documents and 36 concepts, two chunks each: one edited article 17 searches (shortlisted), 5 to 100 edited articles 36 (narrowed), 500 cost 108, 1,000 cost 216, where a full pass costs 936. A document with a branch field also shortlists its branch (D58): **measured** offline on `autotag`, an edited article with one branch field spent 18 to 20.5 searches in place of 16 |
| A run with nothing changed | No searches: matches are rebuilt from stored scores (**measured**, D23, D33) |
| Tuning the matches | No searches: the strictness level and the counts work on stored scores, at staging (D41) |
| What a search counts against | The organization's monthly semantic-search quota (**documented**), one read per search, not per document scored (**measured**: the organization logged 43 reads on 2026-12-07, a day of 41 recorded searches, 36 of them the first pass, which scored 2,628 pairs) |

## What AutoTag stores

- **Per concept, a record of its best matches:** each document keeps the scores of its 12
  best-matching concepts, filed under those concepts, and of its existing tags (D43). A scheme
  with 12 concepts or fewer stores every pair. **Measured:** 73 articles stored 876 scores,
  exactly 12 each, about 125 bytes per score. The largest record held 54 entries: one concept was
  in the best 12 of 54 of the 73 articles.
- **A field filtered to a branch adds its branch's best 12** for each document that has the field
  (D58, 2026-12-17), so the field can be filled from stored scores. It adds at most 12 per
  document, fewer where the branch is small or its best are already among the document's best 12.
  **Measured** on `autotag`'s first pass with one branch field per article: 14.4 to 17.0 scores
  per article, from 12, and 191 to 223 KB of record writes, from 162 KB. A synthetic full pass
  of 10,000 documents with one branch field of 8 members kept 17.3 per document and wrote 44% more:
  13 requests in place of 9, each still under 3.5 MB. Six branch fields over 34 of 36 concepts kept
  34 per document.
- **Each score names the schemes that kept it** (D39, 2026-12-14), since a concept can sit in
  several schemes. **Measured** after the backfill: 149 bytes per score on `autotag`, whose scheme
  id is 24 characters. A scheme with a UUID id, as Studio creates them, makes it about 175 bytes,
  so about **2 KB per document** in all. A document tagged from several schemes that share
  concepts keeps up to 12 scores for each.
- **Per scheme, the calibration:** a handful of numbers. It's the same size for any collection.

**Projected:**

| Documents | Scores stored | Largest concept record, worst case | Written by one run that calibrates |
|---|---|---|---|
| 500 | 6,000 | about 90 KB | about 1 MB |
| 1,000 | 12,000 | about 175 KB | about 2.1 MB |
| 2,500 | 30,000 | about 440 KB | about 5.3 MB |
| 10,000 | 120,000 | about 1.75 MB | about 21 MB |

At about 175 bytes per score, one scheme. Before D39 it was about 125.

**Saving as a run goes** (D66, D67, 2026-12-18): about every 200 searches, a run saves the
rounds it finished since the last save, appending their entries rather than setting each record
whole again, in requests by document so a save that lands partway leaves each document whole or
untouched. **Measured** offline, a full pass of 10,000 documents at 36 concepts, 1,836 searches,
saved every ~200 searches: 8 saves wrote 12.9 MB, the largest 1.62 MB, against 57.6 MB had each
save set its records whole. The write at completion, 13.4 MB, is the same either way.

## Limits that apply

| Limit | Value (**documented**) | What it means for AutoTag |
|---|---|---|
| Document size | 32 MB | A concept record reaches it at roughly 180,000 documents. No concern |
| Attributes | Counted per unique field path, not per array item (1,000 per document on Free and Growth) | Stored scores add no attributes as they grow. No concern |
| Mutation request body | 4 MB | **Split since #274 (D57):** a run's record writes go in requests under 3.5 MB, the scheme record's last. **Measured** offline on synthetic full passes, 36 concepts, UUID ids: 1,000 documents write 2.06 MB, in 2 requests; 2,500 write 5.14 MB, in 3, the largest 3.42 MB; 10,000 write 20.5 MB, in 7, the largest 3.43 MB, its largest record 0.58 MB. Before #274 it was one request, which failed around 1,900 documents. A drafts staging's record (D55) is written whole too: an entry is 182 bytes for a field with no tags before, 653 with four, 1,125 with eight (**measured**, 2026-12-17), so one write fails somewhere between about 3,500 and 22,000 documents, and stagings add up in it until undone or published |
| Query time | 1 minute per query | **Measured** (D62): a forward search over 1,500 documents took 0.5 s scoped by type, 0.9 s scoped by their 1,500 ids. No concern |
| Run time | None documented | **Measured** (D64): a grouped search, 199 documents and the concept's own, takes 0.21 to 0.30 s, a median of 0.27. Searches go one at a time (D24), so 216 take about a minute and 936 about four. Users can work elsewhere in Studio meanwhile (D25), and the tab should stay open: closing it stops the run. Since D67 a run saves what it finished about every 200 searches, about a minute's worth, and a cancel or a failure saves every round it finished, so a closed tab loses at most the last minute or so. **Measured** offline (D66) at 1,000 and 5,000 documents and 36 concepts, a run stopped about 60% in, its finished rounds saved, then refreshed, lost only the 21 searches of the round it was in, and tagged exactly as one that never stopped |
| Documents a semantic search scores | No cap documented: the embeddings and GROQ function pages name none, and give `text::semanticSimilarity` no options (read 2026-12-18) | **Measured (D62): 200 per search, fixed:** the nearest 200, the concept's own document among them, whatever the scope (199 of 1,500 probes scoped by type or by id, 199 of 400 scoped by id). Every other document comes back with `_score: 0`, no error. The 200 is approximate at its edge: scoped by type and by id, one document near the boundary scored in one and not the other |
| Documents per dataset | Free 10,000; Growth 25,000, or 50,000 with the add-on (**documented**, 2026-12-17). Drafts and release versions count | Staging adds a draft, or a release version, for every document it changes that hasn't one. A Free project of 6,000 documents staging 5,000 would pass 10,000, and the creates past it would be refused |
| Embedded text | 10 chunks per document; "later chunks are dropped" | Very long documents are matched on their opening sections |
| Document versions per release | 1,000 | Staging that changes more than 1,000 documents can't fit one release. See "Staging" |
| Mutation rate | 25 requests per second, per IP, for mutations and actions together | Staging, undo and publish send one request per document, each waiting for the last, so well under it. That also makes a large staging slow, minutes per thousand documents, with the panel open (D25) |

## Calibration

**Decided (Andy, 2026-12-14, D41):** every run covers every field AutoTag can tag, and the
selection decides only what's staged. A subset can skew a calibration for the other types tagged
from the same scheme, and it never improves one.

- **Thresholds come from a strictness level,** the share of documents that land a strong match,
  worked out from stored scores at staging, with no searches. So a large collection can be tuned as
  often as wanted, for free.
- **A paid recalibration is advised only** after a thin first run (fewer than 20 documents) or a
  change to Sanity's embedding model. It costs a full pass: one search per concept.

**Measured:** more of the same kind of content barely moves a calibration. Calibrated on 27% of an
eventual collection, the held thresholds still caught 12–19% of all pairs for good matches (target
15%) and 3.5–7.0% for strong ones (target 5%).

## Staging

**Documented** (Content Releases user guide and document flow, read 2026-12-12):

- **A release holds at most 1,000 documents,** and its documents' JSON may not exceed 100 MB in
  all.
- **"Your plan dictates how many active releases your organization can have at a time."** The docs
  give no numbers per plan, and describe Content Releases as available on certain Enterprise
  plans. Every dataset is also capped at 200 active releases. Archived and published releases
  don't count as active.
- **A document can have versions in more than one release.** Releases that share documents publish
  in order of their release time.
- **Large releases publish in batches,** not in one transaction.

**Built (#273, D56, 2026-12-17): rounds of at most 1,000 documents,** to a release or to drafts,
in the order the run read them. Staging says how many are left for the next round, and the panel's
next selection picks them up. Before #273, staging put every changed document into one release, so
past the 1,000th each version was refused and reported failed.

**A round stops cleanly** when the same error repeats for five documents in a row, and says what
it was and how many weren't tried: a dataset at its document limit, a release past its 100 MB, a
rate limit. The release's 100 MB isn't counted ahead; it's left to that stop.

**What fits today:** a staging that changes up to 1,000 documents goes into one release. AutoTag
stages one release at a time from the panel (D36), so it needs only one active release on any plan.

**Decided (Andy, 2026-12-12): stage in rounds.**

- **A round takes up to 1,000 documents,** or fewer when they'd pass the release's 100 MB first.
  The panel says how many remain.
- **Once that release is published, archived or cleared,** Stage is available again for the rest.
  The matches are rebuilt from stored scores, and documents already tagged drop out.
- **A type with 1,500 documents to change takes two rounds,** still with one active release at a
  time.

**Rounds survive closing the window.** Nothing a later round needs is held in the browser:

- **The scores are written** when a run's searches finish, before anything is staged (D24).
- **The staged release is kept** on the scheme record (D36).
- **What remains is worked out again** each time the panel opens, from the stored scores and each
  document's current tags.

So a user can stage a round, close Studio, publish the release days later, and come back to stage
the next. Two moments do depend on the window:

- **While a run is searching,** closing it ends the run. Nothing is written, and the searches
  already sent are spent (D24). The browser asks first.
- **While a round is staging,** closing it leaves the release with the documents staged so far. The
  rest come in the next round.

**To check when building rounds:** a document with an unpublished draft. Its staged version is
seeded from the draft (D7). If publishing the release leaves the draft without the new tags, the
panel, which reads drafts, would propose that document again in the next round. Measuring it needs
a test write to `autotag`.

**Beyond a few rounds** (tens of thousands of documents), staging through releases stops being
practical, though matching itself still scales. Applying tags in bulk, for example with a migration
script, would be the different tool.

## Staging to drafts (D53–D55)

Where the project has no Content Releases, a run's tags go to each document's draft (D53). Sanity
confirmed (2026-12-17) that creating releases through the API on such a plan is a bug.

- **Rounds of 1,000 here too** (Andy, 2026-12-17, #273), though drafts have no cap of their own: it
  bounds a staging's time, its extra drafts against the plan's documents per dataset, the drafts
  record's 4 MB write, and a reviewer's load.
- **A drafts round waits until the last is settled:** until no draft AutoTag made is still
  unpublished and untouched. Drafts left to their editors don't hold it up, and drop out of the
  record. So the record holds at most about one round: 1,000 entries, about 1.1 MB at worst,
  well under 4 MB.
- **Still bounding it:** the plan's documents per dataset, which drafts count toward; a round adds
  at most 1,000 at a time, and a dataset at its limit stops the round cleanly.
- **Checked live on `autotag` (2026-12-17),** three articles, no search: an edit on a draft id
  makes the draft from the published document, copying it whole, and leaves the published one as
  it was; a request's `transactionId` is the draft's `_rev` after it; `document.discard` removes a
  draft; and `ifDraftRevisionId` refuses to publish a draft edited since. Everything was restored
  afterward.
