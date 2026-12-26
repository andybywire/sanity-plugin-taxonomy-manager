# Human Past: AutoTag's results

## First run, 2026-12-26

36 searches, default settings. Never staged, so its tags are worked out from the stored scores with the plugin's
own code (`pnpm demo:compare human-past`). `first-run.json` has every document's intended tags, given tags and
scores.

| Field | Intended | Given | Both | Precision (95% range) | Recall | Best match was intended |
|---|---|---|---|---|---|---|
| Articles: themes | 168 | 165 | 85 | 52% (45 to 59) | 51% | 59 of 72 |
| Posts: themes, subject, methods | 27 | 34 | 14 | 41% | 52% | 12 of 15 |
| **All** | **195** | **199** | **99** | **50%** (44 to 56) | **51%** | **71 of 87** |

*Precision:* the share of tags given that were intended. *Recall:* the share of intended tags given.

**Five posts are too few to judge by.** Their plan is for the whole post, too, not for each field, so a Subject
field that holds one tag can't match all of it: 4 of its 5 tags were intended.

### What it shows

- **It looks like travel.** Strong tags were intended 58 times in 91 (64%), and good ones 37 in 102 (36%).
- **One concept with only a label caused a third of the wrong tags.** Dendrochronology was meant for 2 articles and
  given to 32. Leaving its tags out, articles' precision is 61%, not 52%.
- **Why:** a score is measured against how well a concept matches its own text. With only a label, that match is
  weaker (8.0 to 8.5, where the rest are 9.4 to 9.8), so everything else looks closer to it. Dendrochronology is
  the worst. Warfare, Migration and Museums have only a label too, and did much better: 13 of the 27 tags they gave
  articles and posts were intended.
- **A broad concept loses to its neighbors.** Agriculture (11 missed), Funerary Practices (8), Social Hierarchy and
  State Formation (6 each) come up inside pieces about something else.
- **Concepts about how archaeology works go together:** Excavation, Archaeological Survey, Dating Methods and
  Looting were each given to pieces about another of them.

### Are the wrong tags wrong?

**Mostly.** I read 30 of the 60 unintended themes, picked at random, Dendrochronology aside. About 5 were
defensible: Museums on the law about returning remains from museums, or Trade Networks on the Bronze Age collapse.

### The edge cases

- **History of Chess,** which intends nothing, got Dendrochronology as its minimum tag.
- **The Fork** got Domestication. **Why Historians Disagree** got three wrong tags. All its writer planned was
  Research Methods, a grouping concept that AutoTag never gives.
- **Posts' Methods field,** a small branch with no limit, got about three tags where one was meant.
