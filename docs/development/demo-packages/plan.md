# Demo packages: plan

*Drafted 2026-12-24 and accepted the same day.*

**Status, 2026-12-26.** All six packages are written, loaded in `demo`, run and compared with their intended tags.
Travel is published, the shop and the university are staged to drafts, and the other three have scores and no tags.
What the runs showed is in [`recommendations.md`](recommendations.md).

| Package | Documents tagged | Concepts | Searches for a full run |
|---|---|---|---|
| Human Past | 78 | 42 | 36 |
| Travel | 60 | 26 | 26 |
| Shop | 150 | 71 | 63 |
| University | 190 | 91 | 82 |
| Health | 150 | 316 | 305 |
| Museum | 1,100 | 88 | 480 |

**Next:** the user and agent guides, `demo:capture` for the scored and tagged states, the test of risk 1, images, and the
size stress test. The packages moved from `studio/demo/` to a top-level `demo/` folder on 2026-12-26.

Six self-contained sets of content and taxonomies for testing AutoTag, demonstrating it, and
documenting it. Each can be loaded, tagged and reset as often as needed, and each could later stand
behind a local demo site.

## What's decided

| Question | Decision |
|---|---|
| Packages | Six, listed below. None shares a taxonomy with another |
| Home | One shared dataset, `demo`, with one Studio workspace per package. Its 32 earlier documents are deleted |
| Human Past | Rebuilt as a package in `demo`. The `autotag` dataset stays as it is until AutoTag's development is done |
| Load states | Three per package: untagged, first-run, reviewed |
| Quality | Good enough to demo, with a few edge cases in each, labeled as such |
| Content | Real open-licensed records for the museum. Original writing for the rest, under invented organization names |
| Health content | General patient education, no dosing advice, "Content for demonstration purposes only" on every piece |
| Commerce | Follows the document shapes Sanity Connect for Shopify creates |
| Images | Museum, shop and travel only |
| Pilot | Travel is built first and its taxonomy edited closely by Andy. That becomes the guidance for the rest |

## The packages

| Package | Documents AutoTag tags | Taxonomies | Concepts | What it tests | Searches per full run |
|---|---|---|---|---|---|
| **Human Past** | 73 articles, 5 posts | 1 | 42 | The baseline: several types, a branch field, a type with AutoTag off, a concept with two parents | 36 |
| **Responsible travel** | 45 destination guides, 15 stories | 2: traveler interests, responsible practices | ~26 | Flat taxonomies, top concepts only. Small enough to run live | ~26 |
| **Eco personal care shop** | 100 products, 50 guides | 4: concerns, ingredients, values, routine steps | ~65 | Several fields from several taxonomies | ~62 |
| **University** | 50 programs, 100 courses, 40 researcher profiles | 1: fields of study | ~90 | Several fields from one taxonomy | ~80 |
| **Patient education** | 150 articles | 1: health topics, 4 to 5 levels deep | ~300 | A large, deep taxonomy | ~285 |
| **Museum collection** | 1,085 objects, 15 exhibitions | 1: themes, 3 levels deep | ~80 | A large collection | ~432 |

- **One full run of everything is about 921 searches.** Allowing three rounds of tuning, that's about
  2,800.
- **How the counts work:** a run costs one search per candidate concept for every 199 documents. A top
  concept with narrower concepts isn't a candidate. The university stays at 190 documents so that it
  needs one round of searches rather than two; the museum needs six.
- **Ten schemes in all,** and every workspace's Taxonomy tool will list all ten.

### Notes on each

- **Travel.** `interests` and `practices` are separate array fields, each from its own flat scheme.
- **Shop.** Products, variants and collections keep Sanity Connect's type names (`product`,
  `productVariant`, `collection`), ids and read-only `store` object. The editorial fields and the four
  taxonomy fields sit beside it.
  - *The category:* the documented sync shape has `productType` and `tags`, but no field for Shopify's
    own category. The package puts "what is it?" in `productType`, and the four taxonomies answer what
    it doesn't: which need, which ingredient, which value, which step.
  - *Claims:* copy describes products plainly and makes no medical claims.
- **University.** A program has one `primaryField` and several `relatedFields`. Courses have
  `subjects`. Researchers have `expertise`, and `methods` from one branch.
- **Patient education.** `topics` is an array, `primaryTopic` a single reference. Facts come from
  public-domain US government sources such as MedlinePlus's topic summaries. Its A.D.A.M. encyclopedia
  is licensed, and isn't used in any way.
  - *The demonstration notice* is a field of its own on every document, shown in Studio and on any
    site. It stays out of the embeddings: the same sentence on 150 documents would make them all look
    slightly more alike.
