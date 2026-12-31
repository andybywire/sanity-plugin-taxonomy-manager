# Museum: AutoTag's results

## First run, 2026-12-26

480 searches in six groups, default settings. Never staged, so its tags are worked out from the stored scores with
the plugin's own code (`pnpm demo:compare museum`). `first-run.json` has every document's given tags and scores,
and intended tags for the 232 that have any planned: 217 objects and 15 exhibitions.

| | Intended | Given | Both | Precision (95% range) | Recall | Best match was intended |
|---|---|---|---|---|---|---|
| Objects | 320 | 709 | 137 | 19% (17 to 22) | 43% (38 to 48) | 100 of 204 |
| Exhibitions | 34 | 43 | 24 | 56% (44 to 65) | 71% (56 to 84) | 13 of 14 |

*Precision:* the share of tags given that were intended. *Recall:* the share of intended tags given.

**The weakest results of the six, on the only text we didn't write.** The objects' records are a real museum's. The
exhibitions, like every other package, were written by the model that wrote the taxonomies, and did about as well
as the others do. So the other packages may flatter AutoTag.

### What it shows

- **Its best guess is right about half the time,** where other packages reach 65% to 99%. No setting can fix that.
  The ranking is weaker here, not only the bar.
- **And then it gives twice too many:** 3.3 tags an object, where 1.5 were meant. Strong tags were intended 95
  times in 234 (41%), and good ones 41 in 464 (**9%**).
- **The bar is too low for how well it matches.** The default asks that two thirds of documents have a strong
  match, and only about half have a right one. Scores of 0.55 and up were intended 45 times in 58. The bar was
  0.475.
- **Concepts about art in general match any artwork.** Ten concepts gave almost half of the unintended tags.
  Portraits, Nudes, Battle Scenes, Scholar's Studio and Tea Drinking lead. Portraits is among the best 12 for 683
  of the 1,100 documents.
- **Their examples may be why.** Nudes' describes chalk, paper and students drawing from casts, which sounds like
  any drawing's record. Not tested: it would take searches.
- **A record often describes how a work was made,** not what it shows. Worship (16 missed), Animals and Portraits
  (12 each) are often plain from the object, and barely in its text.

### Do very short texts score lower?

**Not within the objects.** From the shortest fifth (about 350 to 500 characters) to the longest (820 to 2,500),
the best match averages 0.50 to 0.52, and precision runs from 17% to 22% with no trend. Exhibitions average 0.70
with about 2,300 characters, but they were also written to be about their themes, so length isn't shown to be the
reason.

### Does ranking hold across six groups of searches?

**Yes, as far as this can show.** Precision by group runs from 17% to 23%, and the average best match from 0.49 to
0.52. Objects with the same description but for their titles score within about 0.02 of each other across groups,
and within 0.01 to 0.02 in the same group when their titles differ as much. If there's a group effect, it's about
0.01 at most.

### Are the wrong tags wrong?

**Mostly.** I read 40 of the 572 unintended tags, picked at random. About 5 were defensible, such as Nudes on a
bronze of Hercules, or Battle Scenes on a charging cavalryman. The rest weren't: Nudes on a bowl painted with
plovers, Battle Scenes on a beach at Deauville.

### The edge cases

- **All 13 objects that fit nothing were tagged anyway,** and so was Blue, an exhibition about a color.
- **Leisure and Worship were never given** to any of the 1,100, nor was Trade. The first two were meant for 24
  objects.
