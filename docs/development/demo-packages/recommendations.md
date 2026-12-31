# Recommendations for AutoTag

> **What became of these, as of 2026-12-30.** #319 is built, and will be in the first beta. #318 and #320 were built, then set aside: Andy
> chose a simpler panel over the measured gains, until others have used the beta. #321 waits for the beta too. The rest of this is as
> it was written.

*2026-12-26. From six demo packages, with the evidence in [`logic-experiments.md`](logic-experiments.md). Filed
the same day: [#318](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/318#issuecomment-8102871704) (updated), [#319](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/319), [#320](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/320) and
[#321](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/321). Nothing is built.*

**AutoTag's logic is sound. Four changes are worth making,** the first two most of all. None needs a new search.

| Idea | Recommendation | Sure? |
|---|---|---|
| **1. Strong matches with a minimum** (#318) | **Build it, and make it the default** | Precision: very. Default: fairly |
| **2. Find matches by a document's best section** | **Change it,** with a small fix to Needs review | Fairly |
| **3. Precision does little in small taxonomies** | **Say so in the panel.** Keep the floors | Very |
| **4. A broader concept that scores higher should win** | **Build it, after the beta** | Somewhat: one package carries it |
| Each concept against its own usual score | No change | Fairly |
| One bar for each document type | No change | Fairly |
| Never repeat a concept across two fields | No change. Cover it in the guides | Very |
| A refresh's shortlist | No change needed. It can follow 2 | Fairly |

**What would change my mind:** real content. Five of the six packages were written by the model that also wrote
their taxonomies, and the one with real text did worst. The beta is the best test of all of this.

## Why the default should still expect tuning

No setting suits every collection. Health's topics go missing at the same settings that give the museum twice the
tags it needs. So a default should start a curator somewhere safe, and the panel should make the next move obvious.
**Strong matches with a minimum of 1 is that start:** about 64% of its tags are right, on average, against 52%
today, and every field still has something in it to judge by. From there, a curator can loosen it for coverage, or
drop the minimum to 0 where empty is a fair answer.

---

## Issue 1: update #318

> **To add as a comment on [#318](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/318).**
>
> Tested on all six demo packages, from the runs' stored scores. Precision, recall, in percent:
>
> | | Travel | Shop | University | Human Past | Health | Museum |
> |---|---|---|---|---|---|---|
> | All matches, min 1 (default) | 48, 66 | 39, 71 | 63, 57 | 50, 51 | 90, 52 | 21, 45 |
> | **Strong matches, min 1** | 66, 60 | 47, 61 | 72, 50 | 65, 39 | 93, 49 | 39, 40 |
>
> - **Gains:** precision rises in all six, by 3 to 18 points, each more than chance would explain.
> - **Costs:** recall falls in all six, by 3 to 12 points. Weighing both equally, it's better in three, level in two, and slightly worse in health.
> - **Compared with lowering the max to 2,** which works today: about as good overall, and more precise in all six.
> - **What it doesn't do:** leave fields empty that should be. With a minimum of 1, every one of the 149 fields meant to hold nothing got a tag.
>
> **The two open questions, answered:**
>
> 1. **What the minimum starts at under Strong:** 1, as now. A curator who wants empty fields sets it to 0.
> 2. **Whether it should be the default:** yes. Saved settings stay as they are, so only schemes not yet tagged see it.
>
> **Still unsure:** whether curators would rather remove wrong tags or add missing ones. The default assumes removing is more tiresome. The beta can say.

## Issue 2: [#319](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/319)

> **AutoTag: rank a document's matches by its best section, not the mean of its best two**
>
> Part of #183.
>
> When AutoTag matches from a document, it searches each section, and scores a concept by the mean of its best two (`rankConcepts`). A concept with one strong section is pulled down by its next best, and those are the ones a scheme's run misses too.
>
> **Evidence.** 90 documents picked at random from three demo packages, 213 searches:
>
> | | Mean of two | Best one | Change, 95% |
> |---|---|---|---|
> | Intended concepts that Find matches shows | 69% | 74% | +2 to +10 points |
> | Shown concepts that were intended | 48% | 50% | 0 to +5 |
> | Intended concepts among the 8 Rank matches takes | 86% | 89% | 0 to +6 |
>
> The research chose the mean of two because it best reproduced tags made from the concept's side. That's the side that misses single sections.
>
> **What changes**
>
> - [ ] `rankConcepts` takes a concept's best chunk score
> - [ ] A refresh's shortlist follows. No difference showed there (93% and 94% of intended concepts in its 15)
> - [ ] `needsReview` covers Find's best match even when it doesn't stand out, so nothing Find showed disappears without a word. That happened in 5 of 136 fields, and 4 of the 5 were right. With the best chunk it's 1 in 136
> - [ ] A decision entry that amends D96, and the research's note in `shortlist.ts`
>
> **Costs:** none in searches. Documents with one section don't change.
>
> **Still unsure:** all 90 were written by one model. `MATCH_SPREAD`, tuned for the mean of two, was left at 1.5 and worked. It could be measured again.

## Issue 3: [#320](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/320)

> **AutoTag panel: say when a Precision level makes no difference**
>
> Part of #183.
>
> In a small taxonomy, Precision hardly works, and nothing says why. In all six demo taxonomies of 22 concepts or fewer, *Acceptable* and *Permissive* give exactly the same tags. In one of 11 concepts, all four levels do.
>
> **Why:** each level's bar has a floor. Strong never falls below the score that the top 8% of all document and concept pairs reach (D41). With 11 concepts, that's less than one tag a document, so the floor is already above the bar the level asks for.
>
> **The floors are doing their job.** Without them, Permissive in Traveler Interests goes from 121 tags to 176, and precision from 50% to 43%. In Key Ingredients, recall rises 4 points and precision falls from 41% to 34%. So keep them, and explain.
>
> **What changes**
>
> - [ ] Where a level gives the same thresholds as the one before it, the control says so: "Same as Acceptable for this scheme. It's already as open as it can be without matching by chance."
> - [ ] It points to what does work there: the max tag count, and which matches to use
> - [ ] A line in *Tagging with AutoTag*
>
> No searches: `levelThresholds` works out both the level's bar and the floor, so it can tell which one decided.

## Issue 4: [#321](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/321)

> **AutoTag: when a concept and its broader one both match, keep the better-scoring one**
>
> Part of #183. For after the beta.
>
> AutoTag never gives both, and always keeps the narrower, even when the broader scored higher. In the museum package, *Portraits* loses its place to *Self-Portraits* and *Ruler Portraits*, which explains 11 of the 12 *Portraits* tags it missed there. *Portraits* had scored higher all 11 times, and 10 of the 11 were portraits of neither narrower kind.
>
> **Evidence.** Precision, recall, in percent, at the default settings.
> *Precision: the share of tags given that were intended. Recall: the share of intended tags given.*
>
> | | University | Human Past | Health | Museum |
> |---|---|---|---|---|
> | Narrower always wins (now) | 63, 57 | 50, 51 | 90, 52 | 21, 45 |
> | Better-scoring wins | 64, 55 | 51, 52 | 91, 52 | 25, 53 |
>
> Clearly better in the museum, clearly but slightly in Human Past, and level in the other two. Where the broader one scored higher, it alone was intended 65 times, the narrower alone 16, both 10, and neither 45.
>
> **What changes**
>
> - [ ] `planField`'s specificity rule, as a third value beside `narrower-wins` and `off`, or in place of `narrower-wins`
> - [ ] Pinned and existing tags keep today's behavior
> - [ ] The golden test, which holds the rule to the research's tagger
>
> **Still unsure:** it was noticed in the museum's own results, so nothing was held back to check it on. Most of the evidence is one taxonomy.
>
> **Until then,** `specificity: 'off'` lets a field hold both, and helped the museum about as much (26, 56).

---

## No change needed

- **Each concept against its own usual score.** It helped travel and the museum, and hurt the university badly (F1
  0.60 to 0.49). At half strength it hurt nothing, and added little to #318. It would also need a new measure
  stored for every concept. *Doubt:* in large taxonomies the usual scores were estimated, since only a document's
  best 12 are stored.
- **One bar for each document type.** Never worth more than 2 points. The university's profiles, the reason for the
  idea, stayed short of tags.
- **Never repeating a concept across fields.** Right for the university's related fields (precision 32% to 40%),
  and wrong for health, where the main topic belongs in both (91% to 42%). The schema's author knows which, and
  AutoTag can't. It belongs in the guides.
- **Facets.** A choice about schemas, not AutoTag's logic. See the guidance notes.
