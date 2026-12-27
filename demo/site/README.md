# The demo site

A site for readers, built from the patient education package: its articles, its vocabulary and its reviewed tags. It
shows what well-applied tags make possible. It runs locally and is never published. What it's for, and what was agreed,
is in [the spec](../../docs/development/demo-packages/demo-site-spec.md).

From the repository's root, after `pnpm install`:

```bash
pnpm demo:site
```

That installs the site's own dependencies, builds it, and starts it at http://localhost:3040. While changing it, use
`pnpm dev` in this folder instead.

**It reads the public `demo` dataset and needs no token.** A change to published content shows within about five seconds,
on the next page load. It writes nothing, spends no searches, and calls no AI model.

## What to look at

| Page | Shows |
|---|---|
| [Heart Attack, with "why" on](http://localhost:3040/topics/heart-attack?why=on) | A topic's way up, its related topics, the reason for each article, and its link to MeSH |
| [Search: MI](http://localhost:3040/search?q=MI) | Keyword search finds nothing. The vocabulary finds three articles |
| [Search: heart disease](http://localhost:3040/search?q=heart+disease&why=on) | A broad topic with its narrower ones, and what only the vocabulary found |
| [One article, judged](http://localhost:3040/articles/heart-attack-signs-in-women?why=on&judge=on) | AutoTag's tags against the reviewed ones |

**"Why"** is kept in the address: `?why=on`. Add `&judge=on` for the judging layer, and `&tags=autotag` to build the whole
site on AutoTag's tags alone, from the package's `results/first-run.json`.

## Presentation

Patient Education's workspace in Studio has a Presentation tool that shows this site beside its articles and concepts. Both
have to be running: `pnpm demo:site`, and `pnpm dev` for Studio on port 3333.

**Without a token** it shows what's published, and an edit shows once it's published. **To see drafts as you edit:**

1. Open [the project's API settings](https://www.sanity.io/manage/project/zw90ihi2/api) and choose **Add API token**.
   Name it "Demo site, local" and give it the **Viewer** role. Copy it: Sanity shows it once.
2. In this folder, copy `.env.example` to `.env.local`, and paste the token after `SANITY_API_READ_TOKEN=`. Git ignores
   that file.
3. Stop the site and start it again.
4. Open Studio at http://localhost:3333/demo-health and choose **Presentation**. Opening it writes a short-lived
   secret into `demo`, which is how the site knows an editor sent it.
5. Go to an article, change a topic, and don't publish. The page should change in a second or two. Then discard the draft.

No allowed origin should be needed, because the pages read the dataset from the site's server, not from the browser.
If Presentation says it's blocked, add `http://localhost:3040` under **CORS origins** on the same page, with credentials allowed.

## The checks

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

- **[`settings.ts`](settings.ts)** holds everything about a package: its types, tag fields, scheme, words and look. **The
  next package is another entry there,** shown with `DEMO_PACKAGE=<name>`. The pages stay as they are.
- **`lib/`** is plain functions with tests: the vocabulary, related articles, search, JSON-LD. No React, and only
  `source.ts` touches the network.
- **`app/`** and **`components/`** draw what those return.
- **Its own workspace and lockfile.** Install in this folder, never from the root, so none of its dependencies reach the
  plugin's lockfile, CI or security alerts.
- **[`../presentation.ts`](../presentation.ts)** is the Studio's side of Presentation.

**Hidden labels are never shown.** They hold misspellings and brand names. Search matches them, and then says only
"Showing results for Acetaminophen."
