# Demos: what's open, and how they're run

*The working document for the demo packages, the demo sites and the guides. Started 2026-12-30. It replaces the status table and
"Left for later" in [`kickoff-coordination-2.md`](kickoff-coordination-2.md), whose section 4 (how Andy works) and section 5
(traps) still hold.*

**One session keeps this file:** `local_fd649e47-4060-4884-9ae4-8e9f86bea442`, in `.claude/worktrees/demo-packages`, on
`chore/demo-next`. Other sessions send it their open items and don't edit it here.

## Sending an item

Message that session with one entry for each open item. "Nothing open" is a useful answer too.

> **What:** the question or to-do, in a sentence.
> **Kind:** a decision for Andy, a to-do, or something to know.
> **Where:** the branch, file, page or document.
> **If nobody does it:** what happens.
> **Recommendation:** yours, and what it would take.

Leave out what's finished, and anything already below.

## 1. Decisions for Andy

### The ones that matter

| # | Decision | Recommendation |
|---|---|---|
| D1 | **Settled 2026-12-30:** `chore/demo-next`, both museum branches and `claude/318-minimum-under-strong` are pushed, as a backup and with no pull request | Push again after each day's work. A branch that isn't pushed exists only on this Mac |
| D2 | **Read the three guides:** `docs/creating-taxonomies.md`, `docs/autotag-prompts.md`, `docs/improving-autotag-results.md` | One round of edits, then the pull request. The beta needs them online first: see T9 |
| D3 | **The museum: three left.** Add artists' names to 527 records in `demo`; choose the wording for who chose the themes; merge both branches. **Settled 2026-12-30:** the exhibitions' wording, which is on the site; no copy of the pictures; and "All one size" as the first view | Its session asks for these itself. Merge when it says it's done |
| D4 | **Which alternate labels to add,** for all five sites: [`alternate-labels.md`](alternate-labels.md) | The ones marked Yes. The tool is ready for them |
| D5 | **Settled 2026-12-30:** the small ones, below | |
| D6 | **How the demos are run and looked after:** section 3 | One conversation, after D1 to D3 |
| D7 | **How much more checking the museum's themes need** before a museum client sees them. No person has checked the 868 that an AI chose | Look through the three or four rooms you'd open. Have the first 217 compared with their pictures, as a list only: about 6 agents, and at most 9% of a five-hour limit |

### D5: the small ones, settled

| | Decision | State |
|---|---|---|
| a | Discard four leftover drafts in `demo`: Brewer's Grain Bar, Natural Sciences, Climbing Kilimanjaro Fairly and The Original Affluent Society | Done. `demo` has no drafts of content or concepts |
| b | Drop "halitosis," and allow no medical terms as the shop's hidden labels | In the files, and the rule is in the shop package's README. **Not published** |
| c | Keep the daytime photograph on Dark Nights in the Namib | Nothing to do |
| d | Leave Uluru's guide without a photograph | Ask the park before any public showing or recording |
| e | The shop's empty sentence ends "for any step" | In the code. The site on 3042 shows it once it's rebuilt |
| f | Remove "eco travel" from Conservation Support | In the files. **Not published** |
| g | Drop the link from the university's Natural Sciences to the Library of Congress's "Science" | In the files. **Not published** |
| h | Keep the names The Long Way and Harbor Museum | Nothing to do |
| i | Keep the white frame around rooms on the museum's home page | Nothing to do |

**Ready to publish, with a yes:** b, f and g, and nine alternate labels for the shop and travel. It's 12 concepts, and all three dry runs
passed on 2026-12-30. Until then, a plain `demo:update` stops for these packages.

| Package | Add to its update |
|---|---|
| Shop | `--remove halitosis --remove "scent free"` |
| Travel | `--remove "eco travel" --remove wheelchair` |
| University | `--remove http://id.loc.gov/authorities/subjects/sh85118553` |

"Scent-Free" and "Wheelchair Access" already find what "scent free" and "wheelchair" did. "Halitosis" and "eco travel" will find nothing.

### I'd leave these as they are

