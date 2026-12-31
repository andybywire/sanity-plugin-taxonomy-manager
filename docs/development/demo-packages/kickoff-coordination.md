# Kickoff: coordinating the rest of the AutoTag accuracy and demo work

*Written 2026-12-26, at the end of the session that built the demo packages. Replaced on 2026-12-28 by
[`kickoff-coordination-2.md`](kickoff-coordination-2.md), and kept for its history.*

You're the coordinator. **Your job is to split what's left into pieces that each fit one session, start them, check
what comes back, and keep Andy's decisions moving.** Do as little of the work as you can yourself: the point is
that your context lasts to the end, so nobody has to hand this over again.

## 1. Where things stand

- **Six demo packages** of content and taxonomies are built, loaded in the `demo` dataset, and scored. The accuracy
  study is finished: [`recommendations.md`](recommendations.md), with evidence in
  [`logic-experiments.md`](logic-experiments.md).
- **Everything is on `chore/demo-packages`,** pushed, with no PR, in the worktree `.claude/worktrees/demo-packages`.
  On 2026-12-26 it merged cleanly into `feat/embeddings-tagging`, which had no newer commits.
- **A separate session is preparing the first beta,** on `claude/autotag-beta-setup-7502c0`. Its
  `docs/development/beta-releases.md` is on that branch only, for now.

**Read, in this order, and no more until you need it:** `recommendations.md`; section 8 of
[`kickoff-accuracy.md`](kickoff-accuracy.md); the status and risks in [`plan.md`](plan.md).

## 2. What Andy has decided

