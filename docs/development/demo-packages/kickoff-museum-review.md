# Kickoff: Harbor Museum, Andy's review

*Written 2026-12-30, by the session that coordinated the guides, the shop, travel and the museum. That session is full.*

You're taking the museum site from its first review to finished, and you coordinate the sessions that built it, the shop and
travel. **Make the changes in section 2, look at them yourself, and bring Andy one message:** what changed, links to try, and the
yeses you need. The site is good. This is refinement, not redesign.

## 1. Where things stand

- **You work in** `.claude/worktrees/museum-demo-site-546a6e`, on `claude/museum-demo-site-546a6e`. Its builder has stopped, so it's
  yours. The site is on port 3044, and runs on live data from the public `demo` dataset.
- **The data is on another branch,** `claude/museum-demo-data-5ce3a3`, in the worktree `.claude/worktrees/nervous-ritchie-ec1d5e`: the
  package, the themes, the sizes and the update tool. Everything on it is published in `demo`.
- **Neither branch is merged or pushed.** They merge cleanly with each other and with `chore/demo-next`. Both need Andy's yes.
- **Another session has Human Past,** the sixth site: `local_fd649e47-4060-4884-9ae4-8e9f86bea442`. It works in
  `.claude/worktrees/demo-packages`, on `chore/demo-next`, and owns that folder and the handover in it. **Don't edit there.** When
  Andy says to merge the museum into `chore/demo-next`, ask that session to do it, or agree when you can.
- **Read:** [`demo-site-museum-spec.md`](demo-site-museum-spec.md), [`demo-sites.md`](demo-sites.md), and `demo/site/README.md`. The
  spec on `chore/demo-next` is newer than this branch's: `git show chore/demo-next:docs/development/demo-packages/demo-site-museum-spec.md`.
  So is `kickoff-human-past.md` there, whose section 5 says what Andy has taught us. Read that too.

## 2. Andy's feedback, 2026-12-30

Their words, then what I found and would do.

### Sizes

> I like the overall structure, but the "relative to human size" pattern doesn't really fit for me. I like that images can be shown
> all one size or relative to each other, but let's drop the "here's a person" or "here's a hand" comparison. For the two size
> options, let's use "relative size" (today's "up close," including the scale) or "all one size" (+ "not to scale"). We'll drop
> "Across the room": it leaves too many images way too small to be useful.

- Two choices: **Relative size,** the default, with its scale bar, and **All one size,** with "Not to scale" where the bar was.
- The person, the hand and the coin all go, **on a work's own page too,** which has a hand beside "Real size." Its height in
  words is enough there: "About 3 cm high."
- `components/museum/Wall.tsx` and `lib/meter.ts` hold most of it. An old address with the "far" setting should still open.

### Artists' names

> Where the artist's name is available, we should include it with the titles of listings. It's weird to see a Renoir painting without
> Renoir's name next to the title.

- **The names aren't in our data yet.** The museum's API has them for **528 of the 1,085 works,** and today's site shows none. The
  answers are saved in `museum-site/api-records.json`, in the first notes folder listed in section 5, so there's no need to ask again.
- Each has a `description`, "Pierre-Auguste Renoir (French, 1841–1919)," with a name, a role and a qualifier. **Keep the
  qualifier:** 31 are "attributed to," and others "after," "circle of" or "style of." Dropping it would claim something untrue. Roles
  matter too: a manufacturer or a publisher isn't an artist. 62 works have more than one maker. `use_in_caption` looks like the
  museum's own answer to which to show. Check that.
- Where there's no name, show the culture and date, as now. Don't write "Unknown."
- Show it wherever a title is listed: the cover's card, walls, the collection, exhibitions, related works, search, and a work's own
  page. The word box should find artists, so "Renoir" works, and JSON-LD should have `creator`.
- **This adds a fact to 528 published records,** so it needs a yes: see section 3. `demo:update museum --add-facts` does it.

### Loading pictures from Cleveland

> Are we hot-linking from Cleveland museum images? This is only a demo and will never be published, so that may be okay ... but it may
> also be rude.

- **Yes, though not from a visitor's browser.** The site's own server fetches each picture from the museum, resizes it and keeps it
  for 30 days. But it fetches the original again for every size it makes, and our checks open thousands of pages.
- **The museum doesn't mention hot-linking or rate limits.** Its open access page says its CC0 pictures can be downloaded and
  shared without asking. It would appreciate a citation, and every work has one.
- **I'd keep our own copy on this computer:** all 1,083 pictures at web size are **324 MB,** and the 15 or so covers need the large
  version. Fetch each once, slowly, into a folder Git ignores, and serve from there. It's politer and faster, and the site would work
  offline when Andy records video. If a copy is missing, fall back to the museum's address. **Downloading needs a yes.**

### The cover

> What determines the "Cover" image on the home page? Is this randomly selected, or is there a set of criteria?

- **Both.** One of 15 works, at random, on each visit. I picked them by eye from contact sheets, for color and for filling a wide
  screen. The builder dropped a sixteenth, which couldn't fit without being cut, and checks each at nine shapes of window.
- **The criteria were never written down, and the list is out of date.** I chose when only 217 works had themes, so 868 were never
  considered. The wings already have better, such as Rousseau's tiger. I'd propose these: striking at full width, nothing important
  cut off or covered, at least one theme, a spread of wings, cultures and centuries, and nothing sacred to a living Indigenous people,
  or showing human remains. Then choose about 24 from the whole collection, and show Andy a contact sheet.

