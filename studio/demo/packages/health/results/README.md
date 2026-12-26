# Health: AutoTag's results

## First run, 2026-12-26

305 searches, default settings. Never staged, so its tags are worked out from the stored scores with the plugin's
own code (`pnpm demo:compare health`). `first-run.json` has every document's intended tags, given tags and scores.

| Field | Intended | Given | Both | Precision (95% range) | Recall | Best match was intended |
|---|---|---|---|---|---|---|
| Topics | 427 | 182 | 166 | 91% (86 to 96) | 39% (37 to 41) | 147 of 149 |
| Primary topic | 149 | 150 | 132 | 88% (83 to 93) | 89% | 132 of 149 |

*Precision:* the share of tags given that were intended. *Recall:* the share of intended tags given.

**No one has tagged these blind,** so the plan is less checked here than for travel, the shop or the university.

### What it shows

**It fails the other way: too few tags, nearly all of them right.** Articles were meant to have about three topics,
and 122 of 150 got one.

- **The bar is set by each article's main topic, and it's far above the rest.** An article's first intended topic
  scores 0.78 (median), its second 0.51 and its third 0.41. A strong tag needs 0.76 here and a good one 0.64, the
  highest bars of any package. So 135 of 149 first topics were given, and 31 of the other 278.
- **The default asks that two thirds of documents have a strong match.** Here nearly all have an excellent one, so
  the bar lands inside the good results: all 99 strong topics were intended, and so were 59 of 72 good ones.
- **Lowering it wouldn't find everything.** Between 0.55 and 0.65, about 36% of concepts were intended, and between
  0.50 and 0.55, 11%. A fifth of the intended topics (87) aren't in their article's best 12 at all.

### Does a deep taxonomy spread tags across parents and children?

**No.** Of 16 unintended topics, 4 were narrower than an intended one, and none was broader. The rule against a
concept beside its own broader one means it can't give both.

- **Its cost is broader concepts.** Those with narrower ones beneath them were given 12 times in 106, and those
  without, 154 in 321.
- **The rule itself explains only 10 of those misses.** The rest scored under the bar: broad concepts simply match
  less well (0.49 against 0.62).
- **40 articles were meant to have both a concept and its broader one,** which AutoTag can't do by default.

### Smaller things

- **Of the 16 unintended topics, about half are reasonable:** Childhood Asthma on an asthma action plan,
  Mini-Stroke on spotting a stroke, Chest Pain on heart attacks in women.
- **Primary Topic repeats a topic in 146 of 150 articles, and here it's meant to** (149 were planned so). The
  university's related fields weren't. So the same repeat can be right or wrong, depending on the fields.
- **Of the 70 concepts no article intends, three were given, once each.** Unused concepts did no harm.
- **Close pairs did no harm either.** Neither of a pair was given in place of the other. They were mostly missed.
- **How We Write These Articles,** with nothing to tag, got Going Home from the Hospital in both fields.
- **The tree was "a tiny bit slow" at 316 concepts** (Andy), not worryingly so. An impression, not a measurement.
