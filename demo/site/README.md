# The demo sites

Five sites for readers, each built from one demo package: its content, its vocabulary and its reviewed tags. They show
what well-applied tags make possible. They run locally and are never published. What they're for, and what was agreed, is
in [the first site's spec](../../docs/development/demo-packages/demo-site-spec.md),
[the university's](../../docs/development/demo-packages/demo-site-university-spec.md),
[the shop's](../../docs/development/demo-packages/demo-site-shop-spec.md),
[the travel site's](../../docs/development/demo-packages/demo-site-travel-spec.md) and
[the museum's](../../docs/development/demo-packages/demo-site-museum-spec.md).

From the repository's root, after `pnpm install`, start all five:

```bash
pnpm demo:sites
```

Control-C stops them. Or start one at a time:

```bash
pnpm demo:site
```

```bash
pnpm demo:site university
```

```bash
pnpm demo:site shop
```

```bash
pnpm demo:site travel
```

```bash
pnpm demo:site museum
```

The first is the patient library, at http://localhost:3040. The second is Harrow Lake University, at
http://localhost:3041. The third is the shop, Rill & Thistle, at http://localhost:3042, and the fourth is the travel
guides, The Long Way, at http://localhost:3043. The fifth is Harbor Museum, at http://localhost:3044. Each command
installs what all five need, builds the one, and starts it. All can run at once. While changing one, use `pnpm dev`,
`pnpm dev university`, `pnpm dev shop`, `pnpm dev travel` or `pnpm dev museum` in this folder instead.

**They read the public `demo` dataset and need no token.** A change to published content shows within about five seconds,
on the next page load. They write nothing, spend no searches, and call no AI model.

## What to look at: Harbor Museum

**One great work, whose themes are the way in. Then the vocabulary in pictures, and each theme's works on a wall.**
The works are real, and belong to the Cleveland Museum of Art.

| Page | Shows |
|---|---|
| [The front door](http://localhost:3044) | A different work each visit, from 24. Its themes are the doors, and "Another work" brings the next. [This one](http://localhost:3044/?work=coronation-of-the-virgin-1944-79) has an address of its own, as each does |
| [A wing, opened](http://localhost:3044/?wing=natural-world) | The eight top themes, in pictures. Choosing one opens it in place, with a picture for each room |
| [The whole collection](http://localhost:3044/collection) | Every picture, edge to edge, or one wing's |
| [The floor plan](http://localhost:3044/plan) | All 88 themes as rooms, with doors between them. A larger room has more works. Go in by any name: the room grows into its page |
| [The plan with AutoTag's themes](http://localhost:3044/plan?why=on&judge=on&tags=autotag) | **The best case for reviewing tags:** the same building, drawn again. Portraits and Nudes swell, and a table says what grew and what shrank |
| [Animals](http://localhost:3044/rooms/animals) | A room opens on one of its works, large. Its doors lead to the themes it's part of, those it contains, and those related. Then its wall, all one size, or at [relative size](http://localhost:3044/rooms/animals?wall=relative) |
| [Portraits, by AutoTag](http://localhost:3044/rooms/portraits?why=on&judge=on&tags=autotag) | Hundreds of works, hung as you scroll. Many aren't portraits |
| [Type "renoir"](http://localhost:3044/plan?find=renoir) | Artists can be typed too. A maker's name is with the title wherever a work is listed, if its record has one |
| [Type "mermaid"](http://localhost:3044/plan?find=mermaid) | A word lights up the room it finds, and says why. Places and titles can be typed too, and Enter opens the one match |
| [Bowl with Flying Birds, with "why" on](http://localhost:3044/works/bowl-with-flying-birds-1915-589?why=on) | Its real size, its record, and works that share its themes from another department and another place |
| [Here Be Dragons](http://localhost:3044/exhibitions/here-be-dragons) | Works from a list that an LLM generated, as the page says, and then the ones on its themes that were left out |

**The front door's works and pictures were picked by eye,** in [`lib/front.ts`](lib/front.ts), which says what makes a work
one of them. Each great work says what in it can never be cut off or covered, such as a face, and `pnpm check:museum front` holds it to that at nine shapes of window. To
add one, give it a theme, a `keep` and a corner for its doors, then run that. A rule chooses the picture for any room that
isn't in the list, and no picture is on the page twice.

**The plan is worked out on the server,** by [`lib/plan.ts`](lib/plan.ts), for four widths of screen. A room's floor is as
large as the works in it, unless its name needs more, and the page says below how many works a room can be larger than it
should. It knows how wide each letter of Young Serif is, from [`lib/serif.ts`](lib/serif.ts). **With another typeface, measure
that again,** or names will run out of their rooms.

**Real sizes** come from each work's `catalog`: how tall it is as its picture shows it, and where it is in a picture with a
backdrop. A wall opens with its works all one size. At relative size everything on it is to one scale, which [`lib/meter.ts`](lib/meter.ts) chooses to suit the room: a typical work is about 230
pixels high, and the rule on the bar says what the scale is. A work that a wall has no room for is drawn smaller, and says so.

**Who made a work** comes from its record, as `catalog.makers`, and [`lib/makers.ts`](lib/makers.ts) puts it into words. **A
qualifier is never dropped,** such as "after" or "attributed to," and a factory or a publisher is never passed off as an artist.
About half the works name nobody, and show their place and date alone.

**Pictures** are on the Cleveland Museum of Art's own server, which has each at two sizes. The site's server asks for one when a
page first shows it, and keeps copies at the sizes they're drawn in `.next-museum/`, for 30 days. The browser keeps them as long. So the first look at a page is slower
than the next. Once the front door has gone out, it makes the wings' pictures ready, and pointing at a wing asks for them. The great works use the larger, 3,400 pixels wide.

**A thousand works take over half a second to read,** so the site first asks the dataset whether anything has changed, and reads
them again only if it has. A change still shows within about five seconds, on the next page load.

**To try a change to the package before it's published,** run `node checks/museum/make-fixture.ts`, then start the site with
`SITE_FIXTURES=1`. It reads the package's files instead, through the same query.

## What to look at: The Long Way

**Start from when you can go, and narrow it by why, and by how it's done responsibly.** The months are facts. The other two
are tags, from two small flat vocabularies.

| Page | Shows |
|---|---|
| [Hiking in October](http://localhost:3043/?when=october&for=hiking) | The guides that fit rise to the top, and the rest stay as outlines. Each choice has the number of guides it would leave, and one that would leave none can't be chosen |
| [The year](http://localhost:3043) | Every guide as a strip of its photograph, in the months to go. A season over the new year runs off one side and in at the other |
| [Type "trekking"](http://localhost:3043/?find=trekking) | Another name offers its term, and says why. Months, countries and guides can be typed too, and Enter chooses when there's one match |
| [Dark Nights in the Namib, with "why" on](http://localhost:3043/guides/dark-nights-in-the-namib?why=on) | **The best case for tagging:** four guides to go to for the same reasons, from shared tags alone |
| [The same on AutoTag's tags](http://localhost:3043/guides/dark-nights-in-the-namib?why=on&judge=on&tags=autotag) | What the review changed. See the figures below |
| [Fair Work](http://localhost:3043/terms/fair-work) | A term, and its guides on a year of their own |
| [Photographs](http://localhost:3043/photographs) | Every one, with its author and license |

**Related guides, measured:** the guides' writers picked 90 by hand. With the reviewed tags, 84 of them are among the four
shown. With AutoTag's own tags, 35 are. `alike` in [`lib/travel.ts`](lib/travel.ts) knows nothing about the picks.

**Seasons are text,** such as "March to May, October." [`lib/season.ts`](lib/season.ts) reads them into months. All of the text
has to make sense, or none of it is used: the guide comes last, with its text and no strip, and `pnpm check:travel seasons` fails.

**Photographs** are in each guide's `image` field, with the author, the license and where it came from. Sanity makes a copy
for each place one is shown, around its hotspot and within its crop: `pictureAt` in [`lib/photo.ts`](lib/photo.ts) has its
address. The year loads only the ones near the screen, and none much larger than it's drawn.

**A guide can have none, on purpose.** [Uluru from the Ground](http://localhost:3043/guides/uluru-from-the-ground) hasn't, since
the park asks for a permit to show one. Its region stands in, in type, wherever a photograph would be.

**To try a change to the package before it's published,** run `node checks/travel/make-fixture.ts`, then start the site with
`SITE_FIXTURES=1`. It reads the package's tags and terms instead, through the same query, and has no photographs.

## What to look at: Rill & Thistle

**Four small vocabularies, each asking one question, fill the blanks in one sentence.**

| Page | Shows |
|---|---|
| [Shop products for dry skin, to cleanse](http://localhost:3042/?help=dry-skin&step=cleanse&open=made) | The sentence with a blank open. Each option has the number of products it would leave, and one that would leave none can't be chosen |
| [Type "dandruff"](http://localhost:3042/?find=dandruff) | Another name offers its term, and says why. Enter fills the blank, when a word can only mean one term |
| [Type "vegan"](http://localhost:3042/?find=vegan) | A certification is a fact on each product, so it's counted and can't fill a blank |
| [A sentence that finds nothing](http://localhost:3042/?help=dry-skin&made=peppermint&stand=refillable&step=floss) | What to drop, and what that would find |
| [Shea Cream Bar, with "why" on](http://localhost:3042/products/shea-cream-bar?why=on) | Tags as a sentence of its own, apart from the facts, and the next step in a routine |
| [AutoTag's Fragrance-Free tags](http://localhost:3042/?stand=fragrance-free&why=on&judge=on&tags=autotag) | **The best case for reviewing tags:** 50 products, of which 27 list something scented |

**"No added scent" is a fact, not a tag.** It reads each ingredient list against the written one in
[`lib/scents.ts`](lib/scents.ts), which comes from the package's `scented-ingredients.md`. Change them together.
**How each term reads in a sentence** is in [`lib/wording.ts`](lib/wording.ts). A term added to a vocabulary needs a line there,
and a test says so.

**What comes next** goes by a product's type and step, for each part of the body, in `routines` in
[`settings.ts`](settings.ts). A shared concern is needed too. Many products have no next step: the tags and types don't say
enough to choose one, and none is better than a wrong one. Shaving has none at all, because every shaving product has the
same type and the same step.

**To try a change to the package before it's published,** run `node checks/shop/make-fixture.ts`, then start the site with
`SITE_FIXTURES=1`. It reads the package's files instead, through the same query.

## What to look at: Harrow Lake University

**One vocabulary connects what the org chart keeps apart.**

| Page | Shows |
|---|---|
| [Map around Buried Valleys, with "why" on](http://localhost:3041/connections/course/buried-valleys?why=on) | A course, what's linked to it by hand, and what only its subjects connect |
| [Map around Hydrology](http://localhost:3041/connections/subject/hydrology) | A subject, what's tagged with it, and the links made by hand in between |
| [Hydrology](http://localhost:3041/subjects/hydrology) | A subject's cover, and its programs, courses and people |
| [Find an expert: GIS](http://localhost:3041/experts?q=GIS) | People in several departments who use one method, found by its other name |
| [Rosalind Achebe-Stone, judged](http://localhost:3041/people/rosalind-achebe-stone?why=on&judge=on) | AutoTag's tags against the reviewed ones |

**"Joined by subject alone" is checked.** No program, course or person is called that if a link made by hand joins the two,
directly or through one other item. `handLink` in [`lib/catalog.ts`](lib/catalog.ts) decides.

## What to look at: the patient library

| Page | Shows |
|---|---|
| [Heart Attack, with "why" on](http://localhost:3040/topics/heart-attack?why=on) | A topic's way up, its related topics, the reason for each article, and its link to MeSH |
| [Search: MI](http://localhost:3040/search?q=MI) | Keyword search finds nothing. The vocabulary finds three articles |
| [Search: heart disease](http://localhost:3040/search?q=heart+disease&why=on) | A broad topic with its narrower ones, and what only the vocabulary found |
| [One article, judged](http://localhost:3040/articles/heart-attack-signs-in-women?why=on&judge=on) | AutoTag's tags against the reviewed ones |

**"Why"** is kept in the address: `?why=on`. Add `&judge=on` for the judging layer, and `&tags=autotag` to build the whole
site on AutoTag's tags alone, from the package's `results/first-run.json`.

## Presentation

The Patient Education, University, Eco Personal Care, Responsible Travel and Museum Collection workspaces in Studio each
have a Presentation tool that shows their site beside its documents and concepts. The site has to be running, and `pnpm dev` for Studio on port 3333.

**Without a token** it shows what's published, and an edit shows once it's published. **To see drafts as you edit:**

1. Open [the project's API settings](https://www.sanity.io/manage/project/zw90ihi2/api) and choose **Add API token**.
   Name it "Demo site, local" and give it the **Viewer** role. Copy it: Sanity shows it once.
2. In this folder, copy `.env.example` to `.env.local`, and paste the token after `SANITY_API_READ_TOKEN=`. Git ignores
   that file.
3. Stop the site and start it again.
4. Open Studio at http://localhost:3333/demo-health, `/demo-university`,
   `/demo-shop`, `/demo-travel` or `/demo-museum`, and choose **Presentation**. Opening it writes a short-lived
   secret into `demo`, which is how the site knows an editor sent it.
5. Go to an article or a course, change a topic, and don't publish. The page should change in a second or two. Then discard the draft.

No allowed origin should be needed, because the pages read the dataset from the site's server, not from the browser.
If Presentation says it's blocked, add the site's address under **CORS origins** on the same page, with credentials allowed.

## The checks: Harbor Museum

`pnpm test` runs every site's tests, and `pnpm check:museum` the rest. Name one or more to run only those. All but
`typed` and `elsewhere` need the site running.

| Check | What it does |
|---|---|
| `typed` | [Sixteen words people type](checks/museum/words.ts), and what each should offer, written before typing was built |
| `front` | Every great work at nine shapes of window: what matters is in view with nothing over it, and so is what to type. Then that no picture is on the page twice, with each wing open |
| `plan` | Every room at ten widths, with both sets of themes: its number against its own page's, whether its name fits, and its floor against the rule |
| `wall` | Every work on 48 walls, against its record: its height in pixels, the rule, how much of it there is to press, and that no caption runs two lines together. `node checks/museum/wall.ts --sample` also writes 40 to compare with the museum's own pages |
| `elsewhere` | What every work's page shows as sharing its themes: that it does, and that it's from another department and place. Twenty to be read by someone else |
| `pages` | Every room, work, exhibition and place in three views, and every link on them. About a minute |
| `jsonld` | Every page's JSON-LD, and each identifier, height and real museum in it |
| `speed` | How soon the front door, the collection, the plan and a large room can be read, on two sizes of screen and two connections. Fails if a picture is fetched far off, or much larger than it's drawn |
| `a11y` | Each kind of page with axe, and the front door, the plan and a wall by keyboard and without scripts. Uses the Chrome on your computer |
| `screens` | Screenshots at four widths, in `.screens/museum/`, and nothing wider than its screen |

## The checks: The Long Way

`pnpm test` runs every site's tests, and `pnpm check:travel` the rest. Name one or more to run only those. All but `typed`,
`seasons` and `related` need the site running.

| Check | What it does |
|---|---|
| `typed` | [Fifteen words people type](checks/travel/words.ts), and what each should offer, written before typing was built |
| `seasons` | Every season's text beside its months, to be read by someone else |
| `related` | How many of the writers' own picks are among the four shown, with each set of tags. A measure, and not a target |
| `choices` | Every month, interest, practice and country, alone and in pairs, on the site: each count is the number shown, and nothing that can be chosen leads to nothing |
| `pages` | Every guide, story and term in three views, and every link on them |
| `jsonld` | Every page's JSON-LD, and each identifier, place and license in it |
| `photos` | Every photograph shown comes from Sanity, with a credit, a license link and alternative text. A guide with none has something in its place |
| `speed` | How soon the first screen has its pictures, on two sizes of screen and two connections. Fails if any is fetched far off, or much larger than it's drawn |
| `a11y` | Each kind of page with axe, and the year by keyboard and without scripts. Uses the Chrome on your computer |
| `screens` | Screenshots at four widths, in `.screens/travel/`, and nothing wider than its screen |

**After changing something the sites share,** `node checks/unchanged.ts <before> <after>` compares every page of a site with
another build of it, on two spare ports.

## The checks: Rill & Thistle

`pnpm test` runs every site's tests, and `pnpm check:shop` the rest. Name one or more to run only those. All but
`typed` and `next` need the site running.

| Check | What it does |
|---|---|
| `typed` | [Fifteen words people type](checks/shop/words.ts), and the term each should offer, written before typing was built |
| `next` | What every product's page suggests using after it, or before it, to be read by someone else |
| `sentences` | Every term alone and every pair, on the site: each count is the number of products shown, and no option or switch leads to nothing |
| `scent` | What "No added scent" shows and leaves out, each with its ingredient list, to be read by someone else |
| `pages` | Every product, guide, term and collection in three views, and every link on them |
| `jsonld` | Every page's JSON-LD, and each identifier and price in it, against the vocabularies and the shop |
| `a11y` | Each kind of page with axe, and the sentence by keyboard and without scripts. Uses the Chrome on your computer |
| `screens` | Screenshots at four widths, in `.screens/shop/`, and nothing wider than its screen |

`node checks/shop/sentences.ts --read` prints all 71 terms in a sentence and 60 pairs, to read as English.

## The checks: Harrow Lake University

`pnpm test` runs every site's tests, and `pnpm check:university` the rest. Name one or more to run only those.

| Check | What it does |
|---|---|
| `search`, `experts` | [Fifteen searches and ten looks for an expert](checks/catalog/queries.ts), written before either was built |
| `maps` | A map around every item and subject, with each set of tags: within its limit, a reason for every link, and nothing "joined by subject alone" that's also linked by hand |
| `pages` | Every page and map in three views, and every link on them. Needs the site running, as the next three do |
| `jsonld` | Every page's JSON-LD, and each identifier in it, against the vocabulary and the catalog |
| `a11y` | Each kind of page with axe, and by keyboard, the map included. Uses the Chrome on your computer |
| `screens` | Screenshots at three widths, in `.screens/university/` |

**One look for an expert fails,** and is left failing. "Public health surveys" also lists Tobias Wrenfield, whom the check
says it shouldn't. They use Statistical Modeling, which the vocabulary has since marked as related to Surveys. The page
lists them last, with that reason.

## The checks: the patient library

Run these in this folder. The first four need no running site, and the rest do.

| Command | Checks |
|---|---|
| `pnpm test` | The rules for topics, related articles, search and the page's data |
| `pnpm check:search` | [Fifteen searches](checks/queries.ts), written before search was. **Three fail, and are left failing:** see below |
| `pnpm check:compare` | What labels, tags and hierarchy each add to search, here and on the university. A measure, and not a target. `--each` lists every search. [Results and limits](../../docs/development/demo-packages/search-comparison.md) |
| `pnpm check:related` | How many of the related articles each writer picked the site finds. `--misses` lists the articles with none, and an article's slug lists what it shows |
| `pnpm check:pages` | Every article and topic in three views, and every link on them |
| `pnpm check:jsonld` | Every page's JSON-LD, and each identifier in it, against the vocabulary |
| `pnpm check:a11y` | Each kind of page with axe, and by keyboard. Uses the Chrome on your computer |
| `pnpm check:screens` | Screenshots at three widths, in `.screens/` |

**The three searches that fail** are gaps in the content or the vocabulary, not in the search:

- "cancer" misses the radiation therapy article, which never uses the word. Its topic is under Treatments.
- "heart disease" misses the one on heart palpitations, which are a symptom, under Symptoms.
- "trouble sleeping" misses the one on sleep habits. The phrase is another name for Insomnia, which sits beside Sleep Habits.

**Related articles** show 75% of the ones the writers picked, in [the spec's order](../../docs/development/demo-packages/demo-site-spec.md#how-related-articles-are-chosen).
A known limit: they're only as close as the tags. Underactive Thyroid leads with Overactive Thyroid, then fills its other
three places through Fatigue, because the vocabulary has nothing closer with an article.

## How it's put together

- **[`settings.ts`](settings.ts)** holds everything about a package: its types, tag fields, scheme, words and port. There
  are five kinds of site: a library of articles, a catalog of things linked to each other, a shop, a year of travel
  guides, and a museum. The next package is another entry there, of whichever kind suits it.
- **`lib/`** is plain functions with tests: the vocabulary, related articles, search, connections, experts, the
  shop's sentence, the year, the museum's plan, JSON-LD. No React, and only `source.ts` touches the network.
- **`app/`** and **`components/`** draw what those return. The library's pages are `page.tsx`, with the catalog's
  `page.catalog.tsx`, the shop's `page.shop.tsx`, travel's `page.travel.tsx` and the museum's `page.museum.tsx` beside them. [`next.config.ts`](next.config.ts) picks one ending for
  each build, so no site has another's pages or styles.
- **[`run.ts`](run.ts)** builds and starts one site, or all five, each in its own folder and on its own port.
- **Its own workspace and lockfile.** Install in this folder, never from the root, so none of its dependencies reach the
  plugin's lockfile, CI or security alerts.
- **[`../icons.ts`](../icons.ts)** has each site's favicon, which is also its workspace's icon in Studio.
- **[`../presentation.ts`](../presentation.ts)** is the Studio's side of Presentation.

**Hidden labels are never shown.** They hold misspellings and brand names. Search matches them, and then says only
"Showing results for Acetaminophen."
