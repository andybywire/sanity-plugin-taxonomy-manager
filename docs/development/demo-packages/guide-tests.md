# Testing the guide: does its advice work?

*2026-12-28. Tests of [Improving AutoTag's Results](../../improving-autotag-results.md) on the six demo packages.
10 searches, all for Test A. Everything else is offline, from the first runs' stored scores. Raw data:
`evidence-guide-tests.json`.*

*Right: a tag the document was written to have. Precision: the share of tags given that were right. Recall: the share
of intended tags given. F1 is both in one figure. "Clear" means the 95% range of a change, resampling documents, leaves
out zero.*

## The answers

- **A. Rewriting a weak concept: usually, not always.** Six of nine rewrites made the concept better, one made no
  difference, and two made it worse. On documents not read while rewriting, it was again six of nine. The effect on a
  whole package was small.
- **B. The settings table: true.** All four rows hold in every package, except that health's editors would have little
  to remove. "Some fields will stay empty" is too mild: it's 30% to 40% of them.
- **C1. Too many wrong tags: lowering the max first is right.** The next two steps are in the wrong order. A stricter
  precision costs less than Strong matches. Strong matches pays off only where the *first* tag is often wrong, which is
  the case where the page says settings won't help.
- **C2. Missing secondary topics: a poor trade.** All matches with Permissive found 9% of what was missing, with 5 wrong
  tags for each right one.
- **C3. Fields that should be empty: it works, and empties more fields that shouldn't be.** Only the shop came out ahead.
- **C4. Settings for each type: no gain that shows,** in the university or anywhere else.

## Test A: rewriting a concept

**The control passed.** An unchanged copy of Interviews scored within 0.02 of the stored scores on all 87 documents, and
changed no tags.

Each row changes one concept and nothing else, at the default settings. Figures are right / given / intended.

| Concept | Before | After | F1 | 95% range of the change | Unread half, F1 | |
|---|---|---|---|---|---|---|
| Hiking | 12 / 27 / 16 | 13 / 19 / 16 | 0.56 to 0.74 | +0.07 to +0.32 | 0.50 to 0.78 | **better** |
| Farm Visits | 4 / 16 / 4 | 4 / 11 / 4 | 0.40 to 0.53 | -0.05 to +0.33 | 0.44 to 0.67 | **better** |
| Local Spending | 0 / 0 / 10 | 4 / 4 / 10 | 0.00 to 0.57 | +0.18 to +0.84 | 0.00 to 0.80 | **better** |
| Fair Work | 4 / 18 / 4 | 1 / 2 / 4 | 0.36 to 0.33 | -0.48 to +0.51 | 0.25 to 0.00 | no change |
| Off-Season Travel | 5 / 14 / 6 | 6 / 25 / 6 | 0.50 to 0.39 | -0.29 to +0.08 | 0.20 to 0.20 | **worse** |
| Literacy Education | 4 / 11 / 4 | 4 / 6 / 4 | 0.53 to 0.80 | +0.06 to +0.64 | 0.67 to 1.00 | **better** |
| Interviews | 5 / 11 / 17 | 8 / 16 / 17 | 0.36 to 0.48 | -0.09 to +0.35 | 0.44 to 0.71 | **better** |
| Surveys | 3 / 5 / 13 | 5 / 11 / 13 | 0.33 to 0.42 | -0.25 to +0.41 | 0.00 to 0.40 | **better** |
| Systematic Reviews | 2 / 8 / 7 | 1 / 7 / 7 | 0.27 to 0.14 | -0.40 to +0.03 | 0.22 to 0.00 | **worse** |

- **Three gains are clear: Hiking, Local Spending and Literacy Education.** The page already uses the first two as its
  examples. Without them it's four better, one level and two worse, with one clear.
- **Both concepts that were rarely used got better.** Of the seven that were on too much, four got better.
- **Off-Season Travel shows the main trap.** Its new example was advice in a guide's voice: when to book, what's shut.
  Every guide says things like that, so it matched more of them, and wrong tags went from 9 to 19. "Sound like something
  you'd publish" worked against "write about what only this concept has."
- **Fair Work shows the other one.** Its old example was about porters, as several of its documents are. The new one was
  about hotel staff. It lost 13 of its 14 wrong tags, and 3 of the 4 it had right.

### What it did to everything else

| | Precision | Recall | F1 | Wrong tags | Right tags |
|---|---|---|---|---|---|
| Travel, all five rewrites | 48 to 51 | 66 to 66 | 0.555 to 0.577 | 122 to 109 | 113 to 114 |
| Travel, the three that helped on the half read | 48 to 52 | 66 to 68 | 0.555 to 0.591, clear | 122 to 107 | 113 to 117 |
| University, all four | 63 to 64 | 57 to 57 | 0.597 to 0.607 | 137 to 132 | 236 to 239 |
| University, the one that helped on the half read | 63 to 64 | 57 to 57 | 0.597 to 0.602, clear | 137 to 133 | 236 to 237 |

- **With a min of 1, another tag often takes the place of the wrong one.** Fair Work's rewrite brought in 11 tags for
  other concepts, and 10 were wrong. Its taxonomy went from 65 wrong tags to 62, not to 52.
- **Checking each edit and undoing the bad ones is worth it in travel.** On the unread half, keeping the three that had
  helped on the read half took F1 from 0.550 to 0.597. Keeping all five gave 0.566. In the university, keeping all four
  did a little better (0.622 against 0.608).

| Other tags changed by each rewrite | Added (right) | Removed (right) |
|---|---|---|
| Hiking | 1 (0) | 1 (1) |
| Farm Visits | 2 (0) | 1 (0) |
| Local Spending | 0 (0) | 3 (0) |
| Fair Work | 11 (1) | 0 (0) |
| Off-Season Travel | 0 (0) | 7 (3) |
| Literacy Education | 2 (1) | 0 (0) |
| Interviews | 2 (0) | 6 (2) |
| Surveys | 2 (1) | 7 (3) |
| Systematic Reviews | 2 (2) | 1 (1) |

### The advice each rewrite followed

The texts, before and after, are in the evidence file.

| Concept | Definition | Example |
|---|---|---|
| Hiking | Says when it's the subject: a trip planned around a route | Only what a hiking text has: stages, climbs, trail marks |
| Farm Visits | Says the farm is the place being visited | The harvest and the press, not breakfast and borrowed boots |
| Fair Work | Says it's how a business treats its employees | Pay, hours and contracts, at a hotel |
| Off-Season Travel | Says it's choosing quiet months over busy ones | Busy months against quiet ones, as advice |
| Local Spending | Names each main way it appears, makers first | Buying from a maker, in a guide's voice |
| Literacy Education | Says reading itself is what's taught | Only what reading instruction has |
| Systematic Reviews | Says it combines the results of studies | Written like a researcher's profile |
| Interviews | Says who talks with whom, and why | A profile: who was interviewed, and how many |
| Surveys | Names who is surveyed, and what for | A profile: a yearly survey |

## Test B: the settings table

Precision and recall, then tags per field, then the share of fields left empty.

| | Human Past | Travel | Shop | University | Health | Museum |
|---|---|---|---|---|---|---|
| Strong, max 1 | 85, 27; 0.7; 30% | 86, 37; 0.6; 38% | 72, 39; 0.6; 40% | 76, 30; 0.6; 40% | 97, 34; 0.7; 33% | 62, 29; 0.7; 30% |
| Strong, max 2 | 73, 31; 0.9; 30% | 73, 42; 0.8; 38% | 62, 50; 0.9; 40% | 76, 32; 0.6; 40% | 97, 34; 0.7; 33% | 50, 34; 1.1; 30% |
| All, min 1, max 1 | 81, 36; 1.0; 0 | 75, 52; 1.0; 0 | 52, 46; 1.0; 0 | 72, 48; 1.0; 0 | 93, 48; 1.0; 0 | 49, 32; 1.0; 0 |
| All, min 1, max 3 | 52, 49; 2.1; 0 | 49, 66; 1.9; 0 | 41, 70; 1.9; 0 | 63, 57; 1.3; 0 | 90, 52; 1.1; 0 | 25, 44; 2.6; 0 |
| All, min 1, max 4 | 50, 51; 2.3; 0 | 48, 66; 2.0; 0 | 39, 71; 2.0; 0 | 63, 57; 1.3; 0 | 90, 52; 1.1; 0 | 21, 45; 3.2; 0 |
| Permissive, max 4 | 44, 58; 2.9; 0 | 47, 66; 2.0; 0 | 38, 72; 2.1; 0 | 44, 64; 2.2; 0 | 79, 58; 1.4; 0 | 19, 48; 3.8; 0 |
| Permissive, max 8 | 37, 59; 3.5; 0 | 47, 66; 2.0; 0 | 38, 72; 2.1; 0 | 44, 64; 2.2; 0 | 78, 58; 1.4; 0 | 17, 51; 4.6; 0 |

*The Permissive rows use a min of 1, the default. The page doesn't give one for that row.*

| What to expect | True in | Notes |
|---|---|---|
| Some fields will stay empty | 6 of 6 | 30% to 40%. Outside the shop, nearly all of them should have had a tag |
| Secondary topics are left out | 6 of 6 | Where a field should have several tags, it found 26% to 41% of them |
| Editors will remove a good number | 5 of 6 | 37% to 79% of tags were wrong at 3 or 4. In health, 10% |
| The most wrong tags, and most review | 6 of 6 | In travel only 4 more than the default, and in the shop 34 more |

- **"A few tags you can rely on" depends on the max.** With 1, 62% to 97% were right. With 2, 50% to 97%.
- **"One good tag" is right about half the time** in the shop and the museum, and 72% to 93% elsewhere.
- **A max above 4 added almost nothing:** 15 right tags in all six packages, and 235 wrong ones. Many of these fields
  have a limit of 3 to 5 of their own.
- **"The widest coverage" still missed 28% to 52%** of intended tags.

## Test C: the other setting fixes

### Too Many Tags Are Wrong

Wrong tags removed for each right tag lost, all six packages together. More is better.

| Step | Removed | Lost | For each one lost |
|---|---|---|---|
| Default, then max 2 | 621 | 98 | **6.3** |
| Default, then Rigorous | 354 | 73 | 4.8 |
| Default, then Strong matches | 1,133 | 421 | 2.7 |
| Max 2, then Rigorous | 118 | 36 | **3.3** |
| Max 2, then Strong matches | 626 | 354 | 1.8 |

In points of precision and recall:

| Step | Human Past | Travel | Shop | University | Health | Museum |
|---|---|---|---|---|---|---|
| Default, then max 2 | +13, -5 | +9, -3 | +5, -10 | +4, 0 | +1, 0 | +11, -6 |
| Max 2, then Strong | +11, -15 | +16, -20 | +18, -11 | +9, -24 | +6, -18 | +17, -5 |
| Max 2, then Rigorous | +7, -3 | +3, -1 | +2, -2 | +4, -3 | +1, -1 | +2, 0 |
| **How often the first tag is right** | 80% | 75% | 52% | 72% | 92% | 40% |

- **The max first: supported.** It raised F1 in all six, clearly in travel and the museum.
- **Strong matches raises precision the most, at the highest cost.** It works by emptying about a third of the fields.
- **It helps where the first tag is often wrong.** After max 2, F1 rose clearly in the shop and the museum, and fell in
  the other four, clearly in three. The page's section is for people whose first tag is usually right, and they're the
  ones it hurts. *Seen afterward, in six packages, so a pattern to watch and not a rule.*
- **"Settings aren't likely to help" when the first tag is often wrong: not supported.** The museum is the clearest such
  case, and Strong matches with a max of 2 took it from 21% precision to 50%, for 11 points of recall.
- **A stricter precision is cheap but small:** 1 to 7 points after max 2.

### Secondary Topics Are Missing

All matches with Permissive, max 4, against the default.

| | Human Past | Travel | Shop | University | Health | Museum | All |
|---|---|---|---|---|---|---|---|
| Missing at the default | 96 | 59 | 176 | 181 | 278 | 193 | 983 |
| More right tags | 14 | 0 | 3 | 32 | 35 | 8 | 92 |
| More wrong tags | 45 | 4 | 34 | 205 | 54 | 120 | 462 |

- **It's a fair trade only in health** (1.5 wrong for each right), where few tags are wrong to begin with.
- **It did nothing in travel and almost nothing in the shop,** whose taxonomies have 11 to 22 concepts. Precision barely
  works in one that small, as [earlier work](logic-experiments.md) found.

### Fields That Should Be Empty Have Tags

| | Should be empty | Min 0: are | Strong: are | Should be filled | Min 0: left empty | Strong: left empty |
|---|---|---|---|---|---|---|
| Human Past | 1 | 1 | 1 | 87 | 5 | 25 |
| Travel | 7 | 3 | 6 | 113 | 16 | 40 |
| Shop | 116 | 61 | 91 | 434 | 50 | 128 |
| University | 9 | 6 | 6 | 271 | 64 | 107 |
| Health | 2 | 2 | 2 | 298 | 20 | 98 |
| Museum | 14 | 3 | 9 | 218 | 9 | 61 |
| **All** | **149** | **76** | **115** | **1,421** | **164** | **459** |

- **Neither empties them all.** Min 0 gets half, and Strong matches three quarters.
- **More fields are emptied wrongly than rightly,** except in the shop with a min of 0, where a fifth of the fields should
  be empty.
- **Most tags that min 0 takes away are wrong, though:** 155 of 240. In the university, health and Human Past,
  most were right.

### One Type of Document Does Worse

Settings were chosen for the best F1 on half the documents and scored on the other half, over 200 random splits, each
used both ways. There were 60 settings to choose from.

| | Default | One setting for all | One for each type | Change, range over splits |
|---|---|---|---|---|
| **University** | 0.598 | 0.604 | 0.604 | 0.00 (-0.03 to +0.03) |
| Human Past | 0.503 | 0.509 | 0.506 | 0.00 (-0.05 to +0.05) |
| Travel | 0.555 | 0.595 | 0.585 | -0.01 (-0.06 to +0.03) |
| Shop | 0.507 | 0.554 | 0.555 | 0.00 (-0.04 to +0.02) |
| Museum | 0.291 | 0.387 | 0.400 | +0.01 (-0.01 to +0.06) |

*Health has only one type.*

- **The types do want different settings.** University courses did best at Rigorous with a max of 2 (92% precision, 75%
  recall), and researchers at Permissive with a max of 2 (62%, 46%).
- **It just doesn't gain much.** On held-out documents: courses 0.79 to 0.81, programs 0.51 to 0.51, researchers 0.50 to
  0.52. The gap between types stays, so it comes from the text, as the page's second point says.
- **Halving the documents makes this a hard test.** A small gain could be hidden.

## The page, claim by claim

| Claim | Verdict |
|---|---|
| Most settings trade one mistake for the other | Supported |
| The table's four rows | Supported, with the notes above |
| A handful of concepts often cause a large share of the wrong tags | Supported: five concepts caused 22% to 62% |
| So one or two edits can improve a whole collection | Partly: the two edits that removed the most took away about 12 of travel's 122 |
| Say in the definition when it's the subject | Mostly: three of five tries better, one level, one worse |
| Its example is too general | Mostly: four of six tries better, one level, one worse |
| Name each of the main ways it appears | Mostly: two of three tries better, one worse |
| Rewrite the example to sound like something you'd publish | Mostly: four of five tries better, one worse. See the trap above |
| Preview the same documents again after an edit | Supported in travel |
| The first tag tends to be the best, and later ones less certain | Supported: 40% to 92%, then 17% to 71%, then 13% to 33% |
| Lower the max before you change anything else | Supported |
| It often makes the biggest difference | Partly: it's the best trade, but Strong matches changes more |
| Then Strong matches, then a stricter precision | Not supported: the other way around |
| If the first tag is often wrong, settings aren't likely to help | Not supported |
| All matches and Permissive for a second tag | Partly: few right tags, and more than "some" wrong ones |
| Set the min to 0, or choose Strong matches | Partly: "some fields" left empty is usually more than it fixes |
| Tag the types separately | Not supported as a gain. Harmless |
| A type that's mostly names and lists gives little to work with | Fits what's here, not tested |
| Editing one concept uses one search for every 199 documents | Supported: one search scored all 190 |
| Broader concepts, two concepts mixed up, the same tag in two fields, weak matches, Find matches in a document, unpublished concepts | Not tested |

## Suggested wording

**The table,** first row: "About a third of fields will stay empty." Last row, settings: "All matches, *Permissive*
precision, and a max of 4".

**Tune in Small Steps, step 3:** "Change one setting. If too many tags are wrong, lower the max first, then try a stricter
precision. Try Strong matches last: it removes the most wrong tags, and leaves about a third of fields empty. If too much
is missing, go the other way."

**One Concept Is on Everything:** replace "so one or two edits can improve a whole collection" with "so they're the best
place to start." Replace the example bullet's last sentence with: "Write about what only this concept has. Leave out
details that any of your documents might mention, such as when to book or what the weather's like."

After "Preview the same documents again to see what changed," add: "If the edit made things worse, undo it. When a wrong
tag goes, the next-best match may take its place, unless the min is 0."

**A Concept Is Never Used,** the bullet on style: "Rewrite it to sound like something you'd publish about this topic, and
only this one. If some documents already match, keep the details they match on."

**Too Many Tags Are Wrong:** in the first bullet, replace "often makes the biggest difference" with "usually gives the
best return." Put a stricter precision second. Then: "**Still too many?** Choose Strong matches, which leaves out
everything below the bar that Precision sets. It suits collections where even the first tag is often wrong. Where the
first tag is usually right, it removes a lot of good tags too." And replace the closing paragraph with: "If the first
tag is often wrong too, try Strong matches with a max of 1 or 2. If that leaves too little, see Everything Is a Weak
Match."

**Secondary Topics Are Missing,** first bullet: replace "Expect some extra wrong tags along with the right ones" with
"Expect several wrong tags for each right one, so save this for fields you'll review. In a small vocabulary, it may change
nothing."

**Fields That Should Be Empty:** "Set the min to 0, or choose Strong matches. Either will also empty some fields that
should have a tag, and often more of those, so it's worth it only when many of your fields should be empty."

**One Type of Document Does Worse:** put "Look at what the text says" first. Then: "**Tune the types separately,** if they
need different things. It's a small gain, so don't expect it to close the gap."

## Trying a prompt

*Added the same day. No searches.* An agent got the first version of the "Prepare Your Concepts" prompt, travel's concepts
and its guides, and nothing else. It was asked to review every concept and rank the problems.

- **It couldn't tell which concepts would go wrong.** Of the eight that did worst in the first run, it flagged three:
  Hiking, Local Spending and Visitor Limits. It cleared Fair Work, Farm Visits, Off-Season Travel, Conservation Support
  and Trail Care.
- **It suggested far too much:** new text for 16 of 26 concepts, in a taxonomy where every one already had a definition and
  an example.
- **What it did well:** it noticed where a scope note held something the definition needed.

So the prompt now fixes only clear faults, asks about the rest, and says that a run is what finds the weak concepts. *One
agent, on one package.*

### All four prompts, later the same day

*No searches. One agent (Sonnet) for each try, with the prompt, exported content, and no sight of the answers. Six tries.*

- **Prepare Your Concepts, second version.** Travel's 26 concepts, with four faults planted: a missing definition, a missing
  example, a definition that didn't say what the concept is, and an example that explained itself. It found all four, and
  suggested changes to 7 concepts, not 16. But the advice to copy a scope note's deciding part into the definition did harm:
  it copied what a concept *isn't*, such as "but not visits to the place food is grown." It also missed Local Spending, the
  one real fault we know of.
- **Third version,** which asks for common ways the documents show a concept, and says not to copy exclusions. All four
  planted faults again, Local Spending too, one weaker suggestion that it said was weak, and nothing copied. **This is the
  one on the page.**
- **Improve Your Results.** Responsible Practices, with 20 documents' tags from the first run. It asked for the settings,
  which the prompt now has a place for. Then it suggested one change, a max of 2, and said what it would do: 21 wrong tags
  down to 15, and 22 right ones down to 20. Stored scores agree. Next it rewrote Local Spending, Slow Travel and Fair Work,
  and no others. **Whether those rewrites help isn't known:** finding out takes 3 searches.
- **Plan a Taxonomy.** The shop's content, without its tags. From that alone it proposed four vocabularies: where you use it,
  what it helps with, ingredients, and a small one for how things are made. The shop's own are routine step, concerns,
  ingredients and values. It kept certifications, price and product type out. It asked twelve questions first, so the prompt
  now says five at most, which hasn't been tried.
- **Add the Words People Search With.** The university's 91 concepts, without their labels. The first version kept to the
  rules but missed what people type: 4 of 11 words from the site's search tests. It wouldn't suggest "climate change," since
  that's a topic and not a name for the field. The second lets a hidden label be looser, and found 8 of 11. It also filled
  nearly every space, with 237 hidden labels, some as broad as "science" and "tech." The prompt now says to leave those out,
  which hasn't been tried.

## Limits

- **Test A is small.** Nine concepts, one rewrite each, by one writer. Most were meant for 4 to 17 fields, so one or two
  tags can move F1 by 0.05. Fair Work has only one intended field in the unread half.
- **The rewriter is a model, like the one that wrote the content and the first definitions.** A person might do better or
  worse, and real content may behave differently.
- **Definition and example changed together,** so this can't say which did the work.
- **Concepts were picked for doing badly,** so some would look better after any change. The unread half doesn't fix that,
  since the pick used all the documents.
- **The rule had a gap.** Interviews misses even more fields than Surveys (12 against 10), but it was already picked, so
  Surveys took the "too little" place. All three of the university's method concepts came from one branch.
- **The searches named their documents by id,** as AutoTag's own runs do, and not by type. They're the same documents.
- **F1 counts a wrong tag and a missing one as equal.** A curator who minds one more than the other will choose
  differently, as the page says.

## The plan for Test A, written before any search

*As written.*

**Which concepts.** From each package's first run at default settings (All matches, Strict, min 1, max 4), leaving out
any concept with narrower ones, which the page says to handle another way:

- **Too much:** the concepts given most often to fields that weren't meant to have them. Ties go to the lower F1. Four in
  travel, three in the university.
- **Too little:** of the concepts that miss more than half the fields meant to have them, the one that misses the most.
  One in each package.

| Package | Concept | Why | Meant to have it | Given | Both | F1 |
|---|---|---|---|---|---|---|
| Travel | Hiking | too much | 16 | 27 | 12 | 0.56 |
| Travel | Fair Work | too much | 4 | 18 | 4 | 0.36 |
| Travel | Farm Visits | too much | 4 | 16 | 4 | 0.40 |
| Travel | Off-Season Travel | too much | 6 | 14 | 5 | 0.50 |
| Travel | Local Spending | too little | 10 | 0 | 0 | 0.00 |
| University | Literacy Education | too much | 4 | 11 | 4 | 0.53 |
| University | Systematic Reviews | too much | 7 | 8 | 2 | 0.27 |
| University | Interviews | too much | 17 | 11 | 5 | 0.36 |
| University | Surveys | too little | 13 | 5 | 3 | 0.33 |
| University | Interviews, unchanged | control | | | | |

**The page already uses two of these as examples.** Its "travel on foot" advice is about Hiking, and it names Local
Spending. The rule picks both, so both stay, and results are also given without them.

**The control** is Interviews, because the first run stored more scores for it (87) than for any other university
concept. It runs first. If its scores aren't within about 0.05 of the stored ones, the test stops.

**What counts.** Better: the concept's F1 against the intended tags rises by 0.05 or more at the default settings, with
that one concept changed and nothing else. Worse: it falls by as much. Anything between is no change. Tags that change
for every other concept in the package are counted too. A second look changes all the package's concepts at once.

**Halves.** Each package's documents are split in half at random (seed 20261228). Only the first half is read while
rewriting. Results are given for all documents, and for the unread half alone.

**What I expect.** Three or four of the five travel concepts better, mostly by losing wrong tags. One or two of the four
in the university: its method tags come mostly from short researcher profiles, which name methods in passing. Local
Spending better, though not on most of its documents. Few changes for other concepts, mostly next-best matches taking
the places left empty.
