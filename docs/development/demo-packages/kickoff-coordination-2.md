# Kickoff: coordinating what's left of the demo sites and guides

*Written 2026-12-28, at the end of the session that coordinated the first two sites and the results guide. It replaces
[`kickoff-coordination.md`](kickoff-coordination.md), which is kept for its history.*

You're the coordinator. **Get Andy's decisions early and in one go, then have the work done without them,** and bring back
something finished. Hand the building to other sessions, check what comes back yourself, and keep this file current.

## 1. Where things stand

| Piece | State |
|---|---|
| Demo packages, accuracy study, tool changes | Done. #318 is set aside until others have used the beta: don't raise it, or #320, again before then |
| Patient education site | Done, merged in [#329](https://github.com/andybywire/sanity-plugin-taxonomy-manager/pull/329). Blue. Presentation works |
| University site | Done, merged in [#330](https://github.com/andybywire/sanity-plugin-taxonomy-manager/pull/330). Green. Presentation shows drafts (Andy, 2026-12-28) |
| Guide: Improving AutoTag's Results | Drafted, edited by Andy, tested, and revised. **Waiting for Andy's last read** |
| Prompts (#310) | All four tried and revised: see "Trying a prompt" in [`guide-tests.md`](guide-tests.md). One line of tested advice in the panel's prompt. **Waiting for Andy's review** |
| Guide: Creating Taxonomies | Written: Andy's section on form as they edited it, then planning fields, writing concepts and checking a taxonomy. **Waiting for Andy's review** |
| Menu, `llms.txt` and links | Done, with the menu in the order Andy set in the main checkout. That checkout still has its own uncommitted copy of the change, and one to `studio/schemaTypes.tsx`: both are Andy's to keep |
| The beta session's last three commits | Done, merged in [#331](https://github.com/andybywire/sanity-plugin-taxonomy-manager/pull/331) and brought into this branch |
| Shop site | Done, as The Sentence, with Andy's review in it: [spec](demo-site-shop-spec.md). Merged into this branch, not pushed. Its reviewed tags are published in `demo`, with a backup and an undo in `_local/backups/demo-shop-before-update-2026-12-28/`. Presentation shows drafts (Andy, 2026-12-28) |
| Travel site | Done, as The Year: [spec](demo-site-travel-spec.md). Merged into this branch, not pushed. Its reviewed tags and 44 of its 45 photographs are published in `demo`, with backups and undos in `_local/backups/demo-travel-before-update-2026-12-28/` and `demo-travel-photos-2026-12-28/`. Uluru's guide has no photograph, since the park asks for a permit for public display. Presentation shows drafts (Andy, 2026-12-29) |
| Museum site | Being built, as the Floor Plan and True Size together (Andy, 2026-12-29): [spec](demo-site-museum-spec.md). One session has the data, and another the site. **Andy said yes (2026-12-29) to tagging the other 868 works, and to publishing the museum's themes, labels, related terms, picture addresses and sizes to `demo`,** once the dry run is checked, with a backup and an undo, **and to replacing AutoTag's own themes on the 20 works that have them published** (where they're exactly what it gave). All 868 are tagged on `claude/museum-demo-data-5ce3a3`; a blind check of 80 comes before publishing. The home page is chosen: `museum-site/home.html`. They also want the home page to lead with pictures, and the floor plan kept as another way to explore: sketches are in the shared notes, `museum-site/door-*.html`. **Never pass the five-hour limit:** pause, and carry on after it resets without asking |
| The Human Past site, load states | Not started |

**You're in** the worktree `.claude/worktrees/demo-packages`, on `chore/demo-next`. Nothing on it is pushed.

**Read, in this order, and no more until you need it:** [`demo-sites.md`](demo-sites.md), then
[`demo-site-university-spec.md`](demo-site-university-spec.md) as the model for a site's spec, then the guide under test in
`docs/improving-autotag-results.md`.

## 2. What's left, in the order I'd do it

1. **Finish the guides.**
   - Andy reads `docs/creating-taxonomies.md`, `docs/autotag-prompts.md` and `docs/improving-autotag-results.md` in one
     round. In the results page, the changes since their edit are listed in [`guide-tests.md`](guide-tests.md).
   - **The pages aren't public until they're on `main`,** which the docs site publishes from. The "Improve Your Results"
     prompt sends an agent to one of them, so they have to be there before anyone but Andy is invited to the beta.
   - Then a pull request. The commit types matter: the panel's prompt is `feat:` or `fix:`, and the pages are `docs:`.
   - Still open in #310: "Copy as prompt" on the panel's messages. It needs a design from Andy.
2. **The shop and travel sites are done.**
3. **The museum site,** burgundy, then **Human Past,** deep violet, last if at all. The museum has 1,085 objects and
   reviewed tags for only about 150, plus its exhibitions. Its images are addresses in the package's data file.
4. **Load states (C).** `demo:capture` saves a package's scores and tags, so it can be reset for a live demo. Whether
   saved scores survive a reset is untested, and testing it on Human Past takes up to about 110 searches. Ask first.
5. **The rest of the test plan** in [`taxonomy-forms.md`](taxonomy-forms.md): tests 4 to 6 are free.
6. **The beta** is another session's. Its docs need step 1 before anyone but Andy is invited.

## 3. How to run a site

What worked for the second one, start to finish in an afternoon:

1. **Check the data before proposing anything:** what the tags can really support, on AutoTag's tags and on reviewed ones.
   I told Andy related content was ready for patient education before looking, and it wasn't.
2. **One message to Andy:** what the site would show, two sketched looks with real content, the calls you'd make yourself,
   and anything that needs a yes. They choose, and it's settled.
3. **Two sessions at once.** One prepares the data: related concepts, hidden labels, outside links and reviewed tags, by
   [`health-vocabulary-rules.md`](health-vocabulary-rules.md), with `demo:update`. The other builds the site from fixtures
   until the data lands. Both commit locally, and neither pushes.
4. **The builder checks itself:** queries written before search is built, every page opened, accessibility, screenshots, a
   fresh start, and a second reader. Failures are reported, not tuned away.
5. **Look through it yourself before Andy does,** and try things the builder didn't list.
6. **Bring the branches here** so Presentation can use the token, then one pull request.

**Each site should be different in structure,** not only in color. `demo-sites.md` says what's shared. Give the builder that
file, and say plainly not to copy the last site.

## 4. How Andy works

- They set goals and outcomes, and want the work done without them. **Don't build review stops into a plan.** I did, for
  the health vocabulary, and it cost them the time the plan was meant to save.
- They edit words closely, and want one round of it, on something complete.
- One decision at a time, with a recommendation. Precision over recall. Simple over clever.
- Say what went wrong, plainly. American spelling and idiom.
- **Commit, push and merge only when they say so.** Sessions they've agreed can run unattended may commit locally.
- **Never pass the five-hour usage limit.** Check `get_usage`, pause sessions at 85%, and resume after the reset. Extra
  usage is on, so going over spends money.
- Semantic searches are billed. Give a count, and get a yes.
- After a merge, offer to archive the finished sessions, then clear their worktrees and branches.

## 5. Traps

- **Never `demo:load … --run`.** It destroys stored scores. Backups are in `_local/backups/` in the main checkout: every
  package's scores, the undo files for health and the university, and the session notes, which include the lists of near
  misses for MeSH and Library of Congress terms.
- **AutoTag brings back drafts deleted outside its panel.** Use Discard in the panel. The beta session hasn't been told.
- **`demo:update travel` stops now,** since its guides have photographs that the import doesn't. To change its tags again, take
  the photographs off first with their undo, and put them back after.
- **`demo:compare` stops for health, the university, the shop, travel and the museum,** since their documents hold other tags than their
  scores give. That's expected.
- **`demo/site/.env.local` holds Andy's token.** It's ignored by git and only in this worktree. Never print or copy it.
- **The sites' servers** (3040 to 3043) belong to the session that started them, and stop when it's archived. Start them
  with `pnpm demo:site`, `pnpm demo:site university`, `pnpm demo:site shop` and `pnpm demo:site travel`. Tell a session before you take over its port.
- **A new worktree needs `pnpm build`** before the demo tools work. `_local/` isn't copied to one.
- **Studio only shows this worktree's code** when `pnpm dev` runs from here. After a restart, a new workspace tool needs a
  reload.
- **The beta session changes `src/`** and `session-1-decisions.md`, and has used numbers up to D134.

## 6. Left for later

- Alternate labels suggested for the shop and travel are in the two data sessions' reports, for Andy to choose from.
- [#321](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/321) and #318, after the beta.
- `closeMatch` and `broadMatch`, planned by Andy for a later release.
- The stress test at 500 to 2,000 concepts.
- Threads of their own: vocabularies and Sanity's Knowledge Bases, creating content from the vocabulary and Canvas, and a
  coverage map. Not part of the demo sites. No chat assistant.
- A scheme opened from the wrong workspace says no field has AutoTag on. It could say to try another workspace.
- Studio's help text for Definition and Example doesn't say what each does for matching.
- `recommendations.md` still recommends #318 and #320, and needs a note at the top.
- The article "How We Write and Review These Articles" in patient education says real people check everything. Reword it
  before filming.

## 7. First steps

1. Check this against the branches, pull requests and other sessions as they are now.
2. Tell Andy in a few lines what you'd do first, and anything you'd change.
3. On a yes, carry on from step 1 of section 2.
