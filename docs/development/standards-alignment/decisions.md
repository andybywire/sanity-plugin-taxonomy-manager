# Standards alignment: decisions

*The evidence is in [`findings.md`](findings.md). Andy settled all eleven on 2026-12-31. The order of work is in
[`roadmap.md`](roadmap.md).*

| | Decision | Outcome | Status | To change later |
|---|---|---|---|---|
| **1** | What identifies a concept | Its full URI. `_id` is a second check | **Settled** | **Very hard** once files are out |
| **2** | Base URI ending | Warn. Never add a character | **Settled** | Easy |
| **3** | When `baseUri` changes | Existing concepts keep theirs. Warn when a published one is edited | **Settled** | Hard |
| **4** | `notation`, and where `_id` goes | `_id` in its own spreadsheet column, not in notation. Users can add columns of their own | **Settled** | Hard |
| **5** | How new fields arrive | Ours replaces a custom field of the same name. Hidden until turned on or holding a value | **Settled** | Medium |
| **6** | Mapping | All five properties, each a list of bare URIs, with SKOS's own names | **Settled** | **Hard:** a change of type |
| **7** | Languages | Today's fields are the default language. The default is `en`, set in the plugin options | **Default language settled.** The rest is design only | **Very hard** |
| **8** | Vocabularies beyond SKOS | Dublin Core, plus `owl:versionInfo` for the version | **Settled** | Easy |
| **9** | Validation | Labels unique within a scheme, and a warning across schemes. Sanity's own validation throughout | **Settled** | Easy to tighten in a major |
| **10** | Retired concepts | The shape is agreed. Build later | **Settled** | Medium |
| **11** | Collections | Nothing here gets in the way, given four precautions | **Settled** | n/a |

Everything recommended is additive.

Mapping is built first, then export, then import, each its own release (Andy, 2026-12-31).

## 1. What identifies a concept

**Settled: the full URI (option A).** People still use the short identifier alone in filters and inputs, because it's
easier to set up. Files always carry the whole URI.

A concept has three identifiers, and each does a different job:

| | Used by | Can change? |
|---|---|---|
| **URI**, `baseIri` + `conceptId` | Everyone outside Sanity | It shouldn't |
| **`conceptId`** alone | `schemeFilter` and `branchFilter`, in people's code | It shouldn't |
| **`_id`** | Tags: every tagged document points at it | It can't |

| Option | For | Against |
|---|---|---|
| **A. The URI,** with `_id` as a check | Survives any tool, including RDF editors. Works between datasets. Never looks like a number | Long in a spreadsheet |
| **B. `_id`** | Always there, and exact within one dataset | Means nothing elsewhere. Lost by any RDF tool |
| **C. `conceptId`** | Short | Unique only alongside its base. A spreadsheet can mangle it |

Matching on import, in order:

1. **The URI matches a concept:** update that concept. Its `_id`, and so its tags, are untouched.
2. **No URI match, but the `_id` does:** the identifier was edited. Stop and ask.
3. **The URI and `_id` match different concepts:** an error. Don't guess.
4. **Neither is given:** a new concept. If its label is already in the scheme, ask.
5. **The URI is given and unknown:** a new concept that keeps that URI.

Compare whole URIs, never the parts. For 5, split at the last `/` or `#` to fill the two fields. The split
is only storage: joined again, it's always the same URI.

Three rules keep tags safe, whatever the format:

- A concept missing from the file is **not** deleted or removed. It's reported.
- A column or property missing from the file is left alone. An empty cell clears the field.
- Export writes `broader` links that lead outside the scheme, so that import can't mistake them for
  deletions.

**To change later:** very hard. Every exported file, and every system that stored a URI, depends on it.

## 2. The ending of the base URI

| Option | |
|---|---|
| A. An error | Stops anyone publishing who has one today. **Breaking** |
| **B. A warning,** showing the URI the concept will get | Some other endings are legitimate, such as `…/term?id=` |
| C. Add a `/` automatically | Changes the URIs of existing concepts |

**Settled: B,** on the field, plus the same check on the `baseUri` option when the Studio starts.
Joining stays as it is. The docs should recommend a path of its own (`https://example.com/vocab/`), and `/`
over `#` for anything that will grow: with `#`, looking up one concept loads them all (Cool URIs §4.4).

