# Demos: what's open, and how they're run

*The working document for the demo packages, the demo sites and the guides. Started 2026-12-30. It replaces the status table and
"Left for later" in [`kickoff-coordination-2.md`](kickoff-coordination-2.md), whose section 4 (how Andy works) and section 5
(traps) still hold.*

**One session keeps this file:** `local_5101ba74-97db-4333-87f6-b72255c7230a`, since 2026-12-31, in
`.claude/worktrees/demo-packages`, on `chore/demo-next`. Other sessions send it their open items and don't edit it here.
**The plugin's work as a whole** is sequenced by `local_b4cd06e9-f6a4-4823-a4e4-136fa56c7990`. This file covers the demos.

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
| D2 | **Settled: the guides are edited and merged** (2026-12-30), in #333. The advice taken out of Creating Taxonomies is in [`notes-for-future-iteration.md`](../notes-for-future-iteration.md) | Creating Taxonomies now links to the planning prompt (Andy, 2026-12-31). It goes online with T9. The clearer name is done too: that section is headed "Unneeded Tags" since `8ea7ce8`, and no page has a "Wrong Tags" heading |
| D3 | **Settled: the museum is finished** (2026-12-30). It's merged here, its artists' names are published on 527 works, and Presentation shows drafts (Andy). Andy's words: "From a taxonomy of 88 themes, matched using LLM assistance," and "Exhibition inclusion lists and descriptions are LLM generated." The other four sites keep "AI" | Nothing. Its checks pass on the merged site |
| D4 | **Settled 2026-12-30:** all 29 recommended labels are published, across the five sites. The ratings, and why five were left out, are in [`alternate-labels.md`](alternate-labels.md) | An article on staying independent and one on medical records would make two of those five worth adding |
| D5 | **Settled 2026-12-30:** the small ones, below | |
| D6 | **How the demos are run and looked after:** settled 2026-12-31, in section 3 | The three versions are built, and a load works |
| D7 | **Settled 2026-12-31:** Andy looks through the museum rooms they'd open for a client, and nothing else is checked. No person has checked the 868 themes that an LLM chose, and the page says how they were matched | Andy looks, before a showing |
| D8 | **Have the search checks' answers judged again?** The pages each search should find were chosen from files that show the tags, so the lists lean toward them. They're fine for catching mistakes. Totals such as "73 of 73" can't be published as success rates | Yes, if you want the article: by an agent that can't see the tags, then a rerun. Otherwise leave it |
| D9 | **Publish the first beta, 7.0.0-beta.1?** A quiet one, for Andy to try | Asked in the beta session, not here |

### D5: the small ones, settled

| | Decision | State |
|---|---|---|
| a | Discard four leftover drafts in `demo`: Brewer's Grain Bar, Natural Sciences, Climbing Kilimanjaro Fairly and The Original Affluent Society | Done. `demo` has no drafts of content or concepts |
| b | Drop "halitosis," and allow no medical terms as the shop's hidden labels | Published 2026-12-30. The rule is in the shop package's README |
| c | Keep the daytime photograph on Dark Nights in the Namib | Nothing to do |
| d | Leave Uluru's guide without a photograph | Ask the park before any public showing or recording |
| e | The shop's empty sentence ends "for any step" | In the code. The site on 3042 shows it once it's rebuilt |
| f | Remove "eco travel" from Conservation Support | Published 2026-12-30 |
| g | Drop the link from the university's Natural Sciences to the Library of Congress's "Science" | Published 2026-12-30 |
| h | Keep the names The Long Way and Harbor Museum | Nothing to do |
| i | Keep the white frame around rooms on the museum's home page | Nothing to do |

