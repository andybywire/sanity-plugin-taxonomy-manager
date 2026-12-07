# Auto Tag dev corpus

A concept scheme and 73 articles, written for the dev Studio so that Auto Tag's calibration can be
checked on a second corpus, independent of the one the research used. Decision D1 in
[`session-1-decisions.md`](../../../docs/development/embeddings-tagging/session-1-decisions.md)
chose to write one rather than copy the consulting site's pieces into dev, which is a **public**
dataset. Everything here was written for it. The domain is the one dev already covers: history,
archaeology and anthropology. Issue:
[#195](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/195).

**Nothing here has been imported.** The corpus's own dataset, `autotag`, and its embeddings
projection are in place (#200). The import waits for an explicit go-ahead (see
[Importing into `autotag`](#importing-into-autotag)).

| File | Holds |
|---|---|
| `vocabulary.json` | The scheme, "Human Past", and its 42 concepts |
| `articles/<slug>.md` | The 73 articles, one per file |
| `build.mjs` | Builds `corpus.ndjson` from the two, and checks it is current |
| `corpus.ndjson` | **Generated.** What an import loads: 116 documents. Don't edit it by hand |

## The vocabulary

**Shape.** Six top concepts have narrower concepts: Research Methods, Ritual and Belief, Social
Organization, Economy and Exchange, Technology and Material Culture, and Population and
Environment. Three top concepts have none (Repatriation, Looting and the Antiquities Trade, and
Museums). They are the flat corner, and D11's default makes them candidates. By level, there are 9
concepts at the top, 28 at the second level and 5 at the third. Under D11's default, 36 are
candidates.

- **Polyhierarchy:** Maritime Trade has two broader concepts, Trade Networks and Seafaring and
  Navigation. It exercises "every broader".
- **A narrower concept beside its broader one,** for the specificity rule: Dating Methods ›
  Radiocarbon Dating, Trade Networks › Maritime Trade, and Agriculture › Domestication.

**Text.** It follows the research's rules (`research/plan.md`, revisions 1 and 2):

- **Every definition is genus–differentia** and names its parent as the genus: "Kinship is a form
  of social organization that…". The research found this pulls a child toward wherever its parent
  scores. That is kept on purpose, since it is how the vocabulary Auto Tag will meet is written.
- **Every example is an archetype**, 351 to 425 characters long. It is a generic scene with no
  named real place, set outside the articles. No example shares a run of six words with any
  article.
- **Six concepts carry a scope note.**
- **Four concepts carry only a label,** to exercise label-only tagging:
  - Dendrochronology, a technical term
  - Warfare and Migration, everyday words that turn up in passing across many articles
  - Museums, one of the leaf top concepts

**Format.** `vocabulary.json` is an authoring shape, not Sanity documents.

- **A concept with no broader concept is a top concept.**
- `id` becomes `_id`, and `broader` lists ids. The build adds `_type`, the references and their
  keys, `baseIri` and `related: []`.
- `conceptId` and `schemeId` are fixed. Each was derived once from a hash of the `_id`, and
  checked against every identifier already in dev.

## The articles

Each file is front matter, then a body of paragraphs, `##` and `###` headings and, rarely, `- `
bullets, one per line. `build.mjs` converts exactly that, and reports anything else.

```
---
title: The Article's Title
shortDescription: One or two sentences.
intent: Primary Concept | Secondary Concept
---

An opening paragraph.

## A section heading

A paragraph.
```

**`intent` is the writer's plan,** the concepts each article was written to be about, with the
most central first. It is there to compare Auto Tag's results against. It is **not imported**,
and it is a plan rather than ground truth: a good tagger may disagree with it.

**What the chunker gets.** `chunkContent` cuts each body into 2 to 5 chunks.

- **Body lengths** run from 2,215 to 5,931 characters, with a median of 4,428.
- **Four articles have a section over 2,000 characters,** so a section splits and repeats its
  heading: `bronze-age-collapse`, `first-states`, `norse-greenland` and `reading-a-trench`.
- **Nineteen articles use `###`.** One, `uluburun`, uses bullets.
- **Three thin articles** sit near 2,000 characters on loosely covered topics: `history-of-chess`,
  which intends no concept, `the-fork` and `why-historians-disagree`. They exercise the minimum
  tag.
- **With about 3 chunks per article,** plus a shortlist of 15, against 36 candidates, scoring
  takes the shortlist path rather than the over-query fallback.

**How the topics overlap.**

- **Some articles sit squarely on one concept,** such as `reading-a-trench`, `how-old-is-it`,
  `kinship-terms`, `cuneiform` and `cabinet-of-curiosities`.
- **Others span four or five,** such as `bronze-age-collapse`, `sutton-hoo` and `benin-bronzes`.
- **A few concepts are hubs,** as they would be in real content: Agriculture is intended by 11
  articles, Monumental Construction by 10, and Warfare by 8.
- **Every label-only concept** has at least one article squarely on it.

`node build.mjs --stats` prints the full count for every concept.

**How they were written.**

- **Each topic was planned against the vocabulary,** and the articles were drafted to a shared
  brief.
- **No six-word run is shared** with the vocabulary's text, with dev's five existing articles, or
  between any two articles.
- **American spelling throughout.**
- **Facts are hedged where scholars disagree.** There are no invented quotations: the only quoted
  text is titles and a few scare quotes.
- **The topics of dev's five existing articles are avoided:** the pyramids, the Silk Road, the
  Classic Maya collapse, Polynesian navigation and coming-of-age rituals.

## Building

From this folder, with no dependencies beyond Node:

| Command | Does |
|---|---|
| `node build.mjs` | Writes `corpus.ndjson` from the sources and prints a summary |
| `node build.mjs --check` | Exits 1 if `corpus.ndjson` is out of date, or a source is malformed |
| `node build.mjs --stats` | Also prints how many articles intend each concept |
| `node build.mjs --ids` | Prints every document id, one per line, and writes nothing |

After editing `vocabulary.json` or an article, run `node build.mjs` and commit the sources and
`corpus.ndjson` together. The build only reads and writes files. It never touches a dataset.

## Importing into `autotag`

The corpus lives in its own dataset, `autotag`, not in `dev` (#200, Andy, 2026-12-07). A full
pass scores every document of the chosen type, so in `dev` it would also take in the test articles
kept there for vetting field permutations. On its own, the pass covers exactly these 73. `dev`'s
fixtures (Deep Scheme, Empty Scheme, the #173 releases) stay as they are.

`autotag` is **private**, with embeddings on. It was created with:

```bash
pnpm --filter studio exec sanity datasets create autotag --visibility private --embeddings --embeddings-projection '{ _type == "skosConcept" => { prefLabel, definition, scopeNote, example }, _type == "article" => { title, shortDescription, body } }'
```

The dev Studio opens it as a second workspace, at `/autotag`, whose `article` has the content
fields and `themes` and nothing else (`studio/schemaTypes.tsx`, `corpusSchemaTypes`).

> **Run the import only with Andy's go-ahead.**

From the repository root:

```bash
pnpm --filter studio exec sanity datasets import fixtures/auto-tag-corpus/corpus.ndjson --dataset autotag --replace
```

- **It imports published documents with fixed ids:** `corpus-scheme-human-past`,
  `corpus-concept-<slug>` and `corpus-article-<slug>`. `--replace` overwrites them on a re-import
  rather than duplicating them.
  - Removing a source file doesn't delete its document. See [Removing it](#removing-it).
- **It doesn't tag anything.** Articles arrive with `themes` empty. `themes` is optional and
  capped at 6, matching the selection rules' default cap.
- **The embeddings follow on their own.** The projection embeds concepts and articles, and leaves
  out `themes`, so tagging an article changes neither its embedding nor its fingerprint. Check
  `sanity datasets embeddings status autotag` reads `ready` before the first search.

## Removing it

```bash
pnpm --filter studio exec sanity documents delete --dataset autotag $(node studio/fixtures/auto-tag-corpus/build.mjs --ids)
```

That deletes the documents the sources describe today. To find any left behind by a renamed or
deleted source file, query `*[string::startsWith(_id, "corpus-")]._id`. This has not been run,
since nothing has been imported. If references between the concepts block a single delete,
delete the articles first, then the scheme and its concepts together.