**To change later:** easy.

## 3. When `baseUri` changes

**Settled: keep today's behavior, and explain it.** The option is for new concepts. Existing ones
keep the URI they were given.

One addition: **warn when `baseIri` differs from the published version,** since `conceptId` is locked and this
half isn't.

A concept made in the tree takes its scheme's base, and one made from New document takes the option, because it
has no scheme yet. The docs should recommend the tree.

Moving a whole vocabulary to a new address is a migration, not a setting. If it's ever built, it should
record each old URI with `dcterms:replaces`.

**To change later:** hard. Following the option automatically would change published URIs.

## 4. `skos:notation`, and where the Sanity `_id` goes

**Settled: `_id` gets its own spreadsheet column, and stays out of `notation`.** A `notation` field for real codes
ships with export, hidden until turned on.

**Notation is the wrong place for a Sanity `_id`.** The coordinator is right about that. It isn't quite
right about `dcterms:identifier`, which also has a better use.

Why not notation:

- **It's defined for something else:** a code like `303.4833`, which identifies a concept "within the scope
  of a given concept scheme" (Reference §6.1). An `_id` belongs to a database, and a concept in two schemes
  has one `_id`.
- **People see it.** Other tools treat a notation as the concept's code. They'd show a UUID.
- **It would take the field that real codes need,** such as NAICS, ICD or Dewey.
- **It isn't needed.** Decision 1 matches on the URI, so RDF doesn't have to carry `_id` at all.

Why not `dcterms:identifier`: the ISO 25964 working group's SKOS correspondence already gives that property
a meaning, as the identifier *used to generate the URI*. Here that's `conceptId`.

| | Spreadsheet | RDF |
|---|---|---|
| URI | `uri`, first column | The concept itself |
| `conceptId` | Not included. It's in the URI | `dcterms:identifier` |
| `_id` | `sanityId`, the last of our columns, marked "don't edit" | Left out |
| Real codes | `notation` | `skos:notation` |

**Users' own columns.** People will add columns for their work, such as stakeholder feedback or warrant. Export
writes a fixed set of columns, and import reads that set and leaves the rest alone. In detail:

- **Columns are recognized by their heading, not their position.** Users can put theirs anywhere. We'd suggest the
  end, but a column dragged into the middle breaks nothing.
- **The import summary lists the columns it ignored,** and points out any that look like a misspelling of ours, such
  as `altLabels`. Otherwise a typo would quietly drop a column of labels.
- **Their columns aren't stored in Sanity,** so a fresh export doesn't have them. The docs should say to keep working
  in the same sheet.
- **Our headings are reserved.** A user's own column can't be called `notation` or `related`.

**The `notation` field: one string.** SKOS and ISO 25964 both allow several, but SKOS notes that
more than one from the same system is unusual (§6.5.2). A code from *another* system is a mapping, not a
notation. On import, a second notation is reported.

By convention a notation carries a datatype naming its system (§6.5.1). Export writes a plain string for now.
A scheme-level setting for the datatype could be added later without changing the field.

**To change later:** hard, if `_id`s have been published as notations. Going from one notation to several
means a second field.

## 5. How new fields arrive

**Keeping them out of the way.** *Settled: option C.* Most users should see no added complexity.

| Option | |
|---|---|
| A. Always shown | Five or more new fields on everyone's form |
| B. Added to the schema only when turned on | Imported values land in a field the Studio doesn't know |
| **C. Always in the schema, hidden until turned on *or* until it holds a value** | Nobody sees it until they need it, and imported data is never invisible |

**C was chosen.** In the plugin options, for example: `fields: {mapping: true}`.

**A custom field with the same name as one of ours.** *Settled: ours replaces it, under its SKOS name, and the
console says so (option C below).* Letting a user's field stand in for it was the first recommendation. Andy
turned that down: a field of unknown shape makes validation and export unpredictable. So was a prefix such as
`skosExactMatch`, which wouldn't match `prefLabel` and the rest.

What the user sees when they upgrade, tested with Sanity's own schema and validation code, 7.0.0:

