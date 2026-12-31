# Shop: AutoTag's results

## First run, 2026-12-24

63 searches, default settings, four taxonomies staged to drafts. `first-run.json` has every document's intended
tags, given tags and scores.

**Measured on the earlier set of intended tags.** On 2026-12-28 the Values tags were checked against each document's text,
and six came off ([the review](values-review.md)). Every figure here, and `first-run.json`, is from before that. Running
the comparison again would measure against the new set, and write over the file.

| Field | Products: precision, recall | Guides: precision, recall |
|---|---|---|
| Concerns | 35%, 70% | 33%, 79% |
| Key Ingredients | 43%, 86% | 42%, 78% |
| Values | 31%, 53% | 31%, 69% |
| Routine Step | 64%, 65% | |
| **All** | **39%, 71%** (all fields and types together) | |

*Precision:* the share of tags given that were intended. *Recall:* the share of intended tags given.

### What it shows

- **Ranking is good; the number of tags isn't.** Concepts separate their own documents from the rest at 0.88 to
  0.94 on average (1 is perfect, 0.5 is chance). But fields meant to hold about one tag got about two.
- **Strong tags were intended 57% of the time, good ones 22%, and minimum tags 14%.** Travel's were 80% and 62%,
  and 27%.
- **Many fields should have stayed empty.** 29 of 150 documents have no intended concern, and 56 no intended
  value. The default gives each field at least one tag anyway.
- **A few concepts tag everything:** Oily Scalp (64 unintended tags, on soaps and face oils too), Fragrance-Free
  (51), Oily Skin (35), Coconut Oil (35) and Waterless (34).
- **Fragrance-Free matches fragrance.** At least 18 of the 38 products wrongly given it list essential oils or
  fragrance. A concept defined by what's missing is matched on the thing itself.
- **Values were weakest.** Waterless and Plastic-Free separate their documents least well (about
  0.75). They're closer to
  facts than to subjects. Some of the plan is at fault too: the blind tagger left out 21 of the intended
  Plastic-Free tags, because the text barely mentions it.
- **Title-only products did a little worse:** 32% precision and 59% recall over ten products. Clear titles
  worked (Peppermint Foot Butter) and oblique ones didn't (Two-Stone Face Bar).

### Changes simulated from the stored scores

The simulation matched the real run on every document. All fields together, precision then recall:

| | Shop | Travel |
|---|---|---|
| Default | 39%, 71% | 48%, 66% |
| Strong, at least one (#318) | 47%, 61% | 66%, 60% |
| Each concept against its own usual score | 41%, 73% | 55%, 72% |
| Both | 48%, 61% | 67%, 61% |

Judging each concept against its own usual score helped both measures in both packages, but only a little here.
Two packages aren't enough to settle either idea.