The labels and these removals changed 12 concepts, and the later labels for the university and patient education 12 more. The backups, the undos
and the steps are in `_local/backups/demo-labels-2026-12-30/` and `demo-labels-2026-12-30-second/`, in the main checkout. "Halitosis" and "eco travel" now find nothing, as agreed.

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
2. ~~Hear from every session.~~ Done.
3. ~~Merge the museum.~~ Done. The spec is up to date, 3044 runs the merged site, and Presentation shows drafts.
4. ~~One pull request into `feat/embeddings-tagging`.~~ Merged 2026-12-30, as #333.
5. ~~Publish the labels.~~ Done.
6. ~~Archive the finished sessions, and clear their worktrees and branches.~~ Done 2026-12-31: three worktrees and eleven merged branches are
   gone from this Mac. Keep `claude/318-minimum-under-strong`, and the beta session's two branches.

### Fixes

| # | Fix | Where |
|---|---|---|
| T1 | **Done 2026-12-30:** `demo:update` moves a hidden label that the files now show, and takes out a label or link named with `--remove` | `demo/tools/update-plan.ts` |
| T2 | **Done 2026-12-30:** `demo:update travel` accepts the photographs we published, exactly as they are, and still stops on any other | `withPhotos` in `demo/tools/photos-plan.ts` |
| T3 | **Done 2026-12-30:** the README says how to leave Uluru's photograph out | `demo/README.md` |
| T4 | **Done 2026-12-30:** typing only common words, such as "the," offers nothing on the museum's site | `demo/site/lib/museum-find.ts` |
| T5 | **Done 2026-12-30:** 39 of the museum's 50 African works show their country. The other 11 name several, guess, or name none. Africa's page has all 97 works from there, Egypt's included | `placeOf` in `demo/site/lib/museum.ts`, and `places` in `settings.ts` |
| T6 | **Museum:** 12 of 40 works checked are drawn 6% to 21% too small, from margins or mounts. Works dated "before 1968" sort as 1968 | `demo/packages/museum/data/`. The list is `museum-sizes-second-check.md`, in the shared notes |
| T7 | **Done 2026-12-30:** a test compares the shop's two lists of scented ingredients | `demo/site/lib/shop.test.ts` |
| T8 | **Done 2026-12-30:** "foodies," and any word that ends in "-ie," is compared like its plural | `singular` in `demo/site/lib/words.ts` |
| T9 | **Put AutoTag's docs pages online before inviting anyone to the beta.** They're published from `main`, and the "Improve Your Results" prompt links to one that isn't there yet | `docs/` |
| T10 | **Done 2026-12-31:** the near misses for MeSH (101, on 77 concepts) and Library of Congress (36, on 23) are in the repo, as test data for mapping properties. **"Similar" and "close" don't mean `closeMatch`:** many are `relatedMatch`, such as Preventing Falls and MeSH's Accidental Falls. Each needs a decision | `mesh-near-misses.csv` and `lcsh-near-misses.csv`, beside their taxonomies |
| T11 | Reword "How We Write and Review These Articles," which says real people check everything. Before filming | Patient education |

The outdated words found on 2026-12-30 are corrected.

### Later

