# The travel demo site: what done looks like

*Andy chose the look, The Year, on 2026-12-28, from two working sketches. It follows [what every site
shares](demo-sites.md) and [the first site's spec](demo-site-spec.md), and this file holds only what's different.*

**Why you'd go, how it's done responsibly, where and when.** The first two are tags, from two small vocabularies. The last
two are facts. The site lets a traveler start from the one most trips start from, which is when they can go, and narrow it by
the rest.

It has the other sites' three uses: judging the demo content and its tags, showing the work to people, and illustrating the
documentation. It runs in the same app, locally, and is never published.

## What's in it

- 45 guides to real places and 15 first-person stories, from an invented publisher. Its name on the site is The Long Way.
- **Two flat vocabularies:** Traveler Interests (12 concepts) and Responsible Practices (14).
- **Links made by hand:** two related guides for each guide, and the guides a story mentions.
- **Facts:** country, region, best season as text, and a map location.

## What the data says, and what follows from it

Measured on the reviewed tags, 2026-12-28:

- **There's a guide for every month,** from 9 in December to 26 in May. Seasons are text, such as "November to February," so
  they're read into months by one tested function. One it can't read is reported, and never guessed. Nine or so run over the
  new year, or have two seasons.
- **Related guides work from tags alone.** Of the 90 an editor picked, all share a tag with their guide, and 84 are among the
  four the site shows. With AutoTag's own tags, 35 are. This is the site's best case for tagging: show it.
- **An interest and a practice together** match something in 69 of 168 pairs, six at most. So every option has its count, and
  one that would leave nothing can't be chosen.
- **Three documents have no interest and four no practice,** on purpose. Say "Nothing tagged," and don't hide them.
- **The reviewed tags are published** in the `demo` dataset, since 2026-12-28. Before that it held AutoTag's own, which matched the
  reviewed set on 3 documents of 60.

## The pages

Every page says that the content is for demonstration, that the publisher and its writers are invented, and that the places
are real but **details should be checked before anyone travels.** Every page has the "why" switch.

| Page | What it has |
|---|---|
| **The Year** (home) | Twelve months across, and a row for each guide. See below |
| **Guide** | Its photograph, large, with its credit. The text. Why you'd go and what's done responsibly, as links. The year in twelve squares, with its months filled. Where it is. Then **For the same reasons:** four guides, each with the tags they share. Then its stories |
| **Story** | The text, its writer and date, its tags, and the guides it mentions. **No photograph:** type alone, so a story never looks like a guide |
| **Term** (Stargazing, Fair Work) | Definition, other names and related terms, then its guides on their own year, and its stories |
| **Stories** | All 15, newest first |

### The Year

- **A row for each guide,** its name at the left and its photograph as a strip across the months to go. Two seasons are two
  strips. Rows run in order of when each season starts, so the page reads as a staircase.
- **Choose a month, an interest and a practice,** in any combination. The rows that fit rise to the top, and the rest stay as
  outlines, so it's clear what a choice left out. The chosen month's column is white.
- **The months stay in view** while the page scrolls.
- **It's a table to a screen reader,** or something as clear: a guide's name, and its season in words. The strips are drawing.
- **The address holds the choices.** It works by keyboard, and without JavaScript.
- **On a phone** the sketch squeezes twelve months into 230 pixels. Find a better answer, such as choosing the month first and
  showing only what's in season, with each photograph wide enough to see.
- **A word box** finds terms by their other names, guides by name, and countries: "trekking" offers Hiking and says why. One
  match and Enter chooses it, as on the shop.

## The look: The Year

The sketch is `travel-site/year.html`, in the coordinating session's shared notes. It's a starting point, so refine it.

- **A yellow page,** about `#FFD21F`, with black type, black rules and photographs. No tints and no rounded corners.
- **Type:** the sketch has Big Shoulders Display, very heavy and narrow, for names and months, with Instrument Sans for
  reading. Long text needs to be comfortable on yellow. If it isn't, put it on white.
- **"Why" labels are blue** with white lettering, about `#1747D1`. Nothing else is blue.
- **Photographs aren't decoration.** Each has its credit and license where it's shown large, and one page lists them all.
- **It shouldn't look like the other three.** Compare all four side by side.

## What carries over

The "why" switch, judging AutoTag's tags against the reviewed ones, building the whole site on AutoTag's tags, JSON-LD, and
the first spec's rules: hidden labels are never shown, tags are labeled honestly, and no claims about search rankings. JSON-LD
uses `Article`, about a `Place` with its coordinates, and tags as defined terms.

## How it fits the app

- A fourth kind of site in `demo/site/`. **The other three look and behave exactly as they did.** Generalize only what the
  sites share.
- `pnpm demo:site travel`, on port 3043. All four can run at once.
- Presentation in the travel workspace.
- Commits are `chore:`. Nothing in the plugin's `src/` changes.

## The data

- **Hidden labels and related concepts,** by [the health vocabulary's rules](health-vocabulary-rules.md): what people type,
  such as "hikeing" and "ecotourism." Three at most, and none is fine. Related concepts stay within each vocabulary.
- **The update tool has to learn to replace published tags,** and only where they're exactly the ones AutoTag gave. Anything
  else may be someone's own work, so it's left alone and listed.
- **Photographs:** one for each guide, from Wikimedia Commons. Public domain, CC0, CC BY and CC BY-SA only. The place in the
  picture has to be the guide's own, and the picture has to suit what the guide says: no elephant rides, for one. No
  close-ups of people who can be recognized, and no children. Each has its page, its author, its license with a link, and
  alternative text written for it. A second reader checks every one.
- **Both are published,** with Andy's yes, on 2026-12-28, except Uluru's photograph. The park's site asks for a media permit
  for "public display" and doesn't define it, so that guide has none until Andy decides. A guide without a photograph has
  to look deliberate.

## How the builder checks the work

Each runs from a command, and its result goes in the final report. A check isn't tuned to pass.

1. **Words people type:** 15, and what each should offer, committed before that feature is built.
2. **Seasons:** all 45, read into months, beside their text. A separate agent reads every one.
3. **Choices:** every month, interest and practice, alone and in pairs. Each count is the number shown, and nothing that can
   be chosen leads to nothing.
4. **Related guides:** how many of the editor's 90 are among the four shown. Report it; don't tune to it.
5. **Every page,** "why" on and off, and every link.
6. **Accessibility:** axe on each kind of page, and the year by keyboard, with a screen reader's names for its rows.
7. **Screens:** each kind of page at four widths, looked at. One beside the other three sites.
8. **JSON-LD:** it parses, and each identifier matches the vocabularies.
9. **Photographs:** every one shown has a credit, a license link and alternative text.
10. **The other three sites:** their own tests and checks, and their pages compared before and after.
11. **A fresh start:** clone, install, one command, working site.
12. **A second opinion** from a separate agent, given this file and the running site.
