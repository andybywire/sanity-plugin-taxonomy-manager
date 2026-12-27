# Travel: AutoTag's results

## First run, 2026-12-24

26 searches, default settings, both taxonomies published. `first-run.json` has every document's intended
tags, given tags and stored scores, scaled as AutoTag scales them.

| | Intended | Given | Both | Precision | Recall | Top match was intended |
|---|---|---|---|---|---|---|
| Traveler Interests | 93 | 117 | 60 | 51% | 65% | 50 of 57 |
| Responsible Practices | 79 | 118 | 53 | 45% | 67% | 40 of 56 |

*Precision:* how many of the tags given were intended. *Recall:* how many of the intended tags were given.
Intended tags are a writer's plan, not the truth: of the 122 unintended tags, about 12 are ones the blind
tagger had also considered. **Human Past's first pass scored 46% and 58%** on the same measure, so this is in
AutoTag's usual range.

### What it shows

- **Strong matches are good, and "good" ones mostly aren't.** Strong tags were intended 80% of the time for
  interests and 62% for practices. Good ones: 27% for both.
- **Nearly every concept ranks its own documents above the rest.** The trouble is one bar for concepts whose
  usual scores differ. Hiking averages 0.30 on documents that aren't about it. Local Spending averages 0.19
  on the ones that are.
- **So a few concepts attract everything.** Hiking (15), Fair Work (14), Farm Visits (12), Conservation
  Support (9) and Off-Season Travel (9) account for about half of the unintended tags.
- **Local Spending matched none of its ten documents.** Six are about buying from makers: markets,
  workshops and dairies. Its
  definition and example are about hotels, guides and restaurants, and never mention buying from makers. Its
  scope note mentions shops, but AutoTag doesn't read it.
- **Their examples aren't the cause.** That was the first guess, and it was tested: see below.

### Settings, worked out from the stored scores

The simulation gave the run's own tags on all 60 documents at the default settings.

| | Interests: precision, recall | Practices: precision, recall |
|---|---|---|
| All matches, at least one (default) | 51%, 65% | 45%, 67% |
| Strong only | 80%, 44% | 62%, 46% |
| **Strong, but at least one** (not in the panel yet, #318) | 77%, 59% | 57%, 61% |

On Human Past, "strong, but at least one" takes precision from 57% to 76%, and recall from 56% to 45%, by a
simplified version of the same simulation.

### The edge cases

- **The Danube with My Father** got Cycling, and wrongly Lower-Carbon Transport (0.29, just over the bar) and
  Slow Travel.
- **The Elephant Ride I Regret** got Wildlife Watching and Ethical Wildlife Viewing, as hoped, and wrongly
  Farm Visits and Fair Work.
- **Documents with nothing to tag** got a tag anyway, since the default gives every field at least one:
  Kamikatsu got Sacred Places.
- **The pairs across taxonomies** mostly worked. All four train documents got Train Journeys and Lower-Carbon
  Transport, and all three trail documents got Hiking and Trail Care. Four of the six wildlife documents got
  both of theirs.

## Test: do the examples cause the over-tagging? 2026-12-24

**No.** The 26 concepts were searched again with only their label and definition (26 searches,
`without-examples.json`), and put through the same scale, thresholds and selection.

| | | With examples | Without |
|---|---|---|---|
| Default | Interests | 51%, 65% | 52%, 65% |
| | Practices | 45%, 67% | 45%, 66% |
| Strong, at least one | Interests | 77%, 59% | 70%, 58% |
| | Practices | 57%, 61% | 51%, 54% |

*Precision, recall.*

- **At the default settings, nothing changes overall.** What changes is which concepts over-tag. Fair Work
  goes from 14 unintended tags to 5, but also loses 2 of its 4 intended ones. Conservation Support goes from 9
  to 3. Trail Care goes from 7 to 13 and Hiking from 15 to 19.
- **Examples seem to help the strongest matches a little.** Only the 7-point drop in precision for interests
  is more than chance would explain with 60 documents.
- **Local Spending finds 2 of its 10 documents without its example, and none with it.** Its example does hurt,
  though its definition isn't enough either.

**What's left as the cause** is the shared bar, in a collection where everything is about travel.

**Strong, at least one,** against the default on the same documents: precision rises more than chance would
explain in both taxonomies.
