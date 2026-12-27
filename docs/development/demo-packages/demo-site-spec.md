# The demo site: what done looks like

*Agreed with Andy, 2026-12-27. Paths are as on `feat/embeddings-tagging`, where the packages
live in `demo/`.*

**A site for readers that shows what well-applied tags make possible.** AI suggests tags from a vocabulary people
maintain, a person reviews them, and everything on the site follows from there. No page calls an AI model, so it costs
nothing to view and gives the same result every time.

It has three uses: judging the demo content and its tags, showing the work to people live or on video, and
illustrating the documentation.

## What's decided

| Question | Decision |
|---|---|
| Packages | **Patient education only.** The others follow one at a time, probably the university first |
| Features | Topic pages, related content, and search with and without the vocabulary |
| Runs through all three | A "why" switch that shows what's behind the page |
| Tags shown | **Reviewed tags.** AutoTag's own are available in the "why" view |
| Look | **Signposts:** hospital wayfinding |
| Where it runs | Locally. Never published |

## The pages

Every page carries the notice "Content for demonstration purposes only," the search box and the "why" switch.

### Home
- The 11 top topics as ways in, each with its article count.
- A few articles to start from.

### Topic
- The name, definition and other names, as the vocabulary has them.
- The way up to broader topics. A topic with two broader ones shows both.
- The ways on to narrower topics, then related ones.
- Its articles, with those tagged directly first, then those tagged with narrower topics.
- **With no articles,** it says so and points to the nearest topics that have some. About 27 of the 316 are like this.

### Article
- Its topics, as links. The primary topic leads.
- Up to four related articles, each with its reason in plain words: "Also about Heart Attack." With no good match, it
  shows fewer.

### Search
- One query and two columns: plain keyword search, and search that knows the vocabulary.
- The second also finds a topic by its other and hidden names, and includes its narrower topics. It says what it did:
  "MI is another name for Heart Attack."
- Each column shows its count, and what only the second one found is marked.

## The "why" view

- **On any page:** the reason for each item, in the page's own yellow labels, and the topic's branch of the vocabulary as
  a tree.
- **How other systems read this page:** its JSON-LD, formatted to be read. It says what the page is about, as defined terms
  with stable identifiers. The purpose is sharing meaning between systems. Make no claims about search rankings, and
  don't mark the articles as medically reviewed, because they aren't.
- **For judging tags, off until asked for:** switch the whole site to AutoTag's tags alone, and on an article see which
  tags AutoTag gave, which the review added, and which it removed.

The link keeps the switch's setting, so a page can be opened with "why" already on.

## How related articles are chosen

A plain function, with tests, and no search. **What each article is mainly about comes first,** in this order:

1. A shared topic that is the primary topic of at least one of the two articles.
2. Another link between both primary topics: a topic and its broader one, two under the same specific parent, then two
   marked as related. A parent right under a top topic isn't specific here.
3. A shared topic that is minor in both.
4. Any other link of those kinds.

Within a step, rarer topics count for more. Sharing only a top topic, such as Conditions, counts for nothing. The strongest
link gives the reason shown.

*Changed 2026-12-27. At first a shared topic always won, even a minor one, so Underactive Thyroid led with articles that
mention fatigue and never showed Overactive Thyroid. Both orders show 75% of the related articles the writers picked.*

## Before the site: content work

1. **Vocabulary,** in the package's CSV. Claude drafts, and Andy edits:
   - *Hidden labels:* common misspellings and shorthand, where they help.
   - *Related concepts:* links across branches, such as a condition and its test. Few and clear.
   - *Outside links:* the matching MeSH term, each checked against MeSH. A concept with no good match gets none.
   - AutoTag matches on none of these, so scores don't change and nothing needs searching again.
2. **Reviewed tags,** from the tags each article was written to have, already in its Markdown. Nobody has reviewed them
   as a person would, and the site's "about" note says so.
3. **Getting both into `demo`** by changing documents in place. **Never with `demo:load --run`** until the package's
   scores are saved and restoring them is tested.

## How it's built

- **`demo/site/`,** one Next.js app, started with one command from the repo's root.
- **Its own lockfile, outside the plugin's workspace,** so none of its dependencies reach the plugin's lockfile, CI or
  security alerts.
- **Package settings in one file:** types, tag fields, schemes, names and look. Adding the next package shouldn't mean
  editing the pages.
- **Tags come from the dataset, live.** Only AutoTag's own tags come from `results/first-run.json`.
- **Presentation:** each article and concept opens its page beside it in Studio, and changing a tag changes the page.
- **Commits are `chore:`.** Nothing in `src/` changes.

### The look

Deep green sign panels, white lettering, arrows for up and onward, and yellow kept for "why" alone. Overpass, a typeface
drawn from highway signs, served from the app. No photographs. The sketch is a starting point: refine it, but keep the way
up and the ways on as the clearest things on a topic page.

## How the builder checks its own work

Andy won't be watching, so each of these runs from a command, and its result goes in the final report.

1. **Search:** 15 queries and the articles each should find, written and committed **before** search is built. They
   include short forms ("MI" mustn't find "mild"), misspellings, a broad topic, and two where the vocabulary shouldn't
   help.
2. **Related articles:** tests for each rule above. Then a measure: every article also has related articles its writer
   picked by hand. Report how many of those the function finds, and read 20 pages where it finds none.
3. **Every page:** all 150 articles and 316 topics open with no error and no broken link, "why" on and off.
4. **Accessibility:** an automated check on each kind of page, and the whole site by keyboard.
5. **Screens:** screenshots of each kind of page at phone, tablet and desktop widths. Look at them, fix what's wrong, and
   take them again.
6. **JSON-LD:** it parses, and each identifier matches the vocabulary.
7. **A fresh start:** clone, install, one command, working site.
8. **A second opinion:** a separate agent, given this file and the running site but not the builder's reasoning, lists what
   doesn't match.

**Decide and note it** when a choice is small and easy to change. **Stop and ask Andy** before spending a semantic search,
writing to `demo` beyond the content work above, changing the plugin, or dropping something this file asks for.

## Andy's part

- Edits the vocabulary additions.
- Tries Presentation, signed in, with steps from the builder.
- Reviews the finished site once, and reads the articles to be shown.

## Not in this release

- The other five packages, and images.
- A chat assistant, AI-written content, a coverage map, and Knowledge Bases. Each is a thread of its own, listed in
  [`kickoff-coordination.md`](kickoff-coordination.md).
- Outside data brought back in, such as facts from Wikidata. The MeSH links make it possible later.
- Publishing the site anywhere.
