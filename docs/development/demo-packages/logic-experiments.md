# Experiments: the open ideas, on all six packages

*2026-12-26. 213 searches, all for section 4. Every other result comes from the runs' stored scores, tagged again
by the plugin's own selection code. At the default settings that code gives the three staged runs their real tags
on all 950 fields.*

*Precision: the share of tags given that were intended. Recall: the share of intended tags given. Ideas came from
travel, the shop and the university, so Human Past, health and the museum are the check on them. "Clear" means the
95% range of the change, resampling documents, leaves out zero.*

**One caution covers everything here.** Intended tags are a plan, and all the text but the museum's objects was
written by the model that wrote the taxonomies. The museum did worst, so real content may do worse than the other
five.

## 1. What the panel's own controls can already do

**Collections differ, and the controls are how a curator answers that.** No default can suit both health, whose
topics go missing, and the museum, which gets twice the tags it should. Precision, recall:

| | Travel | Shop | University | Human Past | Health | Museum |
|---|---|---|---|---|---|---|
| Default | 48, 66 | 39, 71 | 63, 57 | 50, 51 | 90, 52 | 21, 45 |
| Max 2 | 57, 63 | 45, 61 | 67, 56 | 63, 46 | 91, 52 | 33, 40 |
| Strong matches | 71, 45 | 57, 53 | 76, 32 | 64, 30 | 97, 34 | 44, 37 |
| Permissive | 47, 66 | 38, 72 | 44, 64 | 44, 58 | 79, 58 | 19, 48 |
| Rigorous, Strong matches | 72, 36 | 67, 41 | 74, 23 | 71, 25 | 98, 26 | 55, 29 |

- **They cover a wide range.** The museum goes from 21% precision to 50% with Strong matches and a max of 2, for 11
  points of recall. That's the best combination for it, and a curator could find it from the preview.
- **Lowering the max is the simplest good move.** Max 2 clearly raised precision in five of the six, and cost
  recall most where documents were meant to have several tags.
- **What no setting fixes:** a best match that's wrong (half of the museum's objects), and an intended concept that
  scores below a document's best 12 (a fifth of health's).

### In a small taxonomy, Precision barely works

| Taxonomy | Concepts | Tags given at Rigorous, Strict, Acceptable, Permissive |
|---|---|---|
| Product Values | 11 | 265, 265, 265, 265 |
| Routine Steps | 11 | 100, 100, 100, 100 |
| Responsible Practices | 14 | 105, 118, 118, 118 |
| Traveler Interests | 12 | 98, 117, 121, 121 |
| Skin and Hair Concerns | 19 | 301, 350, 359, 359 |
| Key Ingredients | 22 | 266, 393, 421, 421 |
| Human Past | 36 | 148, 199, 229, 258 |

*All matches, max 4.* **Acceptable and Permissive do the same thing in all six taxonomies of 22 concepts or
fewer,** and in one, all four levels do. The cause is the floor under each bar: strong never falls below the top 8%
of all document and concept pairs. With 11 concepts, 8% is less than one tag a document, so the floor is already
above where the level would put the bar.

## 2. The ideas

F1 is precision and recall in one figure. The mean is over the six packages, each counting the same.