- **Museum.** Objects come from the Cleveland Museum of Art's open access collection, credited on each
  record. In a sample of 1,000 records with images, every one was CC0, the median description was 557
  characters, and 937 had 300 or more.
  - *The museum's own fields* (department, type, culture, technique) come along untouched. The taxonomy
    covers what they don't: what a work shows, and what it was for.
  - *Left out:* human remains, funerary objects and sacred objects of Indigenous peoples, and objects
    whose record shows a contested history.
- **Human Past.** The text doesn't change. The vocabulary moves to CSV, and the types and ids take the
  package's prefix.

## How it works

### In the repository

```
demo/
  registry.ts          every package: its types, schemes, id prefix, text fields
  projection.groq      generated from the registry
  tools/               build, check, load, capture
  packages/<name>/
    README.md          what it holds, what it tests, its labeled edge cases
    schema.ts          its document types
    taxonomies/*.csv   one file per scheme
    content/<type>/*.md
    data/*.jsonl       imported records, in place of Markdown (museum, product data)
    states/            saved scores and saved tags
```

- **Taxonomies are CSV,** one row per concept: `id`, `conceptId`, `prefLabel`, `altLabel`, `broader`,
  `definition`, `scopeNote`, `example`. They open in a spreadsheet for review, and are a realistic
  sample for a future import feature. A file may add `hiddenLabel`, `related` and `exactMatch` after those,
  as health's and university's do by [these rules](health-vocabulary-rules.md). The manifest names the
  outside vocabulary `exactMatch` links to: MeSH, or Library of Congress Subject Headings.
- **Documents are Markdown** with front matter, as Human Past's are now. `intent` stays: the tags the
  writer had in mind, never imported, used to judge AutoTag's results.
- **Everything has a fixed id** starting with its package's prefix, except the shop's synced documents,
  which need Sanity Connect's own id patterns.
- **The Studio gains six workspaces** in `studio/sanity.config.ts`. `/dev` and `/autotag` don't change.
- **Nothing ships.** `demo/` isn't in the npm package, and the commits are types that cut no release.

### Loading and resetting

```bash
pnpm demo:load travel untagged
```

| State | What you get | What it's for |
|---|---|---|
| `untagged` | Content and taxonomies, no scores | The whole AutoTag procedure from the start. Spends a full run |
| `first-run` | The same, plus saved scores and AutoTag's own tags | Maintenance, with no searches |
| `reviewed` | The same, plus saved scores and the intended tags | Browsing, Stats and the demo sites |

*Changed by Andy on 2026-12-31: these were `scored`, with no tags, and `tagged`.*

A load does three things, for that package only:

1. **Clears it:** its documents, drafts, concepts and schemes, AutoTag's records for them, and anything
   you created by hand in its types or schemes. A plain re-import would leave all of those behind.
2. **Imports** the chosen state.
3. **Checks** the counts. New content also has to be embedded before a run, usually within a minute or
   so, and Sanity's status doesn't reliably say when that's done (D62). The first phase works out how
   the tool should wait.

Each state is built as one NDJSON file, the format `sanity datasets import` takes, so a package can also
be loaded with the CLI alone. **Images are uploaded once per package** and kept through resets, so a
reset doesn't send 1,100 museum images again.

It refuses to touch any dataset but `demo`, and lists what it will delete before deleting it.

`pnpm demo:capture travel` saves the scores of a run you're happy with, once `demo:compare` has recorded its tags.

### Checks before anything is loaded

The build fails if a package breaks one of these:

- Ids and labels are unique, every `broader` exists, and no chain loops or passes the six-level limit.
- Every concept has a definition and an example, except those listed as deliberate edge cases.
- A concept's text stays under about 2,500 characters.
- No run of six words is shared between a taxonomy and its documents, or between two documents.
  Two concepts may share one: "X is a form of Y that…" repeats by design.
- Every `intent` names a real concept, and every concept is intended by at least one document or listed
  as an edge case. The museum is the exception: 217 of its 1,085 objects, every fifth, got an
  `intent` to judge results by. The rest were themed later, for its site.
- The demonstration notice is on every health document.
- Saved scores still match the text they were scored from.

## Risks, and how the first phase tests them

1. **Saved scores may not survive a reset.** AutoTag recognizes unchanged text, so restored scores
   should be accepted. But loading a document embeds it again, and scores have moved once before after
   re-embedding (D82, cause unknown). If they move, AutoTag will advise recalibrating.
   - *Test:* score Human Past, reset it to `scored`, refresh a few concepts, and compare.
   - *If it fails:* resets update documents in place instead of deleting them, or `scored` is used only
     for tuning and staging, which need no new searches.
2. **One dataset has one projection, shared by all six packages.** Changing it later can move every
   package's scores (D82). So all six packages' types and text fields are settled in the first phase,
   before any scores are saved.
   - *Changed once, before any scores were saved:* #315 took scope notes out of what AutoTag matches
     on, and out of the projection. On `autotag`, the concepts whose text hadn't changed kept their
     scores to within 0.006 (D103), so a change may cost less than feared.