- **Museum:** two exhibitions' texts speak as a curator, "We chose each one for its blue" and "Curators usually regret wear." It's the
  invented museum's voice, and the page now says that an LLM wrote it. (`blue.md` and `small-gods.md`)
- **Shop:** its 8 shaving products have no next step, and about ten other next steps are doubtful. Fixing it needs new facts, such as
  where on the body a product is used. It's a fair example of what a missing facet costs.
- **Shop:** no related terms across its four vocabularies. The spec settled it: the tags already connect them. Ignore the drafted pairs.
- **Travel:** a misspelling offers its term without saying why, and large photographs are a little soft on high-density screens.
- **Museum:** 55 of the 868 works fit no theme, nor do 13 of the 217, and Relics is empty. Add no themes: each would need a billed run.
- **Museum:** at relative size, the smallest works are specks. "All one size" is for that.
- **Checks left failing on purpose:** "Public health surveys" on the university, and "cancer," "heart disease" and "trouble sleeping"
  on patient education. They're real gaps.

## 2. To do

### In this order

1. ~~Push the backups.~~ Done.
2. Hear from the sessions that haven't reported: section 6.
3. Merge the museum, **with a yes,** then Andy checks that Presentation shows its drafts. Its data branch conflicts with T1 and T2 in
   `update.ts`, `update-plan.ts` and `update.test.ts`: both add an option to `planUpdate`, so keep both. Then the review session brings
   the museum's spec up to date, and 3044 is rebuilt: it still shows the site from before the review.
4. One pull request into `feat/embeddings-tagging`, once the guides are read. **Needs a yes.**
5. Publish the labels, in one update to `demo` for each package. **Needs a yes.**
6. **With a yes,** archive the finished sessions, and clear their worktrees and branches. Keep
   `claude/318-minimum-under-strong`.

### Fixes

| # | Fix | Where |
|---|---|---|
| T1 | **Done 2026-12-30:** `demo:update` moves a hidden label that the files now show, and takes out a label or link named with `--remove` | `demo/tools/update-plan.ts` |
| T2 | **Done 2026-12-30:** `demo:update travel` accepts the photographs we published, exactly as they are, and still stops on any other | `withPhotos` in `demo/tools/photos-plan.ts` |
| T3 | Say `--except uluru-from-the-ground` in the README. A plain `demo:photos travel --run` would add the picture the park wants a permit for | `demo/README.md` |
| T4 | **Museum:** typing "the" or "and" offers odd themes, such as Buddhas and Nudes | `demo/site/lib/museum-find.ts` |
| T5 | **Museum:** 50 works say only "Africa," though some records name the country. Do it before a client sees the site | `placeOf` in `demo/site/lib/museum.ts` |
| T6 | **Museum:** 12 of 40 works checked are drawn 6% to 21% too small, from margins or mounts. Works dated "before 1968" sort as 1968 | `demo/packages/museum/data/`. The list is `museum-sizes-second-check.md`, in the shared notes |
| T7 | **Shop:** add a test that compares the two lists of scented ingredients. If only one changes, "No added scent" could show a scented product | `demo/site/lib/scents.ts`, and the package's `scented-ingredients.md` |
| T8 | "Foodies" finds nothing, and "foodie" does. Shared by the sites' search | `singular` in `demo/site/lib/words.ts` |
| T9 | **Put AutoTag's docs pages online before inviting anyone to the beta.** They're published from `main`, and the "Improve Your Results" prompt links to one that isn't there yet | `docs/` |
| T10 | Commit the near misses for MeSH (101) and Library of Congress (36). They're the starting set for `closeMatch` and `broadMatch` | From the shared notes, to beside their taxonomies |
| T11 | Reword "How We Write and Review These Articles," which says real people check everything. Before filming | Patient education |

**Words to correct, in one commit:** `demo/README.md` lists two of the five site commands. Travel's spec says that the published tags are AutoTag's, and 82 of 90 picks: they're
the reviewed ones, and it's 84. `plan.md` says six sites, and 150 museum objects. `recommendations.md` still recommends #318 and #320.
`feature-backlog.md`, line 144, says Stats fails at 323 concepts, which #176 fixed.

### Later