| | Travel | Shop | University | Human Past | Health | Museum | Mean F1 |
|---|---|---|---|---|---|---|---|
| Default | 48, 66 | 39, 71 | 63, 57 | 50, 51 | 90, 52 | 21, 45 | 0.52 |
| **Strong matches, min 1** (#318) | 66, 60 | 47, 61 | 72, 50 | 65, 39 | 93, 49 | 39, 40 | 0.55 |
| Each concept against its own usual score | 53, 70 | 40, 72 | 48, 50 | 52, 49 | 86, 51 | 24, 48 | 0.51 |
| The same, at half strength | 53, 67 | 41, 73 | 60, 56 | 53, 49 | 92, 52 | 23, 49 | 0.53 |
| Half strength, with #318 | 68, 59 | 50, 61 | 71, 50 | 71, 42 | 95, 50 | 42, 43 | 0.56 |
| One bar for each document type | 49, 66 | 41, 68 | 63, 58 | 52, 52 | 90, 52 | 21, 44 | 0.52 |
| The better-scoring of a concept and its broader one | 48, 66 | 39, 71 | 64, 55 | 51, 52 | 91, 52 | 25, 53 | 0.53 |

### Strong matches with a minimum (#318)

- **Precision rises clearly in all six,** by 3 to 18 points. Recall falls clearly in all six, by 3 to 12.
- **Overall it's clearly better in travel, the shop and the museum,** level in the university and Human Past, and
  slightly worse in health.
- **It's a new choice, not a better one than all others.** On F1, max 2 does as well on average (0.55). #318 is
  more precise in all six, clearly so in five. Max 2 keeps more recall in Human Past, health and the university.
- **It doesn't leave fields empty that should be.** With a minimum of 1, all 149 fields meant to hold nothing still
  got a tag. Strong matches with no minimum left 115 of those empty, and also 459 of the 1,421 that should have had
  one.

### Each concept against its own usual score

- **It didn't hold up.** At full strength it helped travel and the museum, and hurt the university clearly (F1 from
  0.60 to 0.49).
- **At half strength it hurt nothing clearly,** and helped two. Added to #318, only the shop's precision clearly
  improved.
- **A limit:** only each document's best 12 scores are stored, so a concept's usual score had to be estimated in
  the larger taxonomies. Checked on small ones with scores hidden, the estimate was close (correlation 0.80 to
  0.98).

### One bar for each document type

**It changed almost nothing.** The most was 2 points of F1, in Human Past. The university's researcher profiles,
the reason for the idea, still fell short.

### Not repeating a concept across two fields

**It depends on the fields.** Giving the single-tag field first choice, then leaving its concept out of the others:

- University's related fields: precision from 32% to 40%, with the same recall.
- University's methods: from 57% to 50%, and recall from 34% to 30%.
- Health's topics: from 91% to 42%. The main topic is meant to be among them.
- Human Past posts' methods: all five right tags lost, since the subject had taken them.

### A concept and its broader one (found along the way)

AutoTag never gives both, and keeps the narrower whenever both clear the bar, even when the broader scored higher.

- **In the museum, keeping the better-scoring one is clearly better:** precision from 21% to 25%, recall from 45%
  to 53%. Portraits was losing its place to Self-Portraits and Ruler Portraits.
- **Where the broader one scored higher,** across all six it alone was intended 65 times, the narrower alone 16,
  both 10, and neither 45.
- **Elsewhere it makes little difference:** clearly better in Human Past by a point or two, level in health and the
  university. Travel and the shop have no levels.
- **It wasn't on the list,** and was noticed in the museum's results, so nothing has been held back to check it on.

## 3. Would several small taxonomies do better than one large one?

*Andy's hypothesis: three or four fields, each with its own closely scoped taxonomy, are easier to tag than one
field fed by one large, multifaceted taxonomy.*

**Partly. It helps when most documents have an answer in each field. Splitting a large taxonomy by its branches
doesn't.**

### Real facets, merged into one

The shop's four taxonomies and travel's two were joined into one, on one field. The content, concepts and scores
are the same. Only the structure changes. Compared at the same number of tags:

| | Tags | Separate fields | One field | F1 gained by separate fields, 95% |
|---|---|---|---|---|
| Shop, Strong matches | 570 | 57, 53 | 55, 50 | +1 to +5 |
| Shop, #318 | 789 | 47, 61 | 44, 56 | +1 to +7 |
| Shop, default | 1,108 | 39, 71 | 37, 66 | +1 to +6 |
| Travel, Strong matches | 109 | 71, 45 | 72, 45 | -5 to +3 |
| Travel, #318 | 155 | 66, 60 | 57, 52 | +4 to +14 |
| Travel, default | 235 | 48, 66 | 45, 62 | -1 to +8 |

