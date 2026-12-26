# Kickoff: how accurate is AutoTag, and what should change?

*Written 2026-12-26, at the end of the session that built the demo packages.*

> **Done, 2026-12-26.** What came of it: [`recommendations.md`](recommendations.md) (the issues filed, and what needs
> no change), [`logic-experiments.md`](logic-experiments.md) (the evidence),
> [`taxonomy-guidance-notes.md`](taxonomy-guidance-notes.md) (what the guides are written from), and a
> `results/README.md` in each package. 213 more searches were spent. The next session starts at section 8.

You're picking up an investigation, not starting one. Six content and taxonomy packages exist to find out how
well AutoTag tags, and why it goes wrong. Three have been scored and studied. Andy is running the other three.

**Your goal,** in Andy's words: "recommend any logic changes needed to AutoTag, and/or create detailed notes for
creating good documentation that helps users and their agents use good strategies for assigning tags."

So finish with two things:

1. **Recommendations for the tool,** each an issue with its evidence, or a clear "no change needed."
2. **Notes complete enough to write the user and agent guides from,** in `taxonomy-guidance-notes.md`.

Don't change AutoTag's logic in this session. Recommend, and let Andy decide.

## 1. State

- **Branch:** `chore/demo-packages`, in its own worktree (`.claude/worktrees/demo-packages`), so Andy's other
  AutoTag and beta work isn't disturbed. Check what's pushed and committed before you start.
- **Dataset:** `demo` (project `zw90ihi2`, public). All six packages are loaded. One workspace each, at
  `/demo-<name>`.
- **Runs,** all on the default settings (Strict, All matches, min 1, max 4):

| Package | Searches | State |
|---|---|---|
| Travel | 26 | Run, published, studied |
| Shop | 63 | Run, staged to drafts, studied |
| University | 82 | Run, staged to drafts, studied |
| Human Past | 36 | Run 2026-12-26. **Not staged** |
| Health | 305 | Run 2026-12-26. **Not staged** |
| Museum | 480 | Run 2026-12-26. **Not staged** |

**The last three have scores and calibrations, but no drafts, no tags and no saved settings.** Work their tags out
from the stored scores, with the plugin's own selection code, and first prove that the same code gives travel,
shop and university their real tags.

## 1a. Notes from Andy, 2026-12-26

*Added after this kickoff was written.*

1. **Health's tree was "a tiny bit slow" at 316 concepts, not worryingly so.** That supports telling users that
   slowdowns may start to show past about 300 concepts. Larger taxonomies can still be made and still work, but it's
   near the point to consider a dedicated commercial taxonomy tool, or to split one large taxonomy into smaller
   vocabularies, for speed and to keep governance manageable. *One person's impression, not a measurement. The
   plan's stress test at 500 to 2,000 concepts hasn't been done.*
2. **The packages and the demo site will live together in a top-level `demo/` folder.** Decided. Moving them is the
   next session's work.
3. **The demo site starts with about an hour of defining "done" with Andy,** before any building. Better to
   define it clearly up front than to spend days in the weeds of screens and templates.

## 2. Read first, in this order

1. `studio/demo/README.md`, then [`plan.md`](plan.md): what the packages are and how they load.
2. `studio/demo/packages/{travel,shop,university}/results/README.md`: what each run showed.
3. [`query-text-experiment.md`](query-text-experiment.md) and
   [`document-side-experiment.md`](document-side-experiment.md).
4. [`taxonomy-guidance-notes.md`](taxonomy-guidance-notes.md): where your second deliverable goes.
5. In `../embeddings-tagging/`: `best-practices-notes.md`, and D41, D46, D62, D96, D103 in
   `session-1-decisions.md`. The code is in `src/core/autoTag/`: `selection`, `settings`, `shortlist`,
   `documentMatches`, `refine`, `review`.

## 3. What's known

*Precision: the share of tags given that were intended. Recall: the share of intended tags given.*

| | Precision, recall | Strong tags intended | Good tags intended |
|---|---|---|---|
| Travel | 48%, 66% | 80% (interests), 62% (practices) | 27% |
| Shop | 39%, 71% | 57% | 22% |
| University | 63%, 57% | 77%, or 97% without related fields | 48% |

**How it goes wrong:**

- **It ranks well, and then gives too many tags.** Taken one at a time, concepts put their own documents above
  the rest (separation mostly 0.9 or more, where 0.5 is chance). The errors come from the bar, and from
  filling a field that should be empty.
- **One bar for everything.** Concepts, document types and fields have different usual scores. Hiking scores high on
  every travel document. Researcher profiles score low on everything.
- **A few concepts attract everything:** about half of travel's unintended tags came from five.
- **Collections about one subject do worst,** and those with distinct subjects best.
- **Concepts defined by an absence** match the thing itself. Fragrance-Free went to products with fragrance.
- **Two fields on one taxonomy repeat each other:** 43 of 50 programs got their primary field again as a related
  one.
