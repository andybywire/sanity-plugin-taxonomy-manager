# The museum demo site: what done looks like

*Andy chose the look on 2026-12-29, from two working sketches: the Floor Plan and True Size together. The same day they asked
for **a home page that leads with pictures,** with the plan as another way to explore, and not the way in, and chose
it from sketches: one great work, then the wings in pictures. It follows [what every site shares](demo-sites.md) and [the first site's spec](demo-site-spec.md), and this file
holds only what's different. Andy reviewed the site on 2026-12-30, and this has what they changed.*

**A museum files its works by who made them, where and when. Visitors ask what a work shows, and what it was for.** The 88
themes answer that, across 5,000 years and 19 departments. The site opens on pictures, draws the whole vocabulary as a building,
and hangs each theme's works on a wall.

It has the other sites' three uses: judging the demo content and its tags, showing the work to people, and illustrating the
documentation. It runs in the same app, locally, and is never published.

## What's in it

- 1,085 real works from the Cleveland Museum of Art's open access collection, all CC0, with the museum's own text and record.
  **They belong to an invented museum here,** called Harbor Museum, and every work credits the real one and links to its record.
- 15 exhibitions, written for the demo, each with a list of works that an LLM generated.
- **One vocabulary, 88 themes in 3 levels:** 8 top concepts and 80 beneath them. A concept can have two broader ones.
- **Facts:** who made it, department, type, culture, technique, date, accession number, credit line, and each work's real size.
  527 works name a maker.

## What the data says, and what follows from it

- **Themes were planned for 217 works,** every fifth, from their text alone. 13 of them fit nothing. The other 868 have none
  yet: see "The data."
- **AutoTag did worst here:** 19% of its tags on that sample were right, and its best guess was right half the time. The
  records say how a work was made more often than what it shows. It put Portraits on 234 works and Nudes on 224, among them
  mirrors, cups and vases. **Showing that is part of the point:** switch the plan to AutoTag's themes and those rooms swell.
- **Real sizes** come from the museum's API: 1,083 works have a picture, and all but 39 of those have a recorded size. They
  run from half a centimeter to 4.1 meters.
- **True size is approximate.** Some photographs are cropped to the work and others include a backdrop. Say "about," and crop
  plain backdrops only if it can be done reliably.
- **A work with no picture or no recorded size** still has its place, and says which is missing.

## The pages

Every page says that the content is for demonstration, that Harbor Museum is invented, and that the works are real, from the
Cleveland Museum of Art. Every page has the "why" switch.

| Page | What it has |
|---|---|
| **Home** | One great work, then the eight wings in pictures. See below |
| **The plan** (`/plan`) | The vocabulary as a building: another way to explore. See below |
| **Room** (a theme) | Its name, very large, its definition and other names. **Doors** to the themes it's part of, those it contains, and those related. Then its wall. See below |
| **Work** | Its picture, large, with its record, its themes as links, its maker, its real size in words, the museum's text, and the exhibitions it's in. Then a few works that share its themes **and come from somewhere else,** by department or culture, with what they share |
| **Exhibition** | Its text, its dates, and its works on a wall of their own. **An LLM generated the list and the text, and the page says so.** Works on its themes that it left out |
| **Exhibitions** | All 15 |

### Home

The sketch is `museum-site/home.html`, in the shared notes.

- **One great work fills the first screen,** from 24 picked by eye, and changes on each visit. Its themes are the doors, very
  large. What makes a work one of the 24 is written in `demo/site/lib/front.ts`.
- **The word box is next,** and says what to type. It and the tops of the wings show at the bottom edge, so it's plain that the
  page goes on. On a short phone, only its first line does.
- **Then the eight wings, in pictures.** Choosing one opens it in place, with a picture for each of its rooms.
- **At the end,** the whole collection on one wall, the exhibitions, and the floor plan.
- **Every picture shows its theme at a glance,** and none appears twice. Faces and details are never cut off or covered.
- **The first picture shows quickly,** and is sharp on a large screen.

### The plan

- **Eight wings, and a room for each theme beneath them.** Third-level themes are rooms within their room. A bigger room holds
  more works, and one with none is still there, closed.
- **A room's size has to be honest.** Say what it counts. An empty room needs enough space for its name, so say that the
  smallest are drawn larger than they should be.
- **Every name can be read.** Nothing is cut off, at any width. If a name doesn't fit its room, the plan has to change.
- **With AutoTag's themes** the building redraws itself, and it's easy to see what grew and what shrank.
- **It's a nested list** to a screen reader and by keyboard, with each theme's count. On a phone it can be that list, drawn well.
- **The word box** finds themes by their other names, works by title or by who made them, and cultures: "mermaid" offers Hybrid Creatures and says
  why, if the vocabulary has it. One match and Enter opens the room.

### The wall

- **A room leads with its pictures too:** one of its works, large, with its name on the first screen.
- **The works are all one size,** oldest first, on burgundy, and the wall says that it isn't to scale. Andy made this the
  default: it's a better balance of pictures for a first look.
- **A switch shows them at relative size,** all to one scale. The scale suits the room, so that a typical work is a good size, and
  a rule on the bar says what it is. There's no person, hand or coin to compare them with. The address holds the choice.
- **A maker's name is with the title,** here and wherever a work is listed. "After" and "attributed to" are never dropped, and a
  factory or a publisher is never passed off as an artist. With no name, the place and date stand alone.
- **Tiny things have to be findable.** A 3 cm inlay can be drawn at 3 cm and still have a target that's big enough to press.
- **A room with hundreds of works** loads as it's scrolled, and says how many there are.

## The look

The sketches are `museum-site/plan.html` and `museum-site/size.html`, in the coordinating session's shared notes. They're
starting points, and they have to become one site.

- **Burgundy, about `#6E1127`,** edge to edge, with white type and white rules. Pictures are the only other color, apart from
  "why."
- **Type:** the sketches have Young Serif, large, for a room's name, with Hanken Grotesk, and IBM Plex Mono for the plan. Settle
  on two at most. A serif at that size is something none of the other sites has.
- **"Why" labels are yellow,** about `#FFD23F`, with dark lettering. Nothing else is yellow.
- **It shouldn't look like the other four.** Compare all five side by side.

## What carries over

The "why" switch, judging AutoTag's tags against the reviewed ones, building the whole site on AutoTag's tags, JSON-LD, and
the first spec's rules: hidden labels are never shown, and no claims about search rankings. JSON-LD uses `VisualArtwork`, with
its real museum as the source, and themes as defined terms.

**The site says where its themes came from,** on every page that shows them: "From a taxonomy of 88 themes, matched using LLM
assistance." "About this site" adds that nobody at the Cleveland Museum of Art had any part in it. The exhibition pages say
"Exhibition inclusion lists and descriptions are LLM generated." The words are Andy's. **No page says that a curator hasn't
checked it:** nobody expects one behind a demo that's never published.

## How it fits the app

- A fifth kind of site in `demo/site/`. **The other four look and behave exactly as they did.** Generalize only what the
  sites share.
- `pnpm demo:site museum`, on port 3044. All five can run at once.
- **Pictures load from the museum's own servers,** at `openaccess-cdn.clevelandart.org`, resized for where they're shown.
  Nothing is uploaded to Sanity, and none is committed. The site's server and the browser each keep them for 30 days, so that
  they aren't fetched on every visit. Andy chose that over a copy of our own.
- Presentation in the museum workspace.
- Commits are `chore:`. Nothing in the plugin's `src/` changes.

## The data

- **Themes for the other 868 works,** from each work's record **and its picture.** Precision over recall, five at most, and
  none is a fine answer. A second agent tags a sample without seeing the first one's answers, and the report says how often they
  agree. The 217 stay as they are, since AutoTag was judged by them: list anything their pictures would add.
- **Hidden labels and related concepts,** by [the health vocabulary's rules](health-vocabulary-rules.md).
- **Picture address, picture size and real size** for each work, in its `catalog`, with which measurement the size came from.
- **The first run's files don't change.** Its figures are for the 217 works and 15 exhibitions.
- **Published** on 2026-12-29, with Andy's yes. That included replacing AutoTag's themes on 20 works, published in Studio on
  2026-12-27.
- **Who made each work** was published on 2026-12-30, with Andy's yes.

## How the builder checks the work

Each runs from a command, and its result goes in the final report. A check isn't tuned to pass.

1. **Words people type:** 15, and what each should offer, committed before that feature is built.
2. **The plan:** every theme has a room, with the count its own page has. No name is cut off, at four widths and with each set of
   themes. Room sizes follow the stated rule.
3. **The wall:** sizes follow the record. A separate agent compares 40 with the museum's own pages.
4. **Works that share themes:** each says what's shared, and comes from another department or culture.
5. **Every page,** "why" on and off, and every link.
6. **Accessibility:** axe on each kind of page, and the plan and a wall by keyboard, with a screen reader's names.
7. **Screens:** each kind of page at four widths, looked at. One beside the other four sites.
8. **JSON-LD:** it parses, and each identifier matches the vocabulary.
9. **Speed:** the plan and a large room show quickly, and load only what's near the screen.
10. **The other four sites:** their own tests and checks, and their pages compared before and after.
11. **A fresh start:** clone, install, one command, working site.
12. **A second opinion** from a separate agent, given this file and the running site.