| | What happens |
|---|---|
| **Both fields defined** | A schema error: *Found 2 fields with name "exactMatch" in object* |
| **Theirs removed, data was a list of URLs** | **Valid at once. Nothing to migrate** |
| Theirs removed, data was plain strings | *Not a valid URL,* on each one that isn't |
| Theirs removed, data was one URL | *Expected type "Array", got "String"* |
| Theirs removed, data was objects | *Expected type "String", got "Object"* |

So the fix in the commonest case is to **delete the custom field from the config**. Exporting and re-importing isn't
needed, and couldn't be the advice yet, since mapping ships before export exists. Other shapes need a short
migration script, which an agent can write from our instructions.

| Option | For | Against |
|---|---|---|
| A. Do nothing, and document it | No code. The user makes the change knowingly | **The whole Studio stops on a minor update.** That's a breaking change on `main`, which we've ruled out until AutoTag is stable |
| B. Stop with our own message | Says what to do | The same |
| **C. Use ours, leave theirs out, and say so in the console** | The Studio keeps working. Lists of URLs carry on as they were. Every shape is ours | Their description and validation go. Concepts holding another shape can't be published until fixed |

**C was chosen.** Instructions for the other shapes go in the release notes and beside `customConceptFields`, written so
an agent can follow them. The rule covers new scheme fields too, and only fields we add from now on. A custom
`prefLabel` already fails today, and still would.

**To change later:** medium. Showing a field by default later is easy. Hiding one that people have come to
expect isn't.

## 6. Mapping properties

**Settled: all five properties, as bare URIs, named as SKOS names them.** Each is a list of web addresses, not of
Sanity references: `{exactMatch: ['http://id.nlm.nih.gov/mesh/D020246']}`.

**Why all five.** The demo packages show why. Their near misses are recorded with reasons: 101 for MeSH
and 36 for Library of Congress.

| The outside term is… | MeSH | LCSH | Property |
|---|---|---|---|
| narrower than ours | 39 | 17 | `narrowMatch` |
| broader than ours | 28 | 8 | `broadMatch` |
| similar | 34 | 11 | `closeMatch` or `relatedMatch` |

- **Two thirds are broader or narrower** (92 of 137). With only `exactMatch` and `closeMatch`, they'd be left
  out or filed wrongly.
- **`narrowMatch` is the most needed of the four,** which I didn't expect.
- **"Similar" isn't always close.** *Preventing Falls* and MeSH's *Accidental Falls* aren't interchangeable, so
  that's `relatedMatch`. The 45 similar ones need sorting before they're used as test data.
- **A concept often needs several.** 36 of the 100 concepts have more than one near miss. *Tobacco and Vaping*
  covers two MeSH terms, one half each. So each property is a list.
- **It nearly completes the coverage.** 299 of the 407 concepts have an exact match. With all five properties,
  399 could have a mapping of some kind.

**The direction is easy to get backwards.** `broadMatch` means that the *outside* term is the broader one. Each
field should say so in a sentence: "The outside concept is broader than this one."

They'd sit together in one collapsed group.

**The shape:**

| Option | For | Against |
|---|---|---|
| **A. Five lists of URLs,** each named for its property | One value is one RDF statement. It's what the demos store already | `…/mesh/D020246` tells an editor nothing |
| B. Five lists of `{uri, label, note}` | Readable, with room for a reason. Could later hold references too | Doesn't match existing custom fields. Labels go stale |
| C. One list of `{type, uri}` | One field | Awkward to query and to check. Matches nothing |

**A was chosen.** It's what export writes, and it keeps the form simple. If readability turns out to matter, the input
can show the outside term's name without changing what's stored.

**Targets: URIs only, for now.** A concept in the same dataset has a URI, so it can be mapped too. Within one
dataset there's often a better answer: SKOS lets a concept belong to several schemes, and lets `broader` and
`related` cross between them. **This is the part that's hard to change:** a Sanity array can't hold both plain
values and references, so mapping by reference would need separate fields.

**Checks.** These are new fields, so errors are safe. The only documents that could already break a rule are ones whose
custom fields had these names. None of the demos' 299 exact matches or 137 near misses would trip one:

| Case | Level | Basis |
|---|---|---|
| One target in `exactMatch` and in `broadMatch`, `narrowMatch` or `relatedMatch` | Error | S46 |
| One target in `relatedMatch` and in `broadMatch` or `narrowMatch` | Error | S27, through §10.6.2 |
| One target in `broadMatch` and `narrowMatch` | Warning | A loop: allowed, but almost surely a mistake |
| One target in `exactMatch` and `closeMatch` | Warning | Redundant: exact implies close (S42) |
| A target in the same scheme, or the concept itself | Warning | Convention (§10.6.1) |
| Two concepts in a scheme with the same exact match | Report | It implies that they're equivalent (S44, S45) |

Clashes that arise through links in *other* vocabularies can't be seen from here. The public page should say
so. The field's description should also warn against pasting a web page's address in place of the concept's
URI, such as Wikidata's `/wiki/Q5` for `/entity/Q5`.

**To change later:** hard. Any other shape is a data migration.

## 7. Languages: the design, not to be built now

**Settled: the default language is `en`, changed by a plugin option and not per scheme.** It ships with export, the
first thing to use it. Everything else here is a design to build against later.

**Andy's design holds up.** Today's fields stay as they are and hold the default language. Each gains a
companion list for the others.

```js
{
  prefLabel: 'Birds',
  altLabel: ['Avians', 'Fowl'],
  prefLabelTranslations: [
    {_key: 'a1', _type: 'skosTranslation', language: 'fr', value: 'Oiseaux'},
  ],
  altLabelTranslations: [
    {_key: 'b1', _type: 'skosTranslation', language: 'fr', value: 'Volatiles'},
    {_key: 'b2', _type: 'skosTranslation', language: 'fr', value: 'Gent ailée'},
  ],
}
```

**One entry is one label in one language,** so a concept with two French alternate labels has two entries.
That's exactly one RDF statement each, which makes export and import lossless. The same shape serves notes,
and a scheme's title and description.

| Checked against | Result |
|---|---|
| **S14:** one preferred label per language | `prefLabelTranslations` takes each language once, and never the default. An error, since the field is new |
| **S13:** no overlap between label types | Compared as label *and* language. "love" in `en` and in `en-GB` don't clash (§5.6.5, Example 19) |
| **Primer §2.2.1:** labels unique in a scheme | Becomes unique in a scheme, per language |
| **ISO 25964-1** data model | Fits: one or more preferred terms per concept, each with a language, and one or more languages per thesaurus |
| **Sanity's `internationalized-array`,** v5 on | The same `language` and `value` keys. Its older habit of keeping the language in `_key` was dropped in March 2026, so don't copy that. Its input expects one entry for each language, which doesn't suit alternate labels |
| **Sanity's AI Assist** translation | Needs a small `translationOutputs` function, because the source text is in a different field |

**Don't depend on Sanity's plugin.** It now requires Studio 6.27, and this plugin supports 6.9.2. Match its
shape, and write our own input.

**The one real cost:** the default language is privileged, where ISO treats languages as equals. A concept
that has only a French label can't be stored without a default one. Import has to report it rather than
invent one.

**Settings:** `languages: {default: 'en', others: [{id: 'fr', title: 'French'}]}`. With `others` unset, nothing
new is shown. Languages are BCP 47 tags, compared without regard to case.

**One part is needed sooner.** RDF export has to tag its labels, so `languages.default` ships with export. A
French taxonomy whose owner never sets it would be exported as `@en`, so **the export screen should show which
language it's about to write.** Changing the default later relabels everything written so far, and needs a warning.

**In a spreadsheet,** the plain column is the default language, and others add a suffix. Files exported today
stay valid when languages arrive:

| uri | prefLabel | prefLabel@fr | altLabel | altLabel@fr |
|---|---|---|---|---|
| `https://example.com/vocab/a1B2c3` | Birds | Oiseaux | Avians \| Fowl | Volatiles \| Gent ailée |

**In RDF,** every label is tagged: `skos:prefLabel "Birds"@en, "Oiseaux"@fr`.

**Importing, before and after languages are built:**

- A label with no language counts as the default.
- If a file has `en-US` and not `en`, use it for `en`, and say so. A round trip then changes that tag.
- Until languages are built, other languages aren't imported, and the report says how many of each were left
  out. They're never dropped silently.

**To change later:** very hard once people have entered translations.

## 8. Other vocabularies

**Settled.** The new scheme fields ship with export, hidden until turned on.

