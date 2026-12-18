# AutoTag at scale: capacity notes for the user docs

*Written 2026-12-12, for the feature documentation. Users ask whether AutoTag works on large
content collections. These are the facts to answer from, each marked **measured** (on the dev
corpus, `autotag`), **documented** (in Sanity's docs, as read on 2026-12-12) or **projected** (worked
out from the two). Re-check the documented limits before publishing: Sanity's numbers can change.*

## The short answer

- **What a run costs doesn't grow with the collection.** A run that calibrates spends one
  semantic search per concept that can tag, whether it scores 50 documents or 5,000. A later run
  spends only on what changed: concepts whose text changed, and documents added or edited since
  they were last scored. A run where nothing changed spends nothing.
- **Several hundred documents is comfortably inside every limit.** Thousands work too, with two
  changes planned (below).
- **One release holds at most 1,000 documents,** so a staging that changes more needs to go in
  rounds. That's covered in "Staging" below.

## Cost

| | |
|---|---|
| A run that calibrates | One search per candidate concept, over every document in scope (**measured**: the first pass on `autotag` spent 36 searches on 36 concepts over 73 articles) |
| A run that covers changes | One search per edited or new concept, plus the cheaper way to score changed documents: one search per concept, or each document's chunks and its shortlist. Never more than a full pass, and one that would cost as much becomes a full pass (D41). **Projected** by the planner: one edited concept costs 1 search, one new article 18; at 36 concepts two new articles cost a full pass, at 300 concepts five cost 90 |
| A run with nothing changed | No searches: matches are rebuilt from stored scores (**measured**, D23, D33) |
| Tuning the matches | No searches: the strictness level and the counts work on stored scores, at staging (D41) |
| What a search counts against | The organization's monthly semantic-search quota (**documented**), one read per search, not per document scored (**measured**: the organization logged 43 reads on 2026-12-07, a day of 41 recorded searches, 36 of them the first pass, which scored 2,628 pairs) |

## What AutoTag stores

- **Per concept, a record of its best matches:** each document keeps the scores of its 12
  best-matching concepts, filed under those concepts, and of its existing tags (D43). A scheme
  with 12 concepts or fewer stores every pair. **Measured:** 73 articles stored 876 scores,
  exactly 12 each, about 125 bytes per score. The largest record held 54 entries: one concept was
  in the best 12 of 54 of the 73 articles.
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

## Limits that apply

| Limit | Value (**documented**) | What it means for AutoTag |
|---|---|---|
| Document size | 32 MB | A concept record reaches it at roughly 180,000 documents. No concern |
| Attributes | Counted per unique field path, not per array item (1,000 per document on Free and Growth) | Stored scores add no attributes as they grow. No concern |
| Mutation request body | 4 MB | A run that calibrates writes all its records at once, which fails around 1,900 documents. **Planned:** split the write into several requests when needed. A drafts staging's record (D55) is written whole too: an entry is 182 bytes for a field with no tags before, 653 with four, 1,125 with eight (**measured**, 2026-12-17), so one write fails somewhere between about 3,500 and 22,000 documents, and stagings add up in it until undone or published |
| Query time | 1 minute per query | Each search scores every document in scope. Unmeasured past 73 documents |
| Documents a semantic search scores | No cap documented: the embeddings and GROQ function pages name none, nor what happens past one (read 2026-12-17) | A forward search scores every document in scope. If Sanity caps the documents it scores, a large collection would lose matches without an error. **Unmeasured past 73 documents;** worth one search on a larger dataset, or a question to Sanity |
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

**What happens today past 1,000 (checked in the code, 2026-12-17):** rounds aren't built. Staging puts
every changed document into one new release, one request each, so past the 1,000th each version is
refused by the API and reported as failed, and the requests go on to the end. It doesn't stop at
the cap or tell the user to stage the rest later.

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

- **No cap per staging.** Drafts have no counterpart to a release's 1,000 versions or 100 MB, so a
  staging writes every document it changes, one request each. Undo and publish work the same way.
- **What does bound it:**
  - **The plan's documents per dataset,** which drafts count toward (see "Limits that apply").
  - **The drafts record's 4 MB write** (see "Limits that apply"): past it, the drafts stand but the
    record isn't saved, and the panel says undo won't cover them.
  - **Time,** one request after another.
- **Checked live on `autotag` (2026-12-17),** three articles, no search: an edit on a draft id
  makes the draft from the published document, copying it whole, and leaves the published one as
  it was; a request's `transactionId` is the draft's `_rev` after it; `document.discard` removes a
  draft; and `ifDraftRevisionId` refuses to publish a draft edited since. Everything was restored
  afterward.