- **Tool changes come before the guides:** [#318](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/318), [#319](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/319) and [#320](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/320). [#321](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/321) waits until after the beta.
- **The default stays All matches with a minimum of 1,** and the three matches options stay. Andy tried "Strong matches,
  at least one" in the panel on 2026-12-26 and set it aside until others have used the beta: it hid too much from a
  casual user (D110, #318). Precision still comes before recall where they conflict. Keep the panel simple, and don't
  propose #318 or #320 again before beta feedback.
- **The packages and the demo site live together in a top-level `demo/` folder.**
- **The demo site starts with about an hour defining what "done" looks like,** with Andy. Then Claude builds it, mostly
  unassisted.

**From the beta session, and binding on every piece:**

- **Commit types matter more than folders.** A `feat:` or `fix:` commit publishes a version even if it only touches
  `demo/`. Demo work is `chore:`.
- **Two commits on this branch are plugin work:** `fc8ab91` (the configuration prompt) and `d9c06ab` (docs pages). They
  have to be on the feature branch before the first beta. Merge the whole branch to get them there. Don't
  cherry-pick: the changelog is built from commits, so copies would be listed twice.
- **Moving the packages out of `studio/` puts them under lint,** so `demo/` goes in eslint's ignore list.
- **The demo site gets its own lockfile, outside the plugin's workspace.** Otherwise its dependencies end up in the
  plugin's lockfile, CI and security alerts.

## 3. The pieces

| | Piece | Needs first | Andy's part |
|---|---|---|---|
| **A** | **Land this branch:** a PR from `chore/demo-packages` into `feat/embeddings-tagging` | | Merges, or says to |
| **B** | **Tool changes:** #318 with the new default, #319, #320, one branch and one PR | A | Reviews each in Studio |
| **C** | **Move and save:** the packages to `demo/`, then `demo:capture` and the three load states | A. The states need B | Approves searches |
| **D** | **Guides:** user docs and agent prompts (#309, #310), from `taxonomy-guidance-notes.md` | B | Edits the words closely |
| **E** | **Define the demo site** | | About an hour, together |
| **F** | **Build the demo site,** in one or more sessions | C, E | Stays out |
| | **The beta,** in its own session | A, B, and a review of the whole branch | |

**What can overlap:** B and the move in C touch different files, so they can run side by side. E needs nothing, so it
can happen whenever Andy has an hour. D waits for B, because the default, Precision's behavior and the
screenshots all change.

### Notes for each

**B, tool changes**
- Work out the acceptance test before the code: `pnpm demo:compare` reads the stored scores of all six packages, so it
  can show each change's effect without a search. Compare with the table under Issue 1 in `recommendations.md`.
- Settings already saved on a scheme stay as they are. Only new ones get the new default.
- The panel's words come from Andy's Figma, except notices, which live in `notices-and-alerts.md`. Each change
  needs a decision entry in `session-1-decisions.md`. Tests first.
- Ask the beta session, or Andy, whether it's changing any of the same files.

**C, move and save**
- What the move touches: `studio/sanity.config.ts` imports `./demo/workspaces`; five `demo:` scripts in
  `package.json`; `sanity exec`, which runs from `studio/`; the tools' `../../../src` imports; the Studio's
  `tsconfig.json`; and eslint. Then check that all six still build, and that `demo:compare` gives the same
  results.
- `demo:capture` saves a package's scores and tags, so it can load `scored` or `tagged` as well as `untagged`. Save
  the states under the default as it was.
- **Risk 1 is still untested:** whether saved scores survive a reset. Test it on Human Past, up to about 110 searches.
  **Never run `demo:load … --run` on a package until its scores are saved.**

**D, guides**
- The notes are organized by problem. Andy wants advice for concepts "of a wide variety of quality," and no pushing
  readers to hire a taxonomist.
- Include the advice on taxonomies past about 300 concepts, marked as an impression, not a measurement.

**E and F, the demo site**
- Andy's intent is in section 8 of `kickoff-accuracy.md`. E ends with a short spec: each site's pages, what each has to
  show off, the look of each, how Presentation fits, and **how the builder checks its own work,** since Andy won't
  be watching.
- Build one site all the way through before the other five. No package has images yet.

## 4. How to run it

- **One session a piece, each in its own worktree and branch,** cut from `feat/embeddings-tagging` once A is merged. Give
  each a brief that stands alone: the goal, what to read, what's decided, what done looks like, when to stop for
  Andy. A separate kickoff file is only worth it for F.
- **Size a piece to finish at about 60% of a session's context.** If one looks bigger, split it before it starts.
- **`_local/` isn't copied to a new worktree.** Nothing should need it now that `demo:compare` exists. Keep this
  worktree until C is done, all the same.
- **Check results before you report them:** run the gate or the command yourself. A session's report isn't proof.
- **Keep a status table in this file,** and update it as pieces land. It's your memory, and the next coordinator's if it
  comes to that.
- **Bring Andy one decision at a time,** with a recommendation.

**Standing rules:** commit only when Andy asks, and push only when asked. Merge commits, never squash. Searches are
billed, and need a count and a go-ahead. Check `get_usage` before long unattended work: extra usage is turned on, so
passing the plan limit spends money. American spelling and idiom.

## 5. Left for later, so it isn't lost

- [#321](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/321), after the beta.
- The stress test at 500, 1,000 and 2,000 concepts, to put a measurement behind "about 300" (`plan.md`).
- Images for the museum, shop and travel packages.
- **Threads of their own, outside the demo site** (Andy, 2026-12-27). Sanity is developing its own tools in the first two:
  - How a maintained vocabulary improves a Sanity Knowledge Base, which builds its own tree of topics. No chat assistant.
  - Creating content from the vocabulary: finding a gap, drafting to fill it, and where Canvas fits.
  - A coverage map: topics against content types and audiences, as part of a wider content operations system.
- **`closeMatch` and `broadMatch`,** which Andy plans for a later STM release. Until then the health vocabulary records exact
  MeSH matches only, and the `health-vocabulary` session keeps a list of the near misses.
- A scheme opened from the wrong workspace says no field has AutoTag on. It could say to try another workspace.
- The Definition and Examples help text in Studio doesn't say what each does for matching.
- The backlog's note that Stats fails at 323 concepts is out of date: #176 fixed it.

## 6. First steps

1. Check this against the branches as they are now: other sessions may have moved things.
2. Propose the plan to Andy in a few lines, with anything you'd change.
3. On a yes, open the PR for piece A, and record on #318 that the default is decided.

## Status

*Updated 2026-12-26. Andy approved this order the same day. Where it differs from section 3, follow this.*

| Piece | State |
|---|---|
| A | **Done.** Merged 2026-12-26 in [#322](https://github.com/andybywire/sanity-plugin-taxonomy-manager/pull/322), as `02a7748` |
| B | **Done.** #319 merged 2026-12-26 in [#325](https://github.com/andybywire/sanity-plugin-taxonomy-manager/pull/325). #318 is set aside until after the beta, with its code on the local branch `claude/318-minimum-under-strong`. #320 is closed as not planned |
| C | **The move is done,** in [#323](https://github.com/andybywire/sanity-plugin-taxonomy-manager/pull/323). `demo:capture` and the load states are next: the beta session's fixes have merged ([#328](https://github.com/andybywire/sanity-plugin-taxonomy-manager/pull/328)). They need a search count. `demo` now holds reviewed tags in health, and tags on 20 museum objects from testing |
| D | Ready to start. `recommendations.md` still recommends #318 and #320, which were set aside |
| E | Defined with Andy 2026-12-27. **Done:** [`demo-site-spec.md`](demo-site-spec.md) |
| F | **Patient education is done,** merged in [#329](https://github.com/andybywire/sanity-plugin-taxonomy-manager/pull/329). **The university is built,** on `chore/demo-follow-ups`, and not in a PR yet. What all the sites share, and their colors, are in [`demo-sites.md`](demo-sites.md) |

**Two other sessions overlapped with B:**

- **Narrow panes** is done. Merged 2026-12-26 in
  [#324](https://github.com/andybywire/sanity-plugin-taxonomy-manager/pull/324).
- **The beta session** reviews the whole branch in four passes, on `claude/autotag-beta-setup-7502c0`. Pass 1, saved
  data and staging, found five bugs, now fixed there. Pass 2, matching, found six, also fixed there. Passes 3 and 4,
  the field inputs and the panel, are to come. Until it merges, stay out of `src/`.
  - **What that means for C:** `demo:capture` can be built now. Test whether scores survive a reset, and save the
    `tagged` states, after it merges. `demo:compare`
    gives the same results for all six with the fixes. It starts from empty fields, so a package that already holds
    tags could still come out differently (D119).

**Decision numbers:** D103 was the last one used. Narrow panes takes D104 to D109, and B used D110 to D112. The beta session
has used D113 to D122.