- **Three versions of each package** (Andy, 2026-12-31), built, and described in [`demo/README.md`](../../../demo/README.md#switch-a-package-to-another-version).
  - **A load works.** Andy loaded Human Past's `first-run` on 2026-12-31. `demo` had exactly the built file, no other package changed, and AutoTag
    called its matches up to date, with no searches. Human Past's documents now hold AutoTag's tags.
  - **Left to find out:** whether new scores still sit well beside saved ones, since a load makes Sanity embed the text again. Editing one concept
    in Human Past and refreshing it takes about 1 search, and would show it. Ask first.
  - `reviewed` was compared with `demo` on 2026-12-31, and has the same tags and text for all five sites. `first-run` has the recorded run's tags.
  - The shop's Bad Breath has changed since its run, so AutoTag will ask to refresh it.
  - A load of patient education would delete one draft, with a pin and a block, that Andy made on 2026-12-30.
- **Free tests:** 4 to 6 in [`taxonomy-forms.md`](taxonomy-forms.md), and two untried lines in the prompts: the five-question limit, and
  very general words.
- **The stress test,** at 500 to 2,000 concepts.
- **Search, as an article.** [`search-comparison.md`](search-comparison.md) has what labels, tags and hierarchy each add, from 15 searches on
  each of two sites. It's committed and pushed (Andy, 2026-12-31), so anyone can read it on GitHub. Two things come before publishing any figure: D8, and comparing
  semantic search, which is billed.
- **Threads of their own,** which Andy set aside: how a maintained vocabulary improves a Sanity Knowledge Base; creating content from the
  vocabulary, and where Canvas fits; a coverage map of topics against content types and audiences. No chat assistant.
- "Copy as prompt" on the panel's messages (#310). It needs a design from Andy.
- #318, #320 and #321, after others have used the beta. Don't raise the first two before then.

### The beta

**The beta session keeps this:** `local_4d32cc4f-f795-4206-95ea-ab7ddfc40f04`. The steps are in [`beta-releases.md`](../beta-releases.md). As
it reported on 2026-12-31:

- **Ready and tested, on this Mac only,** on `chore/183-beta-ready` at `ef2a2f2`. That has `main` and the feature branch in it, #333 included.
- **Each step left needs Andy's yes, in that session.** It won't take one passed on by another session.
- **No breaking change can go to `main` until AutoTag is stable.** It would publish 7.0.0 without AutoTag.

**Before inviting anyone else** (kept here so that they aren't lost, and the beta session's to do):

- T9: five of AutoTag's pages aren't online, and the panel links to two of them. It needs a docs-only pull request to `main`, since the
  feature branch can't go there yet. Mark the pages Beta.
- One more screenshot, of the cost before a first run. Its place on the page is hidden until then.
- One place for feedback, which Andy chooses, and the message to testers.
- Studio's help for Definition and Example should say what each does for matching (`src/skosConcept.tsx`). Andy's wording.

**After the beta:** a scheme opened in the wrong workspace could suggest another one. In Figma, "Semantic Search Embedding Queries" should say
"searches."

**Known limits, left alone until there's feedback:** two people refreshing at once both pay. A refresh within about a minute of an edit can
score the old text. Deleted documents' scores stay. A pin can outlive its tag. Staging to a release takes about 1.2 seconds a document, from
one sample of 10. A draft AutoTag made and someone deletes in Studio is staged again (D92, approved): use Discard in the panel.

**Not here:** the plugin's issues, and Dependabot. #332 is merged, and cleared the six alerts of 2026-12-30. Two new ones are open, both for
`glob`, a development tool, with pull request #334. The beta session suggests leaving it until the first beta is out.

## 3. Running and looking after the demos

**Settled where it says so. The rest are proposals and open questions.**

| Topic | Now | To settle |
|---|---|---|
| **Audience** | **Settled 2026-12-31:** the table below | Nothing |
| **Starting them** | **Settled 2026-12-31:** `pnpm demo:sites` builds and starts all five, in Andy's own Terminal. Control-C stops them | Nothing |
| **Where they run** | **Settled 2026-12-31:** only on this Mac, never published. Live in meetings and calls, and recorded for talks, posts and docs | Nothing |
| **The source of truth** | **Settled 2026-12-31:** the files in `demo/packages/`. Anything changed in Studio is expected to be overwritten when a package is loaded again | Nothing |
| **Changing a vocabulary** | **Settled 2026-12-31:** rare. Andy edits the `.csv`, or asks for it. They don't want to spend time polishing the demos. Rules for labels are in [`health-vocabulary-rules.md`](health-vocabulary-rules.md) | Nothing |
| **Checks** | **Settled 2026-12-31:** each site has its own set, run before a showing, and after any change to its vocabulary, tags or code. Not for plugin releases, since no site uses the plugin's code. Four searches are left failing on purpose: section 1 | Nothing |
| **Backups** | In `_local/backups/` in the main checkout, 46 MB. Time Machine covers that folder. It hadn't reached its disk since about 2026-12-24, and was copying again on 2026-12-31 | Andy lets it finish. A package can be put back from the repo now, scores included |
| **What the sites say about themselves** | All five say that they're demonstrations, what's invented, and who or what made them | Nothing |
| **Pictures and licenses** | Travel's are from Wikimedia Commons, with credits, and are uploaded to `demo`. The museum's are CC0, from Cleveland's servers, with no copy of our own (Andy, 2026-12-30) | Settled, unless the sites are ever published |
| **Updates** | `demo/site/` has its own packages and lockfile. No known security problems on 2026-12-31 | Proposed: no schedule. Update only for a security warning that matters, or if something breaks |

**Who each site is for** (Andy, 2026-12-31)

| Site | For | Shows |
|---|---|---|
| Patient education | Health systems and clinic networks with a large library | A big, deep vocabulary finds articles in readers' words |
| University | Universities, and others split into departments | One vocabulary connects what the org chart keeps apart |
| Shop | Online shops with a catalog to filter | Small vocabularies work together when each asks one question |
| Travel | Publishers with guides and stories | Tags and facts, such as season and place, work together |
| Museum | Museums, archives and other collections | Themes answer what the catalog's own fields don't |

## 4. Human Past: dropped as a site, 2026-12-30

Andy: "There's not a clear audience, either potential client or user ... More a content collection looking for a use case than a
use case driven example."

**What became of the work,** settled by Andy the same day:

| Work | Outcome |
|---|---|
| The package: 81 documents, 42 concepts, reviewed tags | **Kept, unchanged,** as AutoTag's test collection. AutoTag was developed on it, its first run is the baseline for the other five, and the demo tools' tests use it |
| Its workspace in Studio, and its documents and scores in `demo` | **Kept.** It was the first package loaded as `first-run`, so its documents hold AutoTag's tags now. No reviewed tags, facts or hidden labels are published |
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

| Site | State | Server, 2026-12-31 |
|---|---|---|
| Patient education, 3040 | Merged into `feat/embeddings-tagging` | Up |
| University, 3041 | The same | Up |
| Shop, 3042 | The same. Presentation shows drafts (Andy, 2026-12-28) | Up |
| Travel, 3043 | The same. Presentation shows drafts (Andy, 2026-12-29) | Up |
| Museum, 3044 | The same. Presentation shows drafts (Andy, 2026-12-30) | Up |

**All five belong to this session, and stop when it's archived.** `pnpm demo:sites` starts them all, from the repository root, and
`pnpm demo:site <name>` starts one. They were built on 2026-12-31. The docs site, on 3055, and old sketches, on 3056 to 3058, are down too. The Studio on 3333 runs from this worktree, in Andy's own Terminal.

**To know**

- **Undos.** Museum: undo the labels first (`demo-museum-labels-2026-12-30/`), then the artists' names (`demo-museum-before-makers-2026-12-30/`), then 2026-12-29's
  second run, then its first. Shop: Beard and Ends Oil is only in `originals.ndjson`. Travel: the photographs can stay on for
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
- **Keep the `demo-packages` worktree.** It holds things that aren't in git: `demo/site/.env.local`, with the token Presentation needs, which is
  never printed or copied, and `_local/`, with Andy's guide edits as they left them and the older `compare/` folder.
- **The main checkout has two uncommitted edits of Andy's:** `docs/_sidebar.md`, whose change is already here, and `studio/schemaTypes.tsx`.
  Its five uncommitted screenshots are the ones already committed here.

## 6. Sessions

| Session | Id | State, 2026-12-31 |
|---|---|---|
| Demo cleanup, servers and upkeep | `local_5101ba74-97db-4333-87f6-b72255c7230a` | Keeps this file |
| STM beta release coordination | `local_b4cd06e9-f6a4-4823-a4e4-136fa56c7990` | Sequences the plugin's work |
| AutoTag: set up the beta release | `local_4d32cc4f-f795-4206-95ea-ab7ddfc40f04` | Keeps the beta |
| Demo Coordination | `local_fd649e47-4060-4884-9ae4-8e9f86bea442` | Handed over, and its servers are stopped. Can be archived |

**Archived, with nothing open:** the museum, travel and shop sessions, "Next search indexing and taxonomy," "Demo sites and guides" and "AutoTag
and demos."

**The shared notes** are in `/Users/andyfitzgerald/Library/Application Support/Claude/side-session-notes/`, in folders named by session id.
Copy out what's needed before a session is deleted.
