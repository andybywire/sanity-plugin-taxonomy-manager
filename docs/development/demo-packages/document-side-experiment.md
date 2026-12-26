# Experiment: does scoring from the document's side find what a scheme's run misses?

*2026-12-26. Andy's question: Sanity embeds only so much of a body, while matching from a document reads all of it
in chunks. Would the documents a scheme's run matched worst do better from their own side? And should we
recommend embedding long bodies differently?*

## What each side reads

| | Reads | In pieces of | Leaves out |
|---|---|---|---|
| **Concept side** (a scheme's run) | The document as Sanity embedded it | About 5,000 characters (measured by the research) | Anything past 10 pieces, about 50,000 characters or 8,000 words (documented) |
| **Document side** (Find matches) | The document's own text | Up to 2,000 characters, split at headings | Nothing, but only the content fields |

**So nothing in the demo packages is cut off.** The longest document in travel, shop and university is 4,679
characters. What differs is the size of the piece: one embedding for a whole guide is a blend of its sections,
and the document side reads them one at a time.

**Length made no clear difference** within any of their document types (correlation with ranking quality from
-0.18 to +0.20).

## The test

The four travel guides the scheme's run ranked worst, and four chosen at random from the rest: 25 searches,
one for each chunk, with a concept's score taken from its **single best chunk**. AutoTag combines chunks another
way, which matters: see below. *Ranking quality* is average precision: 1 when every intended concept ranks above every other.

| | Concept side | Document side |
|---|---|---|
| Pittsburgh to Cumberland on Old Rails | 0.26 | 0.71 |
| Craft Villages of Kutch | 0.39 | 0.75 |
| Haida Gwaii with the Watchmen | 0.44 | 0.65 |
| Luang Prabang at Dawn | 0.48 | 0.88 |
| **The four worst** | **0.39** | **0.75** |
| **The four controls** | **0.97** | **0.96** |
| **Human Past, 18 articles not chosen by result** (from `match-probe.json`) | **0.81** | **0.85** |

- **The document side rescued all four, and didn't hurt the controls.** Handcrafts went from 8th to 1st in Luang
  Prabang, and Local Spending from 10th to 1st in Pittsburgh. Both come from a section in the middle or at
  the end, which the blend had buried. The first chunk alone did little better than the concept side (0.45).
- **It isn't better in general, on this evidence.** Documents picked for being worst on one measure tend to do better on
  any other. On Human Past's unselected articles the gain was 0.04, within chance (-0.06 to +0.13).
- **Combining the two sides** did no better than the document side alone.

## What it suggests

- **Don't recommend a different embedding for documents like these.** They're already embedded whole, and a
  projection can't make Sanity's pieces smaller: their number follows the text's length, not its fields.
- **For documents over about 8,000 words,** put a summary or the most telling fields first in the projection, as the
  docs already say. Not tested here: no package has one.
- **For a document that a run matched badly, searching from the document can help,** though AutoTag's own search
  helps less than this test suggests. See below.
- **Using the document side across a collection** costs about three searches a guide, whatever the number of
  concepts. That's more than a scheme's run once documents outnumber concepts: about 180 against 26 for travel.

**To settle whether it's better overall,** score all 60 travel documents this way: about 155 more searches.

## Does AutoTag's own search keep what the document side finds?

*The same day. Andy's question: when Find matches turns up a better term than the run did, does it survive Rank
matches, as Strong, Good or Needs review?*

**Checked with AutoTag's own code and no searches:** Find, Rank and Needs review ran on the same eight guides,
with the 25 chunk searches above and the scores stored by the scheme's run. (Rank searches from the concept
again, so it gets the run's score back, within noise.)

**What it finds survives. It finds too little.** The four worst guides had nine intended terms that the run missed:

| | AutoTag today: the mean of the best two chunks | The single best chunk |
|---|---|---|
| Strong or Good after Rank | 4 | 4 |
| Needs review | 1 | 2 |
| Shown by Find, then gone after Rank | 0 | 1 |
| Never shown | 4 | 2 |

- **All four Strong or Good ones are in Haida Gwaii.** They'd cleared the bar in the run too, and lost their places because
  the fields were full. The input's tree shows them all, where the run could only keep three or four.
- **Needs review does its job.** Handcrafts, on Luang Prabang, was found from the document, scored under Good by
  Rank, and kept for review. Without that rule it would have vanished.
- **Find misses topics that get one section,** the very ones this is for. It averages each concept's best two chunks, so a
  topic with one strong section is pulled down by its next best. The research chose that rule because it
  best reproduced tags made from the concept side, which is the side that misses them.
- **There's a gap between Find and Needs review.** Find always shows its best match, even when it doesn't stand
  out. Needs review covers only those that do. So a best match can show as "match," then disappear after Rank:
  Local Spending would, on Pittsburgh.
- **Rank brings the run's wrong terms back.** On these four guides, 25 unintended terms came back Strong or Good, since
  it's the same measure as before. It doesn't correct a bad run. It adds what the document side found.

Ranking quality, by how chunks are combined:

| | Concept side | Best two chunks | Best one |
|---|---|---|---|
| Four worst guides | 0.39 | 0.54 | 0.75 |
| Four controls | 0.97 | 0.94 | 0.96 |
| Human Past, 18 unselected articles | 0.81 | 0.84 | 0.85 |

**So the single best chunk helped where a run had failed, and cost nothing elsewhere,** on 26 documents. That's
worth a wider test before a change. The run's own shortlist uses the same rule, and might need to keep it.

**Tested more widely the same day,** on 90 documents picked at random: the single best chunk does find more. See
[`logic-experiments.md`](logic-experiments.md), section 4.
