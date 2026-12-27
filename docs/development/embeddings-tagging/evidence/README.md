# Evidence: the v5 tag set and the matrix it came from

Copied unchanged from `andybywire/andyfitzgeraldconsulting` at commit `ae73f98`, from
`docs/recommendations-research/`. Kept here because they are the golden reference for this
stream: what the research's tagger produced, from exactly what input.

| File | Was | What it holds |
|---|---|---|
| `v5-matrix.json` | `scores/spike-recommendations-lab-combined-20261106T192359Z.json` | Every concept scored against every document of the site's lab dataset, 68 concepts × 73 documents, one forward semantic search per concept with the `combined` query recipe. Each concept carries its query text, first parent and `self`, the raw score of its own document in the same query, which the anchored scale divides by; each document score is Sanity's raw `_score`. Its own `base` and `rescored` fields record that Cognition was re-queried over an earlier matrix, which is not copied here |
| `v5-tags.json` | `tagsets/v5.json` | The tags selected from that matrix, with each tag's anchored score and the slot it filled, and the `config` that selected them: floor 4.9, bands 3 at ≥ 0.45 then 3 at ≥ 0.54, minimum one tag. Its `matrix` field names the file above by its old name |
| `autotag-pass-1.json` | Not copied: made here, 2026-12-07 (#208) | **The plugin's own first pass, over the dev corpus** in the `autotag` dataset: 36 candidate concepts of Human Past × 73 articles, one forward search per concept, written by `studio/fixtures/auto-tag-corpus/pass.ts`. Each concept carries its query text, every broader concept and `self`; `docs` carries each article's `intent` and the tags selected with the pass's own calibration (in `summary`: floor 4.8, bands at 0.36 and 0.43). Its `summary.intents` was corrected offline for one article with no intent (D21) |
| `search-cap.json` | Not copied: made here, 2026-12-18 (#279, D62) | **How many documents one semantic search scores**, measured on 1,500 probe documents added to `autotag` and deleted afterward, by `studio/fixtures/auto-tag-corpus/scale-probe.ts`: under `levels.1500`, a forward search with Radiocarbon Dating's text scoped by type, by every probe's id, and narrowed to 50 probes; under `scopes.400`, one scoped to 400 probes picked at random; under `grouped.1500` (D64), the same concept searched in groups of 199, as AutoTag now does, against one search over all 1,500. Rows, how many carried a score, the spread, the self-match and how long each took |
| `match-probe.json` | Not copied: made here, 2026-12-23 (#304, D96) | **What a document's own text matches**: 19 of `autotag`'s articles, every fourth by id, each chunk of title and body searched against Human Past's 36 candidates, with each article's `intent`; and under `draft`, one concept's forward search over Jōmon with a draft, in `raw`, `drafts` and `published`, with the `_embeddings` Sanity returns. 62 searches, by `studio/fixtures/auto-tag-corpus/match-probe.ts` |
| `embedded-text.json` | Not copied: made here, 2026-12-23 (#304, D96) | **The text Sanity embeds, as a search returns it**: one forward search, Repatriation's, over the five longest published articles, with `_embeddings`. By `match-probe.ts --long --run` |
| `embedded-quotes.json` | Not copied: made here, 2026-12-27 (D120) | **How Sanity escapes punctuation in the text it embeds**: one search over a health article with quotation marks and a shop guide with an ampersand, on `demo`. Openings only. `embeddedText.test.ts` reads it |
| `dev-projection-probe.json` | Not copied: made here, 2026-12-18 (#290, D74) | **Whether `dev`'s articles are embedded**, after a first run there found nothing to calibrate from: three forward searches with the plugin's own `forwardSearch` over the five published articles, Sociology in `published` and `drafts`, Modern History in `drafts`, by a throwaway script. Every article scored 0; the concepts scored their own text. `dev`'s projection names only concepts |

## What they're for

**A golden test for the plugin's tagger.** `../prototype/tagger.ts` → `tagCorpus(matrix, config)`
turned the first file into the second. A tagger in this plugin's pure core, given the same
matrix and config, should reproduce v5's tags exactly. That proves a port faithful to what was
evaluated, and is plain input → output with no Studio and no network, which suits this repo's
TDD default.

**Not a calibration for any other dataset.** The floor and bands were measured on the site's lab
index, and even the site's production index, rebuilt from the same content, agrees with it only
at a rank correlation of 0.95–0.97. A new dataset calibrates from its own full matrix (see the
README's design, "Scheme").

Left behind in the site repository's history at `ae73f98`: the other score matrices, the
reverse-direction matrix and its blocks, tag sets v0–v4, and the M3 evaluation reports.
