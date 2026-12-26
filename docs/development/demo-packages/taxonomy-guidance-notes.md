# Taxonomy guidance: notes

*Started 2026-12-24 with the travel pilot. Finished 2026-12-26, after all six packages were scored. Written so the
user guides (#309) and the agent prompts (#310) can be made from it. Not documentation itself.*

**How we know each thing:** *measured* (and on how many packages), *from the code*, or *judgment*. The evidence is
in [`logic-experiments.md`](logic-experiments.md) and each package's `results/README.md`.

**One caution for anyone quoting a figure:** all but the museum's records were written by one model, which also
wrote the taxonomies. The museum did worst. Publish what to do, and be careful about promising numbers.

## 1. The approach: start with the defaults, then tune to an outcome

**Expect to tune.** Collections and vocabularies differ in quality and in how alike their parts are, and that's
normal. The defaults are a place to start. The controls and previews are how a curator gets from there to what they
need. *(Andy)*

*Measured, six packages:* at the same default settings, health's articles got fewer than half the topics they
should have, with 91% right. The museum's objects got twice the tags they should have, with 19% right. Neither
taxonomy was broken.

### Decide what "good" means first

| What you want | Settings to try | What it costs |
|---|---|---|
| **A few tags you can trust,** published with light review | Strong matches, max 1 or 2 | Many fields stay empty: about a third, in the six packages |
| **One good tag in every field** | All matches, min 1, max 1 | Secondary topics |
| **A shortlist for an editor to trim** | All matches, min 1, max 3 or 4 | About half the tags may be wrong |
| **The best coverage** | Permissive, All matches, max 4 or more | The most wrong tags |

*(measured, six packages)*

### A tuning loop

1. **Find matches,** once. It's the only step that costs searches. Everything after is free, and changes nothing
   until you tag.
2. **Open the Staging Preview** for one field. Read 20 documents you know, and count the wrong tags and the missing
   ones.
3. **Change one thing.** Too many wrong: lower the max first, then choose Strong matches, then raise Precision. Too
   much missing: the reverse.
4. **Look at the same 20 again.** Stop when the next change trades one kind of mistake for the other.
5. **If the same concept keeps going wrong, it's the concept,** not the settings. See section 2.
6. **Tag a small batch,** review it, then do the rest.

- **Max tag count is the simplest good move.** Going from 4 to 2 raised precision clearly in five of the six
  packages. *(measured)*
- **Trust the labels.** Strong tags were intended about two thirds of the time, and good ones about a third, though
  it ranged widely: strong from 43% to 96%, good from 9% to 83%. *(measured, six packages)*
- **Settings can't fix a wrong best match.** If the first tag is often wrong, go to "Everything is weak" below.
  *(measured)*
- **Tune each taxonomy on its own.** Settings belong to a scheme. *(from the code)*

## 2. Problems, causes and fixes

### Too many tags, and many are wrong

| How to tell | Likely cause | What to do |
|---|---|---|
| The first tag is usually right, the later ones not | The settings are too open for this collection | Lower the max, or choose Strong matches |
| The same few concepts are wrong everywhere | Those concepts are too general | See the next problem |
| Fields that should be empty have one tag each | The minimum | Set Min tag count to 0, and choose Strong matches or Strong and good matches |

### One concept is on everything

*How to tell:* look through Stats for counts far above the rest, or for a label that repeats down the preview. Five
concepts gave about half of the wrong tags in travel, and ten did in the museum. *(measured)*

- **It has only a label.** Add a definition and an example. Human Past's Dendrochronology was meant for 2 articles
  and given to 32. *(measured. Not every label-only concept does this: three others didn't)*
- **It could describe anything here.** Portraits, in an art collection. Hiking, in a travel guide. Say in the
  definition what makes it a subject and not a setting. If you can't, it may not be worth tagging. *(measured that
  it happens; the fix is judgment)*
- **Its example describes how such things are made or used in general.** The museum's Nudes talks about chalk,
  paper and students, which fits any drawing. Rewrite it around what only this concept has. *(judgment, untested)*
- **It's defined by an absence.** Fragrance-Free went to products full of fragrance: a search sees the subject, and
  misses the "free." Make it a checkbox. *(measured, once)*
- **For one or two documents, block it there.** Blocking is per document and field. *(from the code)*

### A concept is never used, or misses documents it should be on

- **It's a top concept with others beneath it.** Those are never tags, by default. *(from the code)*
- **It has narrower concepts.** See the next problem.
- **Its definition or example leaves out how it shows up here.** Local Spending described hotels and guides. The
  documents were about buying from makers, and it matched none of its ten. Name every main way it appears.
  *(measured that it failed; the cause is judgment)*
- **Its example is set somewhere your content never goes.** That can pull it away from its documents. *(measured,
  once)*
- **It's a scope note doing the work.** AutoTag doesn't read them, or alternate labels. *(from the code)*
- **The text barely mentions it.** See "Secondary topics are missing."
- **It isn't published,** or was edited since the last refresh. *(from the code)*

### Broad concepts are missing

*How to tell:* documents get narrow tags, and never the wider one above them.

- **AutoTag won't put a concept beside its own broader one.** The narrower one stays, by default. *(from the code)*
- **Broad concepts also match less well.** In health, concepts with narrower ones beneath them were given 11% of
  the time they should have been, and the rest 48%. Few of those misses came from the rule. *(measured, one
  package)*
- **What to do:** usually nothing. Tag with the narrow concept, and let the site or a query gather documents under
  the broad one. If a field really needs both, a developer can set `specificity: 'off'`. *(judgment)*

### Secondary topics are missing

*How to tell:* most documents get one good tag, and nothing after it.

- **The main topic sets the bar.** Where every document has one very strong match, the others look weak beside it.
  Choose Permissive, and All matches. In health, that took recall from 52% to 58%, and precision from 90% to 79%.
  *(measured, one package)*
- **The topic gets one section of a longer piece.** Open the document, and use Find matches: it reads the text
  section by section. *(measured)*
- **The topic is mentioned once.** AutoTag looks for what text is about. A method named in a profile won't be
  found. Tag it by hand, or make it a field. *(measured, once)*

### Two concepts get mixed up

- **Sharpen both definitions** to say what sets each apart. The definition does the telling apart: without
  definitions, precision and recall both fell in three packages. *(measured)*
- **Take each one's terms out of the other's example.** Two methods with similar examples pulled each other in.
  *(observed)*
- **If you can't say the difference in a sentence, they may be one concept.** *(judgment)*

### Fields that should be empty get filled

*A minimum of 1 fills every field.* All 149 fields meant to hold nothing got a tag at the defaults. Strong matches
with a minimum of 0 left three quarters of them empty, and also a third of the fields that should have had one.
*(measured, six packages)*

- **If empty is a fair answer for a field, set its scheme's minimum to 0.**
- **If it's usually the right answer, AutoTag may be the wrong tool for that field.** See section 3.

### Two fields hold the same tag

*How to tell:* a primary field's tag shows up again in a related field. AutoTag fills each field on its own.

- **Sometimes that's right.** Health's main topic belongs in its topics as well.
- **If it isn't, give the second field its own branch or its own taxonomy,** or have editors remove the repeats. In
  the university, 43 of 50 programs repeated their primary field as a related one. *(measured)*

### One type of document does worse than the others

*How to tell:* preview each type on its own. Researcher profiles got too few tags beside courses and programs, from
one taxonomy.

- **One set of bars covers every type a scheme tags.** Tuning for one type moves the others. *(from the code)*
- **What to do:** stage the types separately, at different settings: choose one type, tune, tag it, then the next.
  *(from the code; not tried)*
- **Look at the text.** A type that lists facts gives AutoTag little to match. *(judgment)*

### Precision doesn't change anything

- **In a taxonomy of about 20 concepts or fewer, that's expected.** The two looser levels gave identical tags in
  all six such taxonomies, and in one, all four did. AutoTag won't lower the bar into chance matches. *(measured)*
- **Use the max, and which matches to use.** Both work at any size.

### One document came out wrong

- **Open it and use Find matches.** On the four travel guides the run did worst on, it found what the run missed.
  *(measured)*
- **Treat "needs review" as a lead, not a doubt.** It was right 32 times in 58, on 90 documents. *(measured)*
- **Don't expect Rank matches to remove the run's wrong tags.** It scores them the same way. Remove or block them.
  *(from the code, and measured)*

### Everything is weak, whatever the settings

*How to tell:* the first tag is wrong about as often as it's right.

- **Does the text say what you're tagging?** Museum records describe who made a work, and how. The taxonomy asked
  what it shows. AutoTag only knows what's written. Add a short description of the subject, or tag from the images
  by hand. *(measured that it did worst; the cause is judgment)*
- **Is the right text being read?** Check the projection, and each field's content fields. *(from the code)*
- **Do the examples sound like your content?** Read five documents, then the examples. *(judgment)*
- **Is the title the only text?** Clear ones worked, and clever ones didn't. *(measured, ten products)*
- *Length isn't the reason.* Among the museum's objects, short records did as well as long ones. *(measured)*

### The taxonomy is slow, or hard to look after

- **Past about 300 concepts, slowdowns may start to show.** Health's tree, at 316, was "a tiny bit slow," not
  worryingly so. Larger taxonomies can still be made, and still work. *(Andy, one person's impression, not
  measured. The test at 500 to 2,000 concepts hasn't been done)*
- **It's near the point to consider two things:** splitting one large taxonomy into smaller vocabularies, or a
  dedicated commercial taxonomy tool. Speed is one reason. Keeping governance manageable is the other. *(judgment,
  Andy)*
- **Size doesn't hurt matching.** The largest taxonomy had the best first matches. *(measured)*

## 3. Planning fields and taxonomies

**Make a separate field, with its own small taxonomy, for each question that nearly every document answers.**
*(measured; the idea is Andy's)*

If you can name clearly separate aspects of your content (what it's about, which need it meets, which step it
belongs to), those fields are easier to tag than one field that needs three or four right tags from one large,
many-sided taxonomy. That goes for people as well as AutoTag. *(for people: judgment)*

- **Each aspect gets its share.** With the shop's four taxonomies joined on one field, the strongest subject
  crowded out the rest. Documents meant to have a value got a right one 20 times in 94, against 59 with separate
  fields. *(measured)*
- **Accuracy gains a little,** at the same number of tags. *(measured: clear in the shop, mixed in travel)*
- **The best results of all came from fields that ask for one thing.** "What's the main topic?" and "Which primary
  field?" were 84% to 88% right. *(measured, two packages)*

**Don't split a taxonomy just because it's large.** Treating each branch as a field did no better than one field,
and much worse at the default settings. Most branches apply to few documents, and each field still tries to fill
itself. Health's Aging suited 13 articles of 150. *(measured, four packages, approximately)*

**Test each field you plan:**

1. **Would nearly every document have an answer?** If fewer than about two thirds would, expect wrong tags, and
   plan on a minimum of 0. *(the number is judgment)*
2. **Is it a subject, or a fact?** AutoTag judges what text is about. A certification, a price band, a date or a
   legal status is a field someone fills in. *(judgment)*
3. **Is it one question?** "What would I go for?" and "What's done responsibly here?" are two. *(judgment)*
4. **Could a value fit anything in the collection?** Waterless and Plastic-Free told their products apart least of
   any. *(measured, once)*
5. **Does the text say it?** If an editor would have to look at the picture, AutoTag can't know.
6. **Is it about who or what kind, not what about?** Leave audiences and formats out. *(judgment)*

**More fields need tighter settings.** Four fields at the defaults gave 7.4 tags a document, and one gave 2.5.
*(measured)*

**Set a limit on every array field** with `rule.max()`, at what an editor would really want. AutoTag reads it.
*(from the code)*

## 4. Writing concepts

- **Write for people first.** Every note should read well to an editor choosing a tag. Where that and AutoTag
  disagree, AutoTag should change. *(Andy)*
- **They don't have to be perfect.** Get every concept a definition and an example, run it, then fix the ones that
  go wrong. *(judgment)*
- **The definition explains, and tells concepts apart.** "A kind of X that Y." *(measured)*
- **The example demonstrates, and finds content like itself.** A scene that a document about the concept might
  hold. *(measured)*
- **An example names its subject.** Read alone, it should be clear which concept it belongs to. *(Andy)*
- **Put the words people really use in the example,** synonyms included: "bike tour," "paddleboards." *(from the
  code)*
- **Keep an example to about 400 characters.** Longer ones separated content worse. *(measured, in the research)*
- **Don't copy sentences from the content.** Sharing its terms is the point. *(the research's rule)*
- **In a flat taxonomy, say what kind of thing each concept is.** "Travel on foot," not "a travel interest in…" for
  all of them. *(judgment)*
- **A label names one thing.** "Hiking," with "Walking" as an alternate, not "Hiking and Walking." *(judgment)*
- **Use the scope note for people:** what's included, what isn't, and which concept to use instead. *(standard
  practice)*

## 5. Checking a taxonomy before spending searches

- **Write the boundary for each pair that could be confused.** *(judgment)*
- **Watch for one-way pairs.** Waste Reduction sent litter on trails to Trail Care, which never mentioned litter.
  *(found in the pilot)*
- **Say "use X" or "use X as well."** People read the first as either/or. *(found in the pilot)*
- **Look for cases at the edge,** such as limiting visitors by price. *(found in the pilot)*
- **Have someone tag 20 documents from the definitions alone.** Where they hesitate, so will AutoTag. Their list of
  unclear definitions was worth more than the score. *(done once)*
- **Check idiom as well as spelling.** *(found in the pilot)*

## 6. Preparing content

- **Say what it's about near the start,** in the title and summary. *(judgment. Titles that hid the subject did no
  harm when the body was clear: measured, the university)*
- **Use headings.** A search from the document splits there, so a section is read on its own. *(from the code)*
- **For documents past about 8,000 words, put a summary first in the projection.** Sanity drops the end of long
  ones. *(documented; not tested)*

## 7. For an agent helping with this

*For the prompts (#310). The reader is a coding agent working for a developer.*

**Ask before starting:**

- What will the tags be used for: browsing, search, related content, context for an assistant?
- Which mistake costs more, a wrong tag or a missing one? That picks the starting row in section 1.
- Who reviews the tags, and how many can they get through?
- Which documents does this person know well? Tune on those.

**Work in this order:**

1. Read 20 or more real documents, of every type, before proposing a taxonomy or a field.
2. List the questions the content answers, and for each, about what share of documents has an answer. Propose a
   field for each that most do (section 3).
3. Draft concepts, and show them before saving.
4. Run the checks in section 5.
5. Say what a first run costs, and wait for a yes. Searches are billed.
6. After the run, sort problems into **settings, concepts, fields or content,** and fix them in that order:
   settings are free, and reversible.
7. Change one thing at a time, and say what it did on the same documents.

**Things to say plainly:**

- The defaults are a start, and tuning is expected. Don't present a first run as the result, or as a failure.
- "I can't tell from the text" is a finding. Say it about the content, not the taxonomy.
- A concept that tags nothing may be a gap in the content, and fine to keep.

**Don't:**

- Rewrite many concepts at once. Each edit makes its scores stale, and you won't know which one helped.
- Copy sentences from documents into examples to raise a score.
- Split a taxonomy, or add fields, to fix a settings problem.
- Set Precision for a small taxonomy and expect a change.

**What an agent can't know:** what the organization's people call things, what its audience looks for, and what's
coming next. The work that finds out, and lets a reader decide how to do it:

- **Content discovery:** what's there, and what it's about.
- **Stakeholder interviews and review:** the words people use, and the distinctions they need.
- **Usability and tree testing:** whether the audience finds things where the taxonomy puts them.
- **A governance plan:** who can add or change a term, and when it's looked at again.

**On content an agent writes:** have a different agent check the facts. Of 60 travel documents, 45 needed a
correction. The worst were about access, safety, and words put in a real community's mouth. *(measured, once)*

## 8. The questions the packages were built to answer

| Question | Answer |
|---|---|
| Does a value that could fit anything tag everything? | Yes. Waterless went to 34 products and guides it shouldn't have |
| What happens to a product with only a title? | A little worse. Clear titles work |
| Do oblique titles hurt? | No, when the body is clear |
| Does a deep taxonomy spread tags across parents and children? | No. It misses the parents |
| Do 316 concepts slow the panel? | The tree, a tiny bit |
| Do short texts score lower? | Not among the museum's records |
| Does ranking hold across six groups of searches? | Yes, to within about 0.01 |
| Is a small taxonomy easier than a large one? | Size isn't what matters. Overlap is |

## 9. What isn't known

- **Whether rewriting a weak concept fixes it.** We measured what goes wrong, and took definitions and examples
  away. We never rewrote one and ran it again. *It would cost one search for each concept, for every 199
  documents.*
- **How real content does.** Only the museum's is real.
- **How people tune.** The loop in section 1 comes from the measurements. No curator has followed it yet. The beta
  can say.
- **Where large taxonomies really slow down.**

## From Andy's edits to the travel taxonomies

**Three examples changed, all for the same reason:** read alone, they could have been about something else. Cycling
gained "the *bike tour* group," Train Journeys "the *train* carriages," and Water Activities paddleboards and
snorkelers. The first draft had left the terms out on purpose, on a rule with nothing behind it. It had confused
copying a document's sentences, which makes a false match, with using a concept's terms, which doesn't.
