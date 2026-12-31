# AutoTag kickoff, session 10

*Written 2026-12-22, at the end of session 9.*

You're continuing **AutoTag**: tagging with Sanity's dataset embeddings, built into this plugin.
Session 9 reviewed C3 with Andy: D91 to D93 in `session-1-decisions.md`, all under #299. Session 9's
kickoff still holds for the ground rules, the code map, Andy's preferences and the later items; this
one says what changed.

## 1. First: a critical bug. Editing tagged drafts forces a refresh

**Andy, 2026-12-22, on `autotag`:** staged 10 drafts and edited some; reverted a couple of edits,
published one edited draft by hand, published 4 with Publish, and cleared the rest. 3. Tag then
said "Refresh matches before staging" and showed "All 0 documents" and "Create 0 draft documents".

**Andy's requirement:** edits made from this pane can't force a refresh of matches. It would waste
searches, and could make tagging never end.

**Measured (reads only, no searches):**

- **AutoTag's own tags aren't the cause.** `pass.ts --check` reads 73 articles and finds exactly 2
  edited: Jōmon (a draft) and Kinship terms (published), the two articles whose titles Andy changed
  after the last run (15:43 UTC). The 4 articles published with only AutoTag's tags don't read as
  changed.
  It covers articles only: the Wedding and Charcoal posts, edited after the run too, weren't checked.
- **The cause is by design:** a title is embedded content, so changing it changes the document's
  fingerprint; and D85 item 4 holds all staging back while any document waits for a refresh.
- **The cost is out of proportion:** for those 2 articles the plan is a full pass, 36 searches.
  `planRun` takes one when updating the changed documents would cost as much (`estimate >= fullCost`).

**Not explained: the 0.** Only 12 of 81 documents have tags, and stored scores should leave out only
the changed ones, so about 65 should be eligible. The batch before had 76. Reproduce it before
fixing anything: it may be a second bug. Check whether the type rows were still chosen, and what
`storedOutcome` and `planStaging` give with these records (settings: Strict, re-evaluate, every
field, 1 to 4).

**Recommended, for Andy to decide (it reverses D85 item 4):** let staging go on while a refresh
waits. Documents changed since the last run are left out of the batch, with a quiet note saying how
many, and a refresh becomes the user's choice. The other way: keep a changed document's last scores
and go on tagging it from those until a refresh. Don't tell apart edits made from this pane and
elsewhere: nothing in a document says where it was edited.

## 2. State

- **The branch:** `feat/295-tag-rows`, nothing pushed. Run `git log origin/feat/embeddings-tagging..`
  for the batch. Andy's uncommitted edit to `studio/schemaTypes.tsx` stays out of every commit.
- **The gate:** 107 files, 1,621 tests. Run its parts at the same time, in one command.
- **`autotag`:** no batch is recorded. Five drafts were left as they are: Jōmon, Khmer statues, and
  the Wedding, Charcoal and Teeth posts.
- **Andy's weekly usage** was at 93%, resetting 2026-12-23 04:00 UTC. Andy wants no paid usage: check
  `get_usage` before each piece.

## 3. Changed in session 9

- **A draft with unpublished edits** stays in Tagged drafts with a pill. Discard takes only
  AutoTag's tags out of it; "Clear draft documents" ends a batch with only those left (D91, D92).
- **A draft discarded in Studio** is written again with AutoTag's tags (`restoreDrafts`, D92).
- **Thresholds always follow the matches,** reversing D51 (D92).
- **Edited drafts keep their titles** when the panel opens again (D93). Andy's check in Studio is
  still to come.

## 4. Then

1. **The remaining `uri` calls to `url`,** as session 9's kickoff lists them. The one in
   `useApplyConceptPlan` is already fixed on `main`, so leave it to the merge.
2. **The batch PR** into `feat/embeddings-tagging`. Ask Andy about merging `main` first: a trial
   merge conflicted only in `StudioDataAdapter.test.tsx`.
3. **C3c's leftovers:** the Clear staged release dialog's wording is a draft, and "Open release" has
   never been followed in a real Studio.

## Start by

Check `get_usage`, the branch and the gate. Read D85 and D91 to D93. Reproduce the 0 in a test, put
the choice in section 1 to Andy, then fix both before anything else.
