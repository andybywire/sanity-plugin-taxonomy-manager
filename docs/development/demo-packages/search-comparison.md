# Search: what labels, tags and hierarchy each add

*2026-12-30. Andy's question: does taxonomy work help site search, and which part of it does the helping? Groundwork for an
article, and not the article.*

**It helps, and which part matters depends on the pages.** Where pages have plenty of text, the names do most of the work.
Where they have little, search needs the tags. **How much it helps isn't settled,** because the pages each search should
find were listed with the tags in view: see [the limits](#limits).

The patient library's and the university's fifteen checked searches ([library](../../../demo/site/checks/queries.ts),
[university](../../../demo/site/checks/catalog/queries.ts)) were run eight ways. In `demo/site`:

```bash
pnpm check:compare --each
```

It reads the public `demo` dataset, so its figures follow the content. It uses no semantic search and no AI model.

## Results

Wanted pages found, then all pages shown:

| | Patient library: found of 53 | Shown | University: found of 73 | Shown |
|---|---|---|---|---|
| Keyword: every word, whole words only | 24 | 67 | 12 | 18 |
| Keyword, allowing typos and partial words | 29 | 256 | 13 | 58 |
| Names as a synonym list, no tags | 46 | 127 | 29 | 55 |
| Tags, preferred labels only | 24 | 67 | 35 | 43 |
| Tags, no hidden labels | 46 | 92 | 68 | 83 |
| Tags, no hierarchy | 37 | 80 | 65 | 81 |
| Everything, with AutoTag's unreviewed tags | 40 | 87 | 44 | 70 |
| Everything, with the reviewed tags | 50 | 96 | 73 | 91 |

| | Patient library | University |
|---|---|---|
| Pages, and the middle length | 150, of 482 words | 190, of 198 words |
| Concepts | 316 | 91 |
| Alternate labels | 476 | 182 |
| Hidden labels | 409 | 136 |

- **Labels connect a reader's words to a concept, and tags connect the concept to pages.** On the patient library, tags
  with preferred labels alone did no better than keywords.
- **Long pages: names do most of it.** Tags mainly removed wrong results. "MI" shows 7 pages from names, and 3 from tags.
- **Short pages: a synonym has little to match.** No university page says "hydrology" or either of its
  other names, and ten are tagged with it.
- **Hierarchy answers broad searches.** With it, "heart disease" goes from 5 of 17 to 16, and "psychology" from 5 of 11 to 11.
- **Hidden labels save whole searches.** Without them, "Tylenol," "migrane," "alzhiemers," "AI" and "archeology" find nothing.
- **Allowing typos and partial words isn't a substitute.** It finds "migrane." It also shows 123 of 150 pages for "MI" and 35
  for "spoon," and still nothing for "hypertension."
- **Some searches gain nothing:** a course code, "spoon," "bees," and questions about the library itself.

## Limits

- **The lists of wanted pages lean toward the tags.** Every content file has its tags at the top, and Claude wrote the lists
  from those files. For all 12 of the university's searches that name a subject, every wanted page is tagged with it. On the
  patient library, that's 45 of 50. So:
  - The last row is partly true by definition. **Don't quote 73 of 73, or 50 of 53, as a success rate.**
  - The AutoTag row mostly measures agreement with the reviewed tags. It doesn't show what reviewing adds to search.
  - The keyword and synonym rows are measured against the same lists, so the gaps between rows may be too wide.
  - What a page does or doesn't say isn't affected: "hypertension" and "hydrology" are on none of their pages.
- **The searches were chosen to test kinds of names,** such as a misspelling or a brand. They aren't a sample of what people
  type, so the totals say nothing about how often any of this happens.
- **The content is invented,** and one author wrote the articles, the vocabulary and the searches.
- **The second row is a stand-in, not a hosted search.** It uses Algolia's default typo limits, one at 4 letters and two at 8,
  and wants the first letter right. A real one also ranks exact matches first.
- **It counts pages, not their order.** A long list with the right pages on top would score the same as one with them last.

## Before figures are published

1. Have someone who can't see the tags judge which pages each search should find, and run it again.
2. Compare semantic search, which readers will ask about. It takes 30 searches.
3. Better than either: a client's own content and search log.