- **Load states:** `demo:capture`, to reset a package for a live demo. Whether saved scores survive a reset is untested, and testing it
  on Human Past takes up to about 110 billed searches. Ask first.
- **Free tests:** 4 to 6 in [`taxonomy-forms.md`](taxonomy-forms.md), and two untried lines in the prompts: the five-question limit, and
  very general words.
- **The stress test,** at 500 to 2,000 concepts.
- **Search, as an article.** One session measured what labels, tags and hierarchy each add. It wants semantic search compared first.
- **Threads of their own,** which Andy set aside: how a maintained vocabulary improves a Sanity Knowledge Base; creating content from the
  vocabulary, and where Canvas fits; a coverage map of topics against content types and audiences. No chat assistant.
- "Copy as prompt" on the panel's messages (#310). It needs a design from Andy.
- #318, #320 and #321, after others have used the beta. Don't raise the first two before then.

### For the beta session

It hasn't been told any of these.

- AutoTag's drafts, deleted outside its panel, can come back when the panel opens. It happened with three university drafts.
- Studio's help for Definition and Example doesn't say what each does for matching (`src/skosConcept.tsx`).
- A scheme opened from the wrong workspace says that no field has AutoTag on. It could suggest another workspace.
- Staging to a release has never been tried on a project whose plan includes Content Releases.

**Not here:** the beta release itself, the plugin's issues, and six open Dependabot alerts on `main`, which have a session of
their own (`local_04f5d408-9293-4508-9852-d756ba8baf52`) and pull request #332.

## 3. Running and looking after the demos

**Proposals and open questions, none of them agreed.**

| Topic | Now | To settle |
|---|---|---|
| **Audience** | Each site has a kind of organization behind it. Human Past had none | Write down, for each: who it's for, and what it shows them. Retire one that can't answer |
| **Starting them** | Each site has its own command. Those running now were started by sessions, and stop when those are archived | One command that starts all five, run by Andy |
| **Where they run** | Only on this Mac, and never published | Is that still right for showing clients, or are recordings enough? |
| **The source of truth** | The files in `demo/packages/` make the first import. Studio edits to `demo` don't come back to them | Files first, then `demo:update`. Studio edits during a demo are discarded |
| **Changing a vocabulary** | Rules for hidden and related labels are in [`health-vocabulary-rules.md`](health-vocabulary-rules.md) | Who approves a change, and what's checked after it |
| **Checks** | Each site has its own set. Four searches are left failing on purpose: section 1 | When to run them: before a demo, after a data change, and before a plugin release? |
| **Backups** | In `_local/backups/` in the main checkout, on this Mac only. The undos have an order: see "To know" | Whether that's enough |
| **What the sites say about themselves** | Each says it's a demonstration. The museum says an AI chose its themes | One rule for all five, once the museum's wording is chosen |
| **Pictures and licenses** | Travel's are from Wikimedia Commons, with credits, and are uploaded to `demo`. The museum's are CC0, from Cleveland's servers, with no copy of our own (Andy, 2026-12-30) | Settled, unless the sites are ever published |
| **Updates** | `demo/site/` has its own packages and lockfile | Who updates Next.js there, and how often |

## 4. Human Past: dropped as a site, 2026-12-30

Andy: "There's not a clear audience, either potential client or user ... More a content collection looking for a use case than a
use case driven example."

**What became of the work,** settled by Andy the same day:

| Work | Outcome |
|---|---|
| The package: 81 documents, 42 concepts, reviewed tags | **Kept, unchanged,** as AutoTag's test collection. AutoTag was developed on it, its first run is the baseline for the other five, and the demo tools' tests use it |
| Its workspace in Studio, and its documents and scores in `demo` | **Kept, unchanged.** The load states test needs them. No reviewed tags, facts or hidden labels are published |
| Its tag plan for posts, which covers three fields at once | **Left alone.** It only had to be divided for a site |
| Two sketches, with dates, places and 179 quoted sentences | **Deleted.** They were never committed, and a second reader never checked the dates |
| The kickoff | **Kept,** marked as closed |
| Deep violet, and port 3045 | **Free** for another site |

**What it taught us,** for any later site:

