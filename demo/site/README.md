# The demo sites

Three sites for readers, each built from one demo package: its content, its vocabulary and its reviewed tags. They show
what well-applied tags make possible. They run locally and are never published. What they're for, and what was agreed, is
in [the first site's spec](../../docs/development/demo-packages/demo-site-spec.md),
[the university's](../../docs/development/demo-packages/demo-site-university-spec.md) and
[the shop's](../../docs/development/demo-packages/demo-site-shop-spec.md).

From the repository's root, after `pnpm install`:

```bash
pnpm demo:site
```

```bash
pnpm demo:site university
```

```bash
pnpm demo:site shop
```

The first is the patient library, at http://localhost:3040. The second is Harrow Lake University, at
http://localhost:3041, and the third is the shop, Rill & Thistle, at http://localhost:3042. Each command installs what
all three need, builds the one, and starts it. All can run at once. While changing one, use `pnpm dev`,
`pnpm dev university` or `pnpm dev shop` in this folder instead.

**They read the public `demo` dataset and need no token.** A change to published content shows within about five seconds,
on the next page load. They write nothing, spend no searches, and call no AI model.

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

The Patient Education, University and Eco Personal Care workspaces in Studio each have a Presentation tool that shows
their site beside its documents and concepts. The site has to be running, and `pnpm dev` for Studio on port 3333.

**Without a token** it shows what's published, and an edit shows once it's published. **To see drafts as you edit:**

1. Open [the project's API settings](https://www.sanity.io/manage/project/zw90ihi2/api) and choose **Add API token**.
   Name it "Demo site, local" and give it the **Viewer** role. Copy it: Sanity shows it once.
2. In this folder, copy `.env.example` to `.env.local`, and paste the token after `SANITY_API_READ_TOKEN=`. Git ignores
   that file.
3. Stop the site and start it again.
4. Open Studio at http://localhost:3333/demo-health, `/demo-university` or `/demo-shop`, and choose **Presentation**. Opening it writes a short-lived
   secret into `demo`, which is how the site knows an editor sent it.
5. Go to an article or a course, change a topic, and don't publish. The page should change in a second or two. Then discard the draft.

No allowed origin should be needed, because the pages read the dataset from the site's server, not from the browser.
If Presentation says it's blocked, add the site's address under **CORS origins** on the same page, with credentials allowed.

## The checks: Rill & Thistle

`pnpm test` runs all three sites' tests, and `pnpm check:shop` the rest. Name one or more to run only those. All but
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

Run these in this folder. The first three need no running site, and the rest do.

| Command | Checks |
|---|---|
| `pnpm test` | The rules for topics, related articles, search and the page's data |
| `pnpm check:search` | [Fifteen searches](checks/queries.ts), written before search was. **Three fail, and are left failing:** see below |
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
  are three kinds of site: a library of articles, a catalog of things linked to each other, and a shop. The next package
  is another entry there, of whichever kind suits it.
- **`lib/`** is plain functions with tests: the vocabulary, related articles, search, connections, experts, the
  shop's sentence, JSON-LD. No React, and only `source.ts` touches the network.
- **`app/`** and **`components/`** draw what those return. The library's pages are `page.tsx`, and the catalog's
  `page.catalog.tsx` and the shop's `page.shop.tsx` beside them. [`next.config.ts`](next.config.ts) picks one ending for
  each build, so no site has another's pages or styles.
- **[`run.ts`](run.ts)** builds and starts one site, in its own folder and on its own port.
- **Its own workspace and lockfile.** Install in this folder, never from the root, so none of its dependencies reach the
  plugin's lockfile, CI or security alerts.
- **[`../presentation.ts`](../presentation.ts)** is the Studio's side of Presentation.

**Hidden labels are never shown.** They hold misspellings and brand names. Search matches them, and then says only
"Showing results for Acetaminophen."
