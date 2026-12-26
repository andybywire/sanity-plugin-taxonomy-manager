# Museum collection

An invented museum's online collection, made of 1,085 real records and 15 exhibitions we wrote, with one
taxonomy of 88 concepts in 3 levels. **It tests a large collection of short texts.** A full run costs about 480
searches: 80 concepts, in six groups of documents.

**The records come from the Cleveland Museum of Art's open access collection,** released under CC0. Each
object's `catalog` keeps the museum's own fields, its credit line and a link. `fetch-objects.ts` made
`data/objects.jsonl`, spread across 19 departments.

**The taxonomy covers what the museum's fields don't:** what a work shows, and what it was for.

**Left out:** human remains, burial goods, sacred objects of Indigenous peoples, and works whose record suggests
a contested history. It's a filter on words, not a judgment on each object. It leaves out some it needn't,
and could have missed one.

## Intended tags

217 objects, every fifth, were tagged by reading their text. The rest have none, so results are judged on that
sample and the exhibitions. 13 of the 217 fit nothing, which is realistic. Eight concepts turned up in neither.

`imageUrl` in the data isn't imported yet: images are a later step.
