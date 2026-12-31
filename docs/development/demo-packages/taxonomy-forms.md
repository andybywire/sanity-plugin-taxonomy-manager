# What form of taxonomy suits each outcome

*Draft, 2026-12-28. The first part is meant for the Creating Taxonomies page. The rest is for us: how sure each claim is,
and how to test all the guidance.*

## Draft for the docs

### Choose a Form That Fits the Job

There's no ideal size or shape for a taxonomy. What works depends on what you want it to do, and a form that's right for one
job can get in the way of another. Start with the outcome that matters most to you, and let that decide how large, deep, and
detailed your vocabulary should be.

| What you want | What tends to work | Where to put your effort |
| --- | --- | --- |
| **Recommend related content** | One specific vocabulary, with as many levels as the subject needs | Concepts narrow enough that sharing one means something |
| **Help people navigate** | A small vocabulary of two or three levels | Labels your audience recognizes, and groups that don't overlap |
| **Filter a collection** | Several small, mostly flat vocabularies, each answering one question | Values that nearly every item has |
| **Improve search** | Any size, with plenty of alternate and hidden labels | The words people really type |
| **Give context to AI tools** | Clear definitions and scope notes, with relationships spelled out | Saying what each concept means, and what it doesn't |

**Recommending related content** calls for detail. Two articles that share "Health" have little in common. Two that share
"Gestational Diabetes" almost certainly do. The hierarchy matters as much as the detail: it connects an article on
Gestational Diabetes with one on Type 2 Diabetes, even though they share no tag.

**Navigation** calls for restraint. Each extra level is another choice someone has to get right, and a very long list is
hard to read. If your vocabulary is large and already matches users' mental models, you don't need a second one for navigation. Show its top level or two, and roll up nested categories under their parent terms.

**Filtering** works when each filter asks a different question such as "What is it for?" and "What is it made from?"
Give each question its own vocabulary, even if it only has ten terms. Combined into one, the strongest subject tends to
crowd out the rest. If a question applies to only some of your content, it may not make a good filter.

**Search** depends less on size than on names. People may rarely type your preferred label. Alternate labels cover the other
terms they use, and hidden labels catch misspellings and shorthand you wouldn't want to display. The hierarchy helps a
broad search, such as "heart disease," find articles about specific conditions.

**AI tools** can only use what you've written down. A bare list of labels leaves a model to guess what you mean by each one.
Definitions, scope notes, and explicit relationships defined by broader terms make your meaning explicit. Stable identifiers let other systems refer to
the same concept.

### One Vocabulary or Several?

Split by question, not by size. If two sets of terms answer different questions about the same item, such as its subject
and its audience, keep them apart. If they answer the same question, such as its topic, keep them together, even when the list is long.

Many projects need more than one vocabulary form. A common arrangement is a detailed vocabulary for subjects, whose top levels also
serve as navigation, and a few small ones for filtering.

## How sure we are

| Claim | Basis | Confidence |
|---|---|---|
| Recommendation needs specific concepts and a hierarchy | Measured on health, below | Good, on one collection |
| Navigation should be shallow, but not one long list | Published research, below. Not ours to measure here | Good |
| Filters: one small vocabulary for each question | Standard practice in faceted classification. For AutoTag, measured in the shop: documents got a right value 59 times in 94 with separate fields, and 20 with one | Good |
| Search depends on labels most | Measured on 30 searches, below | Good, with a caveat |
| AI tools need definitions and relationships | For AutoTag, removing definitions lowered accuracy in three packages. For other tools, early research, mostly preprints that haven't been reviewed | **Fair.** Word it carefully |
| Split by question, not size | Measured: treating branches as separate fields did no better in four packages, and much worse at the defaults | Good, for tagging |
| Many projects need more than one form | Judgment | Andy's call |

**Recommendation.** Health's writers picked 390 related articles by hand. Using the reviewed tags cut to different depths,
this is how many of those picks reach the first four suggestions:

| Form | Picks found | Suggestions that were picks |
|---|---|---|
| 11 broad topics | 17% | 11% |
| Two levels | 57% | 39% |
| Three levels | 67% | 56% |
| The full vocabulary, exact matches only | 63% | 55% |
| **The full vocabulary, using its hierarchy** | **78%** | 54% |

Adding `related` links didn't help the ranking here, at the one weight tried. They may still help a reader who browses, so
the draft doesn't claim more. One model wrote the articles, the tags and the picks.

**Search.** Thirty searches, 15 for each site, written before search was built, and the results each should have:

| Search uses | Health | University |
|---|---|---|
| The words in the text alone | 45% | 16% |
| Preferred labels | 45% | 37% |
| Plus the hierarchy | 45% | 48% |
| **Plus alternate labels** | **87%** | **93%** |
| Plus hidden labels | 94% | 100% |

*Caveat:* the searches were chosen to exercise these features, so they show what each part adds, not how often real
searches need it.

**Navigation.** A [1998 study](https://www.microsoft.com/en-us/research/publication/web-page-design-implications-memory-structure-scent-information-retrieval/)
found that more depth hurt people's searching, and that a medium mix of depth and breadth beat the broadest, shallowest
structure. [Nielsen Norman Group](https://www.nngroup.com/articles/flat-vs-deep-hierarchy/) says much the same, and
recommends card sorting and tree testing to settle it for a real audience.

## Testing the guidance

| What | How | Cost | When |
|---|---|---|---|
| **1. Does rewriting a weak concept fix it?** The central advice on the results page, and never tried | Rewrite five concepts in travel and five in the university that often go wrong, following the page. Say what should improve before searching. Compare each concept's tags before and after, and check that its neighbors don't get worse | **10 searches,** and it changes those concepts' stored scores, which are backed up | First |
| **2. Do the starting settings do what the table says?** | Work out each row for all six packages from stored scores | Free | First |
| **3. Do the other fixes work?** Lower max, separate types, All matches with Permissive | The same way, for each package that has the problem | Free | First |
| **4. Does form matter for recommendation with AutoTag's own tags,** and in another collection? | Repeat the first table with AutoTag's tags. The university needs a set of picks made first | Free | Next |
| **5. Do definitions help AI tools?** | Have an agent sort 40 documents using labels alone, then with definitions and scope notes, and compare with the reviewed tags | Free of searches | Next |
| **6. Can someone follow the page?** | Give an agent only the page and a package with a problem, and see whether it finds the cause. Then Andy, on a real one | Free | After 1 to 3 |
| **7. Navigation** | Tree testing with real people. The packages can't answer this | | On a real site |

**Tests 1 to 3 are done** (2026-12-28), in [`guide-tests.md`](guide-tests.md). Six of nine rewritten concepts improved, so
the page still leads with rewriting. The order of the settings advice changed, and some costs are stated more plainly.

## Learning from real sites

As Andy uses the beta on real sites, note for each: the content and how much of it, the vocabulary's size and form, what
the tags are for, the settings that worked, which problem on the page came up, whether its fix helped, and anything the
page didn't cover. Five sites' notes would be worth more than another demo package.
