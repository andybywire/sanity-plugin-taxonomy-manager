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

**The other 868 were themed later,** from each one's record and its picture, and are kept apart in
`data/themed.json`. `demo:update` puts them on the works, and `demo:compare` doesn't read them. 55 fit nothing.

- **An LLM chose them, and no curator has checked them.**
- **A blind check of 80** by separate agents gave 93% of the same tags, and exactly the same ones on 68 works. The same
  model did both, so it shows that the rules are followed alike, not that a curator would agree.
- **`from` says what each was seen in,** and `note` what the tagger was torn on.

## Hidden labels and related concepts

They're in the taxonomy file, by [the health vocabulary's
rules](../../../docs/development/demo-packages/health-vocabulary-rules.md): 180 hidden labels on 82 themes, and 48
related pairs. A second reader wrote 110 searches from the themes' own text, before seeing any of them, and ran them
through the sites' search.

- **Wikipedia redirects back the misspellings,** all but "alterpiece" and "pilgrimmage", which are judgment.
- **A word that would mislead on its own was left out.** "Chinese export" would answer a search for "chinese", and
  "silk road" one for "silk".

## Who made each work

**527 works name a maker,** in their `catalog`, as the museum's own captions do. `role` says what each did, and
`qualifier` how sure it is: 30 are "attributed to," and others "after," "circle of" or "style of." **Never show
a name without its qualifier,** or it claims what the museum doesn't.

They're from the museum's open access API, on 2026-12-29, in `data/makers.json`. Three makers it leaves out of its
captions are left out here. After a change, run `node demo/packages/museum/add-makers.ts`, then
`pnpm demo:build museum`.

## Pictures and real sizes

Each object's `catalog` has its picture's address, its size in pixels, and the work's real height in meters.
**Pictures load from the museum's own servers.** Two works have none.

- **1,031 works have a real height.** The museum records no size for 39, and none of its measurements fits
  the picture of 15 more. `realHeightNote` says why.
- **It's the height of the work as its picture shows it,** so a plate seen face on is as tall as it is wide, and
  a sword on its side is as tall as it is thick. `realHeightFrom` names the measurement.
- **`real-size.ts` picks the measurement whose shape matches the work's in the picture.** Where two match, it
  takes a painting without its frame, and a print's whole sheet.
- **`imageOutline` says where the work is in its picture,** for the works in front of a backdrop. A picture
  drawn at `realHeight / imageOutline.height` shows its work at its real size, within a few percent. **A
  shallow bowl or box seen from above comes out too small,** by up to a third, since the picture shows some
  of its depth as well as its height.
- **`data/sizes-by-hand.json` has the ones the rule read wrongly,** each with why, and each still from one of the
  museum's measurements.

A separate reader measured 60 works from their pictures without seeing these, most of them chosen for being
strange. 52 agreed within 5%, and 57 do since the corrections it led to. The other three are a canoe and a
pendant with no height recorded, and a print with a margin.

After a change, run `node demo/packages/museum/add-pictures.ts`, then `pnpm demo:build museum`.