### Home page

> Let's drop the "What do you want to see?" question on the home page. The "Find a theme, place, or work" question by the search box
> does that work.

- Something still has to show at the bottom edge of the first screen, so that it's plain the page goes on. Andy once asked whether it
  scrolls. The word box's own line and the tops of the wings can do that. With artists added, its label could be "Find a theme, a
  place, an artist or a work," if that isn't too long.

### Rooms

> I like the way the structure is shown on category pages. Instead of "Inside it", though, let's use "Contains" as a label.

- In `app/rooms/[slug]/page.museum.tsx`, and `checks/museum/keyboard.ts` looks for the old name. Keep "Part of" and "Related."

### Who chose the themes

> For "themes chosen by AI," I want to be honest about there being no curator assembling these collections, but also want to draw
> attention to the fact that they are taxonomy driven (that's the point of these demos). The framing of the "Exhibits" as created by
> AI looks right: these are wholly AI driven and we should make that clear.

- Now: "Themes chosen by an AI. No curator has checked them." It leaves out the taxonomy, which is the point.
- **Bring Andy two or three wordings to choose from,** since they edit words closely. To start from:
  - "This room comes from a taxonomy of 88 themes. An AI matched the works to it, and no curator has checked them."
  - "Gathered by theme, from the museum's taxonomy. The themes were applied by an AI, not a curator."
  - "Taxonomy: Natural World → Animals. Applied by an AI, and not checked by a curator."
- It has to stay true: Andy edited and approved some vocabularies, but **don't say that a person reviewed this one unless they
  confirm it.** The line's in `components/museum/Page.tsx` (`ChosenBy`), and longer ones are in `settings.ts` (`aboutTags`), `Great.tsx`
  and `Themes.tsx`. **Leave the exhibitions' wording as it is.**

## 3. The yeses to ask for, each on its own

1. **Add artists' names** to 528 museum records in the public `demo` dataset, with a backup and an undo.
2. **Download the museum's pictures,** 324 MB and the covers' large versions, from `openaccess-cdn.clevelandart.org`, to a folder on
   this computer that Git ignores. Nothing uploaded.
3. **The wording** for who chose the themes.
4. After they've looked: **merge** the two museum branches into `chore/demo-next`, and check Presentation there, where the token is.

Everything else in section 2 is settled, so do it without asking. Ask for 1 and 2 in your first message, so that they don't hold you
up, and get on with the rest.

## 4. How to work

- **Do it yourself, here.** It's a day of small changes in one place, and doesn't need new sessions. The artists' names are data, so
  they go on the data branch, in its worktree: the package, its schema, its README and the import. With Andy's yes to the merge, the
  two can become one.
- Tests first for the logic, then `pnpm test` and `pnpm check:museum` in `demo/site/`, and the other four sites' tests. Look at every
  kind of page at a wide and a phone size.
- Commit locally, type `chore:`, with `git commit -F <file>`, body lines of 100 characters at most. **Don't push or merge without a yes.**
- **Never pass the five-hour limit.** Check `get_usage`, pause at 80%, set a wake-up for just after the reset, and carry on.
- No semantic searches: they're billed. Never run `demo:load`. Never read, print or copy a token.
- Before publishing: a dry run you've read, a backup and an undo in `_local/backups/` in the main checkout, then read it back. The
  steps used last time are in `_local/backups/demo-museum-before-update-2026-12-29/README.md`.

## 5. The sessions and notes

| Session | Id | What it knows |
|---|---|---|
| Museum site | `local_57b9d0bd-8050-47a4-9f00-93d3620704ca` | How the site is built, and its checks |
| Museum data | `local_5e453457-54e9-4ee6-8473-145d62e070f4` | Themes, sizes, the update tool, alternate labels it suggested |
| Travel site, travel data | `local_6cab95c5-c9d7-4f64-b997-25ab526c7ac2`, `local_4458f1cf-1e41-49ce-aa85-b0e5082f635c` | Merged into `chore/demo-next` |
| Shop site, shop data | `local_d79f8af5-9eca-40a0-8eea-3db37b51c256`, `local_50102a82-fafe-4e6f-9053-311c667df421` | Merged into `chore/demo-next` |

- **All six are finished and idle.** Message one by its id only when you need what it knows. They were started by the last session, so
  their reports go there and not to you: read a reply with `list_events`.
- **Don't archive any yet.** Some run the sites' servers. Once everything is pushed and merged, ask Andy about archiving them and
  removing their worktrees and branches.
- **Notes** are in `/Users/andyfitzgerald/Library/Application Support/Claude/side-session-notes/`: sketches and `api-records.json` in
  `local_daad561b-a7a7-4005-8188-3d54ecd9b7af/museum-site/`, and the data session's reports in
  `local_69cab209-4216-4498-a5d3-b7133601f182/museum-site/`.

## 6. Also open, and not yours unless Andy says so

- The guides wait for Andy's edits, on `chore/demo-next`. One pull request then covers the guides and the sites.
- "Jewlery" finds nothing in the museum's word box. It's a hidden label to add with the next change to the dataset, if Andy agrees.
