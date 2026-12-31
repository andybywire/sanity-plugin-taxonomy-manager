# AutoTag Costs and Limits

<p class='large'>AutoTag spends semantic searches when it finds matches. Everything else is free.</p>

Semantic searches count against your Sanity organization's monthly quota. Searches that exceed that quota are billed. All the projects in an organization share one quota. See [Sanity's pricing](https://www.sanity.io/pricing) for what your plan includes.

## What Uses Searches

| What you do | What it uses |
| --- | --- |
| Find matches for a scheme the first time, or recalibrate | One search per concept, for every 199 documents |
| Refresh a scheme's matches | Only what's new or edited, and never more than a first run |
| Find matches in a document | One search for about every 2,000 characters of its text |
| Rank a document's matches | Usually up to 8 |
| Tune, preview, tag, publish, pin, or block | None |
| Refresh when nothing has changed, or someone else already has | None |
| Documents with no text | None |

AutoTag shows the cost before you start. *Up to* means it may stop early and use fewer. Searches already sent still count if you cancel, or if one fails.

<!-- To be added later: a screenshot, docs/_images/autotagCost.png. A close crop of the Match panel before a scheme's first run, with the
"First matching run" card, its cost, and the Find matches button:
![The cost of a first matching run, shown before it starts](_images/autotagCost.png) -->

## Estimate a First Run

A first run compares every concept with every document. This makes an initial **Find matches** run AutoTag's largest cost.

### Number of Searches per Document Count

| Concepts | 100 docs | 500 docs | 1,000 docs | 5,000 docs |
| --- | --- | --- | --- | --- |
| 25 | 25 | 75 | 150 | 650 |
| 50 | 50 | 150 | 300 | 1,300 |
| 100 | 100 | 300 | 600 | 2,600 |
| 250 | 250 | 750 | 1,500 | 6,500 |

**Find matches** counts only the concepts that can be used as tags. By default, that leaves out top concepts with narrower concepts.

## After the First Run

Later runs use fewer searches because AutoTag keeps its scores and searches only for what changed. For a scheme with 36 concepts and 5,000 documents, a first run uses 936 searches. After that:

- **One edited article** uses about 17.
- **Up to 100 edited articles** use about 36, one per concept.
- **One edited concept** uses 26, one for every 199 documents.

> [!NOTE]
> Why 199? In our testing, one Sanity semantic search scores at most 200 documents. AutoTag searches in groups of 199 documents, plus the concept itself, so none are missed.

Changing your embeddings projection can make every document count as edited, so settle it before a first run on a large collection.

## Large Collections

- **Time.** A search takes about a third of a second, so 1,000 searches take about five minutes. Keep the browser tab open. AutoTag saves as it goes, so if a run is interrupted, the next one picks up close to where it stopped.
- **The search cap.** A default search cap is set at 1,000 searches. A run that needs more searches won't start. Raise [`searchCap`](/setting-up-autotag?id=autotag) to allow it.
- **Batches.** AutoTag tags up to 1,000 documents at a time. Publish or discard one batch to start the next.
- **Document limits.** Drafts and release versions count toward your plan's limit on documents, and a batch can add up to 1,000.
- **Long documents.** Sanity embeds only the first part of a very long document. Putting your most topically relevant fields first in the [projection](/setting-up-autotag?id=set-a-projection) can increase AutoTag accuracy for long documents.

## What AutoTag Stores

AutoTag keeps its scores in your dataset, so the next person, update, or refresh doesn't pay for them again. It adds one `skosConceptAutoTag` document for each concept and one `skosConceptSchemeAutoTag` document for each scheme. The only change to your own content is the tags.

AutoTag documents hold scores, pins, blocks, and settings. They don't appear in Studio's document lists, and they stay private even in a public dataset. Expect about 2 KB in all for each document matched with a scheme. They count toward your plan's limit on documents.

If you stop using AutoTag, you can delete them. Your tags stay as they are.