| Scheme | Property | From |
|---|---|---|
| Title | `dcterms:title` (as the Primer does, §2.5) | `title` |
| Description | `dcterms:description` | `description` |
| Identifier | `dcterms:identifier` | `schemeId` |
| Creator | `dcterms:creator` | **New,** text or a URI. DCMI prefers a URI and allows text |
| Publisher | `dcterms:publisher` | **New** |
| License | `dcterms:license` | **New,** a URL |
| Version | `owl:versionInfo` | **New,** text such as `2.1` |
| Date of this version | `dcterms:issued` | **New,** a date |
| Last changed | `dcterms:modified` | Derived |
| Languages | `dcterms:language` | Decision 7 |

**Dublin Core has no property for a version number.** `dcterms:hasVersion` points to another resource, so
`"2.1"` doesn't belong there. `owl:versionInfo` is the usual choice.

| Concept | Property | From |
|---|---|---|
| Identifier | `dcterms:identifier` | `conceptId` |
| Created, last changed | `dcterms:created`, `dcterms:modified` | Sanity's own dates |
| Retired, replaced by | `owl:deprecated`, `dcterms:isReplacedBy` | Decision 10 |

Sanity's dates record the *document*. For an imported concept, "created" is the day it was imported, unless
the file's date is kept. Export only `modified` to begin with.

**To change later:** easy, since most of this is only how export writes it.

## 9. Validation

**Settled as described here.**

An error on something that existing documents already do would stop people publishing. So in 6.x, new checks
on existing fields are **warnings**.

| Condition | Today | 6.x | Why |
|---|---|---|---|
| Preferred label already used **in the same scheme** | Error, across the dataset | **Error** | Primer §2.5 |
| Preferred label already used **in another scheme, or in none** | Error | **Warning,** naming the scheme | SKOS allows it, but it's often an accident |
| Labels don't overlap, S13 | None | Warning | |
| `related` against the broader chain, S27 | Hidden from search in some cases | Warning, and hide the whole chain from search | |
| A loop in `broader` | None | Warning, and hide narrower terms from search | Allowed by SKOS, but it breaks the tree |
| Mapping clashes, S46 | n/a | **Error** | New fields |
| One preferred label per language, S14 | By design | **Error** when languages arrive | New field |
| Same URI, `schemeId` or `conceptId` twice | None | Warning | |
| Base URI ending; base URI changed | None | Warning | Decisions 2 and 3 |
| Same notation twice in a scheme | n/a | Warning | Reference §6.5.3 |
| A top concept with a broader one in the scheme | None | Report | Allowed (§4.6.3) |
| Labels that differ only in capitals | None | Report | Z39.19 §11.4.6 |
| One alternate label on two concepts | None | Report | Often legitimate |
| Deeper than the tree draws | Notice on the row | Report | |
| No definition; no relations at all | None | Report | qSKOS |
| Term form | None | Nothing | A matter of judgment |

**The label rule.** *Settled: allow the same label in different schemes, and flag it.* The point of today's error is to
stop someone unknowingly making a second concept for an idea that's already there. So the warning has to say where
the other one is: *"Also a preferred label in Planets. Is this the same idea?"* Within one scheme it stays an error,
because there a duplicate is nearly always that mistake. The check should also look at drafts, which it doesn't today:
two new concepts can share a label and both be published.

**Sanity's own validation does all of this.** *Settled: no separate warning system.* One field can carry an error rule
and a warning rule together. Tested: the error blocks publishing, and the warning shows on the field and doesn't. Two
limits: a concept is checked only while it's open, and content written through the API isn't checked at all. Sanity's
`documents validate` command checks everything in bulk.

**Relaxing the rule is safe, with one exception.** Fixing the check will also catch duplicates that it
misses today, and those documents would stop publishing. So where the *published* version already has the
duplicate, warn instead.

**The rows marked "report"** wait for the Health panel. Nothing is built for them before that. Export and import only
mention what would stop them or lose data. The checks themselves belong in `src/core/`, so the panel can reuse them.

**For 7.0.0:** S13, S27 and loops could become errors in the same major as AutoTag. Decide when we can see
what the warnings turn up.

**To change later:** loosening is always safe. Tightening needs a major.

## 10. Retired concepts

