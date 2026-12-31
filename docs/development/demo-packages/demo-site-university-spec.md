# The university demo site: what done looks like

*Agreed with Andy, 2026-12-27, before it was built. It follows [the first site's spec](demo-site-spec.md), and this file
holds only what's different. Paths are as on `feat/embeddings-tagging`, where the packages live in `demo/`.*

**One vocabulary connects what the org chart keeps apart.** Rosalind Achebe-Stone is listed under the Department of
Chemistry and Physics, and teaches a course called "Buried Valleys". Neither says "water". But both are tagged Hydrology,
and so is a master's program called Inland Waters. The site makes that visible.

It has the first site's three uses: judging the demo content and its tags, showing the work to people, and illustrating
the documentation. It runs in the same app, locally, and is never published.

## What's in it

- 50 programs, 100 courses and 40 researchers, and one vocabulary of 91 subjects in 3 levels. Research Methods is one of
  its 9 top concepts.
- **Links made by hand:** a program lists its courses, and a course its instructors.
- **Tags:** a program's primary field and related fields, a course's subjects, a researcher's expertise and methods.

## The pages

Every page says that the content is for demonstration and that the university and its people are invented. Every page has
the search box and the "why" switch.

| Page | What it has |
|---|---|
| **Home** | Ways in by subject area, and to programs, courses and people |
| **Subject** | Definition, other names, broader, narrower and related subjects, then its programs, courses and people. Each counts narrower subjects. A research method's page leads with the people who use it |
| **Program, course, person** | The content, its subjects as links, what's linked by hand, and what's connected only through tags, **kept visibly apart** |
| **Connections** | A small map around any subject, program, course or person. See below |
| **Find an expert** | People by subject or research method, whatever their department, using narrower and related subjects and other names. It says why each person is there |
| **Search** | With and without the vocabulary, side by side, across all three types, with a filter by type |

### Connections

The new feature, and the one to get right. It should read like an explanation, not a hairball.

- **About a dozen items at most,** the one in the middle included, chosen with care.
- It tells links made by hand from links that exist only through tags.
- Selecting an item moves the map to it.
- A plain list has the same content, for keyboard and screen reader users, and for small screens.
- With "why" on, each link says why it's there.
- The page can show the same connections as JSON-LD.

**"Only through tags" is a strong claim, so it's checked:** no hand-made link joins the two, directly or through one item
between them. Two courses with the same instructor are linked by hand, and so are a person and a program that lists a
course they teach.

## What carries over

The "why" switch, judging AutoTag's tags against the reviewed ones, JSON-LD, and the first spec's rules: hidden labels are
never shown, the tags are labeled honestly, and there are no claims about search rankings. JSON-LD uses fitting schema.org
types, such as `EducationalOccupationalProgram`, `Course` and `Person`, with subjects as defined terms.

## The look: Bulletin

A bold printed course catalog.

- **On a subject's page,** a full-width cover block in green, `#0B4F3C`, with white lettering: the name
  very large in Archivo, wide and heavy, its broader subject above and its other names below.
- **Under it, on white,** catalog rows ruled in black. A narrow left column names the type, and the entries beside it are
  in bold, courses with their codes.
- **"Why" labels** are yellow, as on the patient library. Nothing else is.
- The Connections map is drawn in the same language. No type gets a color of its own.

It should look nothing like the patient library, and feel designed, not like a template.

## How it fits the app

- One codebase, with settings for each package. **The patient library looks and behaves exactly as it did.** Generalize
  only what two sites need.
- `pnpm demo:site` still starts the patient library on port 3040. `pnpm demo:site university` starts this one on 3041.
  Both can run at once.
- Presentation in the university's Studio workspace, as Patient Education has.

## How the builder checks the work

Each runs from a command, and its result goes in the final report. A check isn't tuned to pass.

1. **Search:** 15 queries, and what each should find, committed before search is built.
2. **Find an expert:** 10 queries, the same way.
3. **Every page:** all 190 items and 91 subjects, "why" on and off, and every link on them.
4. **Connections:** a map for every item and subject. None over its limit, and no link without a reason.
5. **Accessibility:** axe on each kind of page, and the whole site by keyboard, the map included.
6. **Screens:** each kind of page at three widths, looked at.
7. **JSON-LD:** it parses, and each identifier matches the vocabulary.
8. **The patient library:** its own tests and checks, and its pages compared before and after.
9. **A fresh start:** clone, install, one command, working site.
10. **A second opinion** from a separate agent, given this file and the running site.

## Not in this release

The other four packages, images, a chat assistant, and publishing the site anywhere.
