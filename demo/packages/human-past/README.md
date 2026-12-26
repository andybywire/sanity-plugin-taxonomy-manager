# Human Past: cultural heritage

A cultural heritage education site: 73 articles, 5 posts and 3 pages, with one taxonomy of 42
concepts. It's AutoTag's development corpus (`studio/fixtures/auto-tag-corpus`) in the demo packages'
format. The text is identical. The type names, ids, base IRI and scheme description are the package's
own, and every document gained a slug.

**It's the baseline:** its results can be compared with the runs on the `autotag` dataset.

| File | Holds |
|---|---|
| `taxonomies/human-past.csv` | The taxonomy, one concept a row |
| `content/<articles, posts, pages>/*.md` | The documents, one a file |
| `manifest.ts` | What the files are, and the exceptions the checks allow |
| `states/untagged.ndjson` | **Generated.** What an import loads. Don't edit it by hand |

## Edge cases, on purpose

- **Four concepts have only a label:** Dendrochronology, Warfare, Migration and Museums.
- **One concept has two broader ones:** Maritime Trade.
- **Three top concepts have none beneath them,** so they can be tags: Repatriation, Looting and the
  Antiquities Trade, and Museums.
- **Three thin articles** on loosely covered topics: `history-of-chess`, which intends no concept,
  `the-fork` and `why-historians-disagree`.
- **Pages have AutoTag off,** so its panel shows a type it can't tag.
- **A post's `methods` field** takes only the Research Methods branch, and sets no limit.

## After an edit

```bash
pnpm demo:build human-past
```

It checks the sources first, and writes nothing if there's a problem. `--check` only checks, and
`--stats` also prints how many documents intend each concept. It needs Node 22.18 or later.