- **The gain in accuracy is clear in the shop, and small. In travel it's clear in one comparison of three.**
- **The gain in coverage is large.** One field lets the strongest subject crowd out the rest. Of the shop documents
  meant to have a value, 59 of 94 got a right one with separate fields, and 20 with one field, even with room for
  eight tags. For concerns it was 101 of 121 against 58.
- **The cost is more tags,** right and wrong. At the default settings, four fields gave 7.4 tags a document and one
  gave 2.5, at 39% precision against 69%. Four fields need tighter settings than one.

### One large taxonomy, split by its branches

Health's 11 branches, the museum's 8, the university's 9 and Human Past's 9 were each treated as a field of its
own.

- **With the default level for each, precision collapsed:** health 30%, the museum 13%, Human Past 26%, the
  university 19%. The level looks for a strong match in two thirds of documents, and most branches apply to far
  fewer. Health's Aging suits 13 articles of 150.
- **With each branch's bar set to its true share of documents, it did no better than one bar:** F1 of 0.55 against
  0.56 for health, 0.42 against 0.42 for the museum. A curator couldn't know those shares in advance, either.
- *Approximate: only each document's best 12 scores are stored. The bars fall above most of what's missing.*

### Is size itself the problem?

**No.** The best match was right for 99% of articles in the largest taxonomy (305 concepts), and 49% of objects in
one of 80. What hurts is concepts that overlap or could describe anything, and those are common in small taxonomies
too: Values, with 11, did worst in the shop.

### What does predict good tags: a question every document answers

| Field | Tags | Documents with an answer | Precision, recall at the default |
|---|---|---|---|
| Health: primary topic | one | 99% | 88, 89 |
| University: primary field | one | 98% | 84, 86 |
| Shop: routine step | one | 99% | 64, 65 |
| Shop guides: ingredients | up to 3 | 64% | 42, 78 |
| Shop guides: concerns | up to 3 | 60% | 33, 79 |
| Shop guides: values | up to 2 | 42% | 31, 69 |

## 4. How a document's sections are combined, and Needs review

Find matches ranks a concept by the mean of its best two sections in a document. **The single best section does
better.** 90 documents were picked at random and searched: 25 travel guides, 25 shop guides and 40 health articles
(213 searches, `results/document-side-random.json` in each package).

| | Best two, averaged (now) | Best one | Change, 95% |
|---|---|---|---|
| Intended concepts that Find shows | 69% | 74% | **+2 to +10 points** |
| Shown concepts that were intended | 48% | 50% | 0 to +5 |
| Intended concepts in the 8 that Rank matches takes | 86% | 89% | **0 to +6** |
| Intended concepts in a refresh's 15 | 93% | 94% | -2 to +3 |
| Ranking quality, over the whole list | 0.80 | 0.81 | -0.01 to +0.04 |

- **The gain is at the top of the list,** which is what Find shows. It's largest in travel (10 points of recall),
  whose guides have the most sections, and smaller in the shop (4) and health (3).
- **For a refresh's own shortlist it makes no difference that shows.** So one rule can serve both.
- **It can't matter for a document with one section:** products, everything at the university, and museum objects.

### Does Find's best match vanish after ranking?

**Rarely, and it was usually right.** Needs review covers only matches that stand out from the rest. Find also
shows its best match when nothing does. Such a match vanished after ranking in 5 of the 136 fields searched, and 4
of the 5 were intended. With the best section alone, one vanished, and it wasn't intended.

**Needs review itself is worth trusting:** 32 of the 58 it marked were intended, on documents nobody picked for it.

### Does the document's side rank better than a scheme's run?

**A little, on documents picked at random:** by 0.05 in ranking quality (0.01 to 0.09), with both cut to a
document's best 12. Most of it is travel's (0.11). That corrects the [earlier test](document-side-experiment.md),
which saw nothing certain on 18 articles. It costs a search for each section of each document, so it suits checking
one document, not a collection.