- **A topic with one section of a longer piece** gets lost in the whole. No document so far is long enough for
  Sanity to cut off (that's past about 50,000 characters).

**What's been tried,** worked out from stored scores or small probes. Precision, recall:

| Idea | Travel | Shop | University | Verdict so far |
|---|---|---|---|---|
| Default | 48, 66 | 39, 71 | 63, 57 | |
| Strong matches, min 1 ([#318](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/318)) | 66, 60 | 47, 61 | 72, 50 | Better precision everywhere, some recall lost |
| Each concept against its own usual score | 55, 72 | 41, 73 | 63, 57 | Helped both in two packages, not in the third |
| No definitions | 42, 58 | 37, 70 | 57, 52 | Worse. Keep them |
| No examples (travel only) | about the same | | | Strongest matches a little worse. Keep them |

**From the document's side:** Find matches ranks a concept by the mean of its best two chunks. The single best chunk
ranked four badly matched guides at 0.75 against 0.54 (1 is perfect), and made little difference on 22 others. What Find does
turn up mostly survives Rank matches, as Strong, Good or Needs review. Rank doesn't remove a run's wrong tags.

## 4. What to do

1. **Build `pnpm demo:compare <package>`,** in `studio/demo/tools`, with tests. It should read a run (drafts over
   published, records and scheme records), compare it with the intended tags by field and type, and write
   `results/first-run.json`. **Use the plugin's own selection code for any simulation,** not a copy of it. The
   Python in `_local/compare/` shows what it has to do; it's throwaway, ignored by git, and lost with the worktree.
2. **Compare Human Past, health and the museum,** each with a `results/README.md` like the others.
3. **Test the open ideas across all six:**
   - #318: strong matches with a minimum, and whether it should be the default
   - Each concept judged against its own usual score, alone and with #318
   - The single best chunk in Find matches, and whether a run's own shortlist should keep the mean of two
   - Needs review covering Find's best match even when it doesn't stand out, since that one can show and then vanish
   - One bar for each document type
   - Not repeating a concept across two fields of one document
4. **Recommend.** For each: what changes, what it gains and costs in each package, and what's still unsure.
5. **Complete the guidance notes,** organized around problems: what someone sees, how to tell which cause it is, and
   what to do. Then stop for Andy's review.

**Questions the last three can answer:** does a 316-concept, 5-level taxonomy spread tags across parents and
children, or slow the panel? Do very short museum texts score lower? Does ranking hold across six groups of
searches? Does Human Past, on today's rules, look like the rest?

## 5. How to test fairly

- **Reproduce the real run first.** The simulations here matched the real tags on every field before anything was
  compared. If yours doesn't, stop and find out why.
- **Settle an idea on some packages and check it on others.** Six sets are enough to hold two back.
- **Say how sure you are.** Resample the documents for a 95% range. Differences of 2 or 3 points were usually chance.
- **Use controls when you pick bad cases.** Documents chosen for scoring badly one way look better any other way.
- **Report by field and type.** University's overall numbers hid both its repeats and its thin profiles.
- **Intended tags are a plan, not the truth.** One model wrote the documents, the taxonomies and the intended tags,
  and blind-tagged them (`blind-tags.json` in travel, shop and university). Look at a sample of "wrong" tags
  before calling them wrong.

## 6. Traps

- **`demo:load <package> --run` deletes that package's scores, drafts and tags.** Don't, until a run is saved.
- **Editing a concept or document** makes its stored scores stale, and the run no longer a fair control.
- **Records keep only each document's best 12 concepts,** and its best 12 in a branch. A missing score means "below
  those," not zero. Measures of a concept's usual score are skewed in large taxonomies, university's included.
- **Each concept's own document is embedded with its label, definition and example,** and anchors its scores. Changing
  only the query moves the anchor too.
- **Changing `demo`'s projection can move every package's scores.** Leave it alone.
- **The museum has intended tags for 217 objects and 15 exhibitions only.** They're in `data/objects.jsonl`
  (`intent`) and the exhibitions' front matter. Compare on those.
- **Health has 59 concepts no article intends,** on purpose.
- **Every workspace lists all ten schemes.** Opened from the wrong one, a scheme says no field has AutoTag on.

## 7. Ground rules

- **Searches are billed.** Say how many, and get a go-ahead. Ordinary queries are free. December stands at about
  1,900 of the 1,000 included, so any more cost $1.50 a thousand, which Andy is fine with when it's worth it.
- **Commit only when Andy asks, and never push without being asked.** Work in reviewable pieces.
- **Check the plan limit for long work** (`get_usage`). Extra usage is turned on, so going past it spends money.
- **Don't polish the test sets.** Andy: users' definitions and examples will be "of a wide variety of quality," so
  guidance for troubleshooting matters more than perfect packages.
- **Write for people first.** Where that and AutoTag disagree, AutoTag should change (#315 came from this).
- **Don't push hiring a taxonomist.** Point to the real tasks (content discovery, interviews, tree testing,
  governance) and let readers decide.

## 8. What comes after, so you can plan for it

**Then: the guides, and the workflow for using the packages.** The user and agent documentation (#309, #310), from
your notes. `demo:capture`, which doesn't exist yet: each package should load `untagged`, `scored` or
`tagged`, for testing, rehearsing a review, and demos. Whether saved scores survive a reset is still untested
(risk 1 in the plan). And moving the packages, about 10 MB, from `studio/demo/` to **a top-level `demo/` folder,**
where the demo site will join them (decided, note 2 above). Check that npm still leaves them out.

**Then: a front end to demo them.** Andy's intent:

- Runs with something like `pnpm run demo`, with a way to choose which site, or to switch between sites in one
  codebase. Local only, never published. Works with Studio's Presentation tool.
- Shows what good tagging makes possible: related content, search and filtering, and context for an AI assistant.
- Modern, attractive, and a distinct look for each organization.
- **Andy wants to stay out of the build.** Agree on what done looks like in about an hour first, then build it
  with as little supervision as possible. That's partly an experiment in handing Claude a well-defined task.
- The plan recommends one Next.js app for all six. Images aren't in any package yet: the museum's addresses are
  in its data file.