3. **Document types can't be shared.** A run scores every document of a type, so two packages with an
   `article` type would be scored together. Each package's types get their own names: `travelGuide`,
   `museumObject` and so on.
4. **Demos stage to drafts.** The plan doesn't include Content Releases.
5. **`demo` is a public dataset.** The content is fine to be public, and AutoTag's records have ids that
   Sanity keeps private. Nothing else should go in it.

## Finding the maximum recommended size

The number is where STM starts to degrade, and it has to be measured. The backlog still says Stats
loses its counts at 323 concepts, but #176 fixed that, so there is no known breaking point at 300.

- **The patient education taxonomy stays at about 300,** a realistic large taxonomy.
- **A separate stress test finds the limit:** generated schemes of 500, 1,000 and 2,000 concepts, loaded
  temporarily. It times opening the tree, Stats, the tag picker and AutoTag's panel. It needs no
  searches.
- **The result** goes in the user docs, and in the backlog's stale note.

## Notes for the agent prompts

The guidance itself belongs to the agent prompts (#310). This work only keeps notes, in
`taxonomy-guidance-notes.md` beside this plan, for a Sanity developer handing the job to an agent.

- **What an agent can do well,** learned from the pilot and tested on the four taxonomies after it:
  drafting definitions, examples and structure, and checking them.
- **What makes the result legitimate,** pointed to where it matters rather than as a warning: content
  discovery, stakeholder interviews and review, usability testing, tree testing, and a governance plan.
  Readers decide whether to learn those or hire for them.

## Phases

Each ends with a stop for review. Commits, and every search, wait for a go-ahead.

| Phase | Work | Your part | Searches |
|---|---|---|---|
| **1. Foundations** | Type names and text fields for all six packages; the tools; the workspaces; Human Past converted; the reset test | Approve the type list. Approve wiping `demo` (it's exported to a file first). Look at the workspaces | up to ~110 |
| **2. Travel pilot** | Both travel taxonomies, then its 60 documents. First guidance notes | Edit the taxonomies closely. Read a few documents | ~26 a run |
| **3. Four taxonomies** | Shop, university, health and museum, drafted in parallel from the guidance | Review each one. Most of your time goes here | 0 |
| **4. Content** | 100 products and 50 guides, 190 university documents, 150 health articles, 15 exhibitions, and the museum import | Spot-check. Health needs no review | 0 |
| **5. Runs** | Score, compare with `intent`, fix weak concepts, save the states. Images. The size test | Approve each run. Try each package | ~860 a round |
| **Later** | Demo sites | Its own plan | |

Phases 2 to 4 are roughly 285,000 words, about 45 minutes of raw writing time for me, less when it runs
in parallel. Checking, fixing and your reviews come on top, and your reviews will set the pace.

## Working with several agents

Phases 1 and 2 are one agent, this session: they settle decisions that everything else copies. Phases 3
and 4 split well, because the packages don't depend on each other.

- **One coordinator.** This session owns the shared files (`registry.ts`, `tools/`, the Studio config),
  gives each agent its brief, and checks what comes back.
- **One agent per package,** writing only inside its own `packages/<name>/` folder, so no two agents
  ever edit the same file.
- **A written brief is the whole handoff.** An agent starts knowing nothing of this conversation. Each
  gets the package's section of this plan, the guidance notes, the travel package as a worked example,
  and the check command that must pass.
- **A second agent checks the first.** For each package, a fresh agent tags a sample of documents without
  seeing `intent`. Where the two disagree, the document or the concept is unclear, and gets fixed before
  any searches are spent.
- **You talk to one session.** Agents report to the coordinator, which brings you one package at a time.

## Demo sites, later

**Recommended: one Next.js app (App Router) serving all the sites,** each with its own look. *There are five:
Human Past won't have one (2026-12-30).*

- Sanity supports Presentation in both Next.js and Astro. In Next.js, `next-sanity` supplies the live
  updates and draft mode. In Astro you write the draft-mode routes and query helper yourself, and
  by default an edit reloads the page.
- One app means one thing to keep up to date, and one local address for Presentation.

What the packages include now so the sites are possible: slugs, summaries, images where planned,
related-content references, and enough structured fields to filter by. Tags then drive related content,
filtered search, and the context given to an AI assistant.

## To confirm

1. **Museum source:** the Cleveland Museum of Art, for the reasons above.
2. **Shop category:** in `productType`, since the documented sync shape has no category field.
3. **Maximum size:** measured by the stress test, with patient education staying at about 300.
4. **Site platform:** Next.js. Nothing depends on this until the sites are planned.
