# Taxonomy guidance: notes

*Started 2026-12-24, with the travel pilot. Raw notes for the agent prompts (#310), for a Sanity
developer handing taxonomy work to an agent. Not documentation yet. Each note says how we know:
**measured**, **from the code**, or **judgment**, to be tested as the packages are scored.*

## Before an agent starts

An agent can draft structure, definitions and examples quickly. It can't know what an organization's
content covers, what its people call things, or what its audience looks for. The tasks that find out:

- **Content discovery:** what's there, and what it's about.
- **Stakeholder interviews and review:** the words people use, and the distinctions they need.
- **Usability and tree testing:** whether the audience finds things where the taxonomy puts them.
- **A governance plan:** who can add or change a term, and when it's looked at again.

## What to tag, and what not to

- **Don't auto-tag a fact that has to be right.** AutoTag judges what text is *about*. A certification,
  a price band or a legal status is a field someone fills in. *(judgment)*
- **One question per taxonomy.** Interests answer "what would I go for?" and practices answer "what's
  done responsibly here?" The same guide can be Train Journeys in one and Lower-Carbon Transport in the
  other. Mixed into one list, they'd compete for the same few tags. *(judgment)*
- **Leave out audiences and formats.** "Family travel" says who, not what. *(judgment)*

## Writing a concept

- **Write for people first.** Every note a concept carries should read well to an editor choosing a tag.
  Where that and AutoTag disagree, AutoTag should change (Andy). *(decided)*
- **AutoTag reads the label, definition and example.** It doesn't read scope notes (#315) or alternate
  labels. *(from the code)*
- **Define by kind and difference:** "a kind of X that Y." *(measured: it improved matches)*
- **In a flat taxonomy, say what kind of thing each concept really is.** With a parent, the parent is
  the X. Without one, starting every definition "a travel interest in…" gives them all the same
  opening and tells them apart less. Interests here start with their own kind: "travel on foot,"
  "recurring public celebrations." *(judgment: Responsible Practices mostly uses "the practice of…",
  so the two can be compared)*
- **A scope note settles what belongs.** What's included, what isn't, and which concept to use instead:
  "For visits to the place food is grown, use Farm Visits." *(standard practice)*
- **An example is a scene, and it names its subject.** It describes something a document about the
  concept might, with no real names. Someone reading it alone should be able to tell which concept it
  belongs to. *(Andy; and the research built its examples from each definition's own terms)*
- **Use the example for the words people really use,** alternate terms included: "bike tour,"
  "paddleboards." AutoTag doesn't read alternate labels, so this is where it meets them. *(from the
  code)*
- **Keep neighbors' terms out of it.** In the research, two sibling methods with similar examples pulled
  each other onto the same pieces. *(observed)*
- **Keep it to about 400 characters.** Examples of about 1,200 separated content worse. *(measured)*
- **Labels name one thing.** "Hiking," with "Walking" as an alternate label, not "Hiking and Walking."
  *(judgment)*
- **Don't copy sentences from the content.** A document would then match its own words. Using the same
  *terms* is fine, and is the point. *(the research's rule: no run of six words shared)*

## Checking a draft

- **Write the boundary for each pair that could be confused,** in both scope notes. If you can't say it
  in a sentence, the two are probably one concept. *(judgment)*
- **Check the idiom as well as the spelling.** The first draft here was spelled the American way and
  still said "rota" and "round by the bins." *(found in the pilot)*

- **Have someone tag a sample without seeing the intended tags, before spending searches.** An agent did it
  for travel's 60 documents: 169 of 173 intended tags matched. The misses showed where the plan was too
  generous. Its list of definitions it found unclear was worth more than the score. *(done once; the same
  model wrote and tagged, so agreement is flattering)*
- **Watch for one-way pairs.** Waste Reduction sends "litter on a trail" to Trail Care, and Trail Care never
  mentions litter. *(found by the blind tagger)*
- **"Use X" or "use X as well"?** Say which, since a tagger reads the first as either/or. *(found by the blind
  tagger)*
- **Look for cases on the edge of a definition.** Limiting visitors by price, or tourism a park and a
  community run together: each needed a line saying it counts. *(found by the blind tagger)*

## After the first run

From travel's first run (`studio/demo/packages/travel/results/`).

- **Check which concepts tag far more than you expected, and which tag nothing.** A few concepts gave about
  half of the unintended tags. One matched none of its ten documents. *(measured, once)*
- **Say in the definition or the example every main way a concept shows up in the content.** Local Spending
  described hotels and guides, and the documents were about buying from makers. A scope note doesn't help
  here: AutoTag doesn't read it. *(measured that it failed; the cause is judgment)*
- **Keep the examples.** We suspected travel's scenes, full of guides and villages, of matching everything.
  Without them, just as many tags were wrong, only different ones, and the strongest matches got a little
  worse. *(measured, once)*
- **But read an example against the content.** One set somewhere the content never goes can pull a concept
  away from its documents: Local Spending found 2 of its 10 without its example, and none with it. *(measured,
  once)*
- **Trust strong matches first.** Strong tags were intended 80% and 62% of the time, good ones 27%.
  *(measured, once)*

From the shop's first run (`studio/demo/packages/shop/results/`):

- **Watch for concepts defined by an absence.** "Fragrance-Free" matched products full of essential oils: the
  search sees the subject, not the "free." Keep these as a checkbox. *(measured, once)*
- **If a field should often be empty, don't use a minimum of 1.** Minimum tags were intended 14% of the time.
  *(measured, once)*
- **A value that could fit anything separates nothing.** Waterless and Plastic-Free told their
  documents from the rest least well of any (0.75, where 0.5 is chance and most concepts reach 0.9). *(measured, once)*
- **Give short content a telling title.** With only a title to read, clear ones worked and clever ones failed.
  *(ten products)*

From the university's first run (`studio/demo/packages/university/results/`):

- **Expect better results where concepts are far apart.** Strong tags were intended 97% of the time here, leaving
  out related fields, against 80% and 62% for travel and 57% for the shop. *(measured, once each)*
- **Two fields on one taxonomy will repeat each other,** a primary field in its related fields above all.
  Check for it, or give each field its own branch or taxonomy. *(measured: 43 of 50 programs)*
- **Types that read differently score differently, under one bar.** Profiles got too few tags beside programs
  and courses. Look at each type's results on its own. *(measured, once)*
- **Don't expect a tag for something mentioned once,** such as a method in a profile. *(measured, once)*

From the label-and-example experiment (`query-text-experiment.md`):

- **A concept needs both its definition and its example.** The example finds content like itself. The definition
  helps choose between concepts that could all fit. Without definitions, precision and recall both fell in
  three packages. *(measured, 171 searches)*

From the document-side experiment (`document-side-experiment.md`):

- **A topic that gets one section of a longer piece can be missed by a scheme's run.** The whole piece is
  embedded together. Searching from the document reads it section by section, and can bring the topic back.
  *(measured, eight documents)*
- **Treat Needs review as a lead, not a doubt.** It marks a term the document's own text points to and the run
  scored low, which is what a missed section looks like. *(measured: right 4 times in 7, on eight documents)*
- **Don't expect Rank matches to take away a run's wrong tags.** It scores them the same way the run did. Remove or
  block those by hand. *(from the code, and measured)*
- **Headings help.** The document side splits at them, so a section with a heading is read on its own. *(from the
  code)*

## Content written by agents

- **Have a different agent check the facts.** Of 60 documents, 45 needed a correction after a careful first
  draft. The worst were about access, safety, and words put in a real community's mouth. *(measured, once)*

## Where this is going

Users' definitions and examples will be of every quality, so the guidance is mostly for **finding and fixing
problems**, not for writing perfect concepts (Andy, 2026-12-24). No recommendation, and no change to the tool's
logic, is settled until all six packages have been scored.

Questions raised by the four new packages, to check against their first runs:

- **Shop:** does a value that could fit anything, such as Waterless, tag everything? What happens to a product
  with only a title? Is a field's own small taxonomy easier or harder than a branch of a big one?
- **University:** do oblique titles hurt? Do a field and its method (Anthropology, Ethnography) pull each other in?
- **Health:** does a deep taxonomy spread tags across parents and children? Do 316 concepts slow the panel?
- **Museum:** do short texts score lower than long ones? Does a concept's rank hold across six groups of searches?
- **All:** how do the shares of strong and good matches that were intended compare with travel's 80% and 27%?

## From Andy's edits

**Travel, first pass (2026-12-24).** Both structures, and every label, definition and scope note, stood
as drafted. Three examples changed, all for the same reason: read alone, they could have been about
something else.

| Concept | Added |
|---|---|
| Cycling | "the *bike tour* group" |
| Train Journeys | "the *train* carriages" |
| Water Activities | paddleboards and snorkelers, seen closer to shore |

Four more had the same gap and were changed to match: Festivals ("carnival"), Sacred Places ("temple,"
"pilgrims"), Hiking ("trail," "hiker") and Trail Care ("hikers," "trail").

**The draft had left the terms out on purpose,** on a rule that turned out to have nothing behind it: that
an example shouldn't lean on its label. It had confused two things. Copying a document's *sentences*
makes a false match; using a concept's *terms* doesn't.