**Settled: don't build it yet, but use this shape when we do.** Taxonomists will look for it, and import raises it: what
should happen when someone deletes a row?

A `deprecated` true/false field, and a `replacedBy` reference to another concept. Retired concepts keep their URI and
tags, stay in the scheme, and aren't offered for new tagging. They export as `owl:deprecated` and
`dcterms:isReplacedBy`.

Until then, import reports missing rows and does nothing else. For *candidate* terms, nothing needs building.
Drafts already do the job, and the docs should say so.

**To change later:** medium. AutoTag and both inputs would need to respect it.

## 11. Collections

**Settled: out of scope.** Nothing above prevents them, given four precautions:

- **Uniqueness of URIs** covers every type, not only concepts and schemes, since a collection can't share one
  with either (S37).
- **Import never turns a collection into a concept.** Node labels like "by material" can't be told apart
  afterwards. Report them.
- **A collection never goes in `broader`** (§9.6.4), so spreadsheets need a separate place for them.
- **`TAGGED_RESOURCE_FILTER`** would have to exclude the new type, or collections would count as tagged
  content.

## Small fixes to ship with or before mapping

All additive. Each needs its own issue. The [roadmap](roadmap.md) puts the ones under "With mapping" in a release of
their own, straight after it.

**Before mapping, as a patch.** They're bugs, whatever is decided here:

| Fix | Why |
|---|---|
| Pass the label to the uniqueness check as a query parameter | A label with a double quote can't be published. One with a backslash is never matched |
| Replace the dead import link in Creating Taxonomies | Sanity retired the recipe |
| Fix the `ident` example in Getting Started | Five random digits have a 50% chance of a clash at 372 concepts |
| Say in Getting Started that a base URI ends in `/` or `#`, and suggest `/vocab/` over the site's root | Only a code comment says so |
| Drop the "Top Concepts" sort from the Concepts list | It sorts by a field that doesn't exist |

**With mapping:**

| Fix | Depends on |
|---|---|
| Warn when the base URI doesn't end in `/` or `#` | 2 |
| Warn when a published concept's base URI is changed | 3 |
| Warn when a URI, `schemeId` or `conceptId` is used twice | 9 |
| Warn when labels overlap on a concept (S13) | 9 |
| Warn when `related` meets the broader chain (S27), and leave the whole chain out of the search list. The tree's Move can still cause one, and the warning then shows on the concept | 9 |
| Warn about a loop in `broader`, and leave narrower terms out of the search list | 9 |
| Change the `sameAs` example in Getting Started, now that `exactMatch` is built in | 6 |

**With mapping, or on its own:** the new label rule (decision 9). It's settled, it touches the same code as the
double-quote fix, and import can't work without it.

## What it adds up to

One concept, as export would write it.

**Turtle**

```turtle
@prefix skos: <http://www.w3.org/2004/02/skos/core#> .
@prefix dcterms: <http://purl.org/dc/terms/> .

<https://example.com/vocab/a1B2c3> a skos:Concept ;
  dcterms:identifier "a1B2c3" ;
  skos:prefLabel "Birds"@en ;
  skos:altLabel "Avians"@en, "Fowl"@en ;
  skos:definition "Warm-blooded animals with feathers."@en ;
  skos:notation "598" ;
  skos:broader <https://example.com/vocab/d4E5f6> ;
  skos:related <https://example.com/vocab/g7H8i9> ;
  skos:exactMatch <http://www.wikidata.org/entity/Q5113> ;
  skos:inScheme <https://example.com/vocab/s0T1u2> .
```

**Spreadsheet**

| uri | prefLabel | altLabel | definition | notation | broader | related | exactMatch | sanityId |
|---|---|---|---|---|---|---|---|---|
| `https://example.com/vocab/a1B2c3` | Birds | Avians \| Fowl | Warm-blooded… | 598 | … | … | `http://www.wikidata.org/entity/Q5113` | `3f0c…` |

Two choices left for the export work:

- **What the `broader` column holds.** URIs are exact but hard to edit by hand. Labels are easy, and safe only
  because decision 9 keeps them unique within a scheme.
- **Whether RDF states both directions.** I'd write `related`, `narrower` and `topConceptOf` as well, since
  many tools don't infer them. Import then has to treat the pair as one link.