- **Start from an audience and what they came to do.** The other five have one. This one began with a collection.
- **Ask what comes from the tags, and what was written for the site.** In the sketch Andy liked better, the tags only chose which
  articles met. The questions and quotations were ours. **A newly tagged document should take its place with nothing else written.**
- **A striking picture isn't navigation.** Depth looked good, and didn't help anyone find anything.

## 5. The sites

| Site | State | Server belongs to |
|---|---|---|
| Patient education, 3040 | Merged into `feat/embeddings-tagging`. The server runs a build from December 28 | AutoTag and demos |
| University, 3041 | The same | AutoTag and demos |
| Shop, 3042 | Merged here. Presentation shows drafts (Andy, 2026-12-28) | Demo sites and guides |
| Travel, 3043 | Merged here. Presentation shows drafts (Andy, 2026-12-29) | Demo sites and guides |
| Museum, 3044 | On two branches of its own, not merged. Andy's review is being worked on | A museum session |

The docs site, on 3055, and old sketches, on 3056 to 3058, belong to "Demo sites and guides" too. A server stops when its session is
archived.

**To know**

- **Undos.** Museum: undo the second run first. Shop: Beard and Ends Oil is only in `originals.ndjson`. Travel: the photographs can stay on for
  `demo:update travel` now.
- **Before `demo:update --replace-drafts` on the shop or travel,** compare the drafts' tags with `first-run.json`. In a rare case it takes a
  person's draft for AutoTag's, and deletes it. `--save` keeps an undo.
- **The shop's AutoTag panel may offer drafts that were deleted.** Choose Discard, not Publish.
- **A figure to quote with care:** 27 of AutoTag's 50 Fragrance-Free products list something scented, by the shop's own list. The package's
  "at least 18" counts only the 38 wrongly given it.
- **Accessibility:** the shop and travel pass automated checks. Nobody has tried a real screen reader on them, so don't claim more. Ten
  minutes with VoiceOver on each would settle it. Black on the shop's orange is 4.88 to 1, close to the 4.5 minimum.
- **Museum sizes** are approximate for bowls, boxes and low tables seen from above. The scripts that measured the pictures are only in the
  shared notes, in `museum-site/outlines/`.
- **`checks/unchanged.ts` can report false differences** on travel under load. Run it again before believing one.
- **The main checkout has two uncommitted edits of Andy's:** `docs/_sidebar.md`, whose change is already here, and `studio/schemaTypes.tsx`.

## 6. Sessions

| Session | Id | Reported |
|---|---|---|
| Museum site kickoff review: working. Its build is on 3144 | `local_ac42ccd2-8246-48f1-9ade-03721e06d7ee` | 2026-12-30: four items, all here |
| Next search indexing and taxonomy | `local_b42a6001-a325-4ec1-b9cd-c519938e6bb6` | Not yet |
| AutoTag: set up the beta release | `local_4d32cc4f-f795-4206-95ea-ab7ddfc40f04` | Not yet |
| Museum site | `local_57b9d0bd-8050-47a4-9f00-93d3620704ca` | 2026-12-30 |
| Museum data | `local_5e453457-54e9-4ee6-8473-145d62e070f4` | 2026-12-30 |
| Travel site | `local_6cab95c5-c9d7-4f64-b997-25ab526c7ac2` | 2026-12-30 |
| Travel data | `local_4458f1cf-1e41-49ce-aa85-b0e5082f635c` | 2026-12-30 |
| Shop site | `local_d79f8af5-9eca-40a0-8eea-3db37b51c256` | 2026-12-30 |
| Shop data | `local_50102a82-fafe-4e6f-9053-311c667df421` | 2026-12-30 |
| Demo sites and guides: coordinate what's left | `local_69cab209-4216-4498-a5d3-b7133601f182` | 2026-12-30 |
| AutoTag and demos: coordinate what's left | `local_daad561b-a7a7-4005-8188-3d54ecd9b7af` | 2026-12-30. Can be archived once 3040 and 3041 are taken over |

**The shared notes** are in `/Users/andyfitzgerald/Library/Application Support/Claude/side-session-notes/`, in folders named by session id.
Copy out what's needed before a session is deleted.
