# Standards alignment: roadmap

*2026-12-31. It puts the settled [decisions](decisions.md) in order. Version numbers are
indicative: semantic-release picks them from the commits.*

Every release here is additive and goes out from `main` as 6.x while AutoTag is in beta. Nothing in this list
waits for AutoTag, and AutoTag waits for nothing in it. It matches on a concept's label, definition and example,
and none of those change.

| | Release | What people get | Kind | Decisions |
|---|---|---|---|---|
| **1** | Fixes | Any label can be published. Corrected docs | Patch, 6.5.4 | |
| **2** | Mapping | Links to concepts in outside vocabularies | Minor, 6.6 | 5, 6 |
| **3** | Checks | Warnings for common mistakes. The same label allowed in two schemes | Minor, 6.7 | 2, 3, 9 |
| **4** | Export | A spreadsheet, JSON-LD and Turtle | Minor, 6.8 | 1, 4, 7 (default language), 8 |
| **5** | Import | A spreadsheet or RDF, with tags undisturbed | Minor, 6.9 | 1, 4, 7, 10, 11 |

**Where this differs from the decisions:** they listed the checks as shipping with mapping. I'd give them a
release of their own, straight after. Mapping is one thing to try and explain. The checks will show warnings on
people's existing concepts, and deserve their own release note. They have to come before import, because
import would otherwise create the cases they catch.

Before starting each one, turn it into issues, and settle its open questions with Andy.

## 1. Fixes

**Shipped in 6.5.4.**

Bugs, whatever else happens. One PR.

- Pass the label to the uniqueness check as a query parameter, so that a label with a double quote can be published.
- Drop the Concepts list's "Top Concepts" sort, which uses a field that doesn't exist.
- Docs: remove the dead import link, replace the `ident` example that risks clashes, and say how a base URI should end.

**Done when** a concept called `5" pipe` can be published, and a duplicate of it is still caught.

## 2. Mapping

**Shipped.** The option became `optionalFields`, to match `customConceptFields` and `customSchemeFields`. See
[ADR 0009](../decisions/0009-optional-fields-and-mapping.md).

- Five fields: `exactMatch`, `closeMatch`, `broadMatch`, `narrowMatch` and `relatedMatch`. Each is a list of URLs.
- Hidden until turned on in the plugin options, or until they hold a value.
- Clash checks between the five, through Sanity's validation.
- **The same-name rule,** which every later field reuses: ours replaces a custom field, and the console says so.
- Docs: how to use the fields, how to upgrade from a custom one, and `exactMatch` in place of the `sameAs` example.

**Try it with** the demo packages: 299 exact matches, and 137 near misses once the 45 "similar" ones have been
sorted into close and related. **Done when** the demos can delete their own `exactMatch` field and keep their data.
That needs trying in a Studio, since so far only the validation has been tested.

**To settle at the start:** the option's name and shape. It's public, and export adds to it.

## 3. Checks

All through Sanity's own validation. Everything is a warning, except a duplicate label in one scheme.

- A label is unique within its scheme, drafts included. In another scheme, a warning that names the scheme.
- Labels that overlap on one concept (S13).
- `related` against the broader chain (S27), and loops in `broader`. The reference search stops offering both.
- A base URI with an unusual ending, or changed after publishing.
- A URI, `schemeId` or `conceptId` used twice.

**Watch for** speed. Several of these query the dataset as someone types, and custom checks share a limit on how
many run at once. Combine them where possible.

**Done when** no existing concept that publishes today is stopped from publishing.

## 4. Export

- From an Import/Export pane on a concept scheme, to CSV, JSON-LD and Turtle.
- Scheme fields: creator, publisher, license, version and version date. Hidden until turned on.
- A plugin option for the default language, `en` unless set.
- A `notation` field for real codes, such as NAICS or ICD. Hidden until turned on.

**To settle at the start:**

- **What the spreadsheet's `broader` column holds:** labels are easier to edit, URIs are exact.
- **Whether RDF states both directions** of each link. I'd say yes, because many tools don't work it out.
- **What to do with custom fields.** Leaving them out silently would lose data that users care about.
- **Concepts with no identifier,** made in old versions. They have no URI to export.

Turtle needs no new dependency to *write*. The shape is fixed, and the only hard part is escaping text.

**Done when** an exported file loads cleanly in another SKOS tool, such as VocBench, and passes a checker.

## 5. Import

- Matches on the full URI, with `_id` as a second check. Stops and asks when they disagree.
- Shows what will change before it changes anything.
- Reports missing rows, other languages, collections, second notations and columns it ignored. Never deletes.
- Leaves tags alone, because `_id`s never change.

**To settle at the start:**

- **How to read Turtle.** Reading needs a real parser, which is a new dependency and cuts against
  [#99](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/99). JSON-LD has the same problem in
  its general form. Accepting only the shape we export is cheaper, but wouldn't take other tools' files.
- **Where it writes:** drafts, or a Content Release, which can be reviewed and published at once.
- **Vocabularies deeper than six tiers.** The tree can't show the rest.

**Done when** a taxonomy can go to Google Sheets, be edited there and come back, with every tag still in place.

## Later, not scheduled

| | When |
|---|---|
| **Retired concepts:** deprecated, and replaced by. The shape is agreed | After import, when someone needs it. AutoTag has to respect it, so preferably after 7.0.0 |
| **Languages.** Designed in decision 7 | When a real multilingual taxonomy needs it |
| **Health panel.** The checks marked "report" | It doesn't exist and isn't part of this work. The backlog lists what's waiting for it |
| **Showing a concept that's related from the other side** | Small, and could join any release |
| **Turning warnings into errors** | Only in a major. 7.0.0 is the first chance, if the warnings prove right |
| **Collections** | Possibly never. Four precautions are recorded |

**Not planned:** kinds of hierarchy (generic, whole-part, instance), SKOS-XL, and `skos:note`.

## Keeping AutoTag in step

Merge `main` into `feat/embeddings-tagging` after each release, so that beta testers get these too. Release 1
changes the label check, and releases 2 and 3 add fields and validation to `skosConcept.tsx`, which the branch
hasn't touched. Release 4 needs more care, since both sides will have changed the scheme's views.

## Records

Record decisions 1, 5 and 6 as an ADR when mapping ships, and the rest with the release that builds them. The
AutoTag branch will want an ADR number too, so take whichever is free when merging. Update the
[public SKOS page](../../skos-conformance.md) in the same PR as each release, never ahead of it.
