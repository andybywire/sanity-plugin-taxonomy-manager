# ADR 0009 — Optional fields, mapping properties, and what identifies a concept

**Status:** accepted. Ships
[#345](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/345). Records decisions
1, 5 and 6 of the [standards review](../standards-alignment/decisions.md), which has the evidence
and the options weighed.

## Context

The plugin stored no links between a concept and its equivalents in other vocabularies. SKOS has
five properties for them, and users who needed one added a custom field: the docs' own example was
`sameAs`, which SKOS advises against for this.

Mapping is also the first of several fields that only some users need. Scheme details and
`notation` come next, with export. So it had to settle how such a field arrives, and what it does
to someone who already has a custom field of that name.

Most users are small teams, and shouldn't see added complexity.

## Decision

### Optional fields are always in the schema, and hidden until used

Each is hidden until `optionalFields` turns it on, or until it holds a value (`hiddenUntilUsed` in
[`core/optionalFields.ts`](../../../src/core/optionalFields.ts)).

- **Adding a field to the schema only when it's turned on** was rejected. Imported values would
  land in a field the Studio doesn't know.
- **Any value counts as a value,** whatever its shape, so old data is never invisible.
- **A group hides with its fields,** because Studio draws the heading of an empty one.

The option is `optionalFields: {mapping: true}`. The review suggested `fields`. The author chose
the longer name to match `customConceptFields` and `customSchemeFields`. Only *fields* belong in
it. `languages` will be a setting and `autoTag` is a feature, so they stay at the top level. A key
can later take an object in place of `true`, as `autoTag` does, without breaking anyone.

### Ours replaces a custom field of the same name

Two fields with one name is a schema error, which stops the whole Studio. That would make any new
field a breaking change. So `replaceCustomFields` leaves the custom one out, and the console says
which, and what to do.

- **Letting the custom field stand in for ours** was rejected: a field of unknown shape makes
  validation and export unpredictable. So was a prefix such as `skosExactMatch`, which wouldn't
  match `prefLabel` and the rest.
- **The rule covers only fields added since 6.6.** A custom `prefLabel` has always failed, and
  still does.
- **A replaced field follows the same hiding rule as any other.** On concepts where it's empty, a
  user's field therefore disappears until they turn `mapping` on. Showing it automatically was
  considered, and left out: it's a rare case, the console message covers it, and the mechanism
  would need maintaining for good.

Tried in a real Studio, on Studio 7.0.0: it starts, the message appears, a list of URLs carries on
as it was, and a single URL shows a type error with its value kept.

### Mapping is five lists of URIs

`exactMatch`, `closeMatch`, `broadMatch`, `narrowMatch` and `relatedMatch`, under SKOS's own names,
each a list of bare URIs ([`core/mapping.ts`](../../../src/core/mapping.ts)). One value is one RDF
statement.

- **All five, not only exact and close.** Of the demo packages' 137 recorded near misses, 92 are
  broader or narrower than the concept they were compared with.
- **Not `{uri, label, note}`.** It wouldn't match existing custom fields, and labels go stale. An
  input can show a label later without changing what's stored.
- **URIs, not references.** A Sanity array can't hold both plain values and references, so mapping
  by reference would need separate fields.

`broadMatch` is easy to get backwards, so each description says which concept is the broader one.

### The checks run on the document, and report on each URI

[`core/mappingChecks.ts`](../../../src/core/mappingChecks.ts) compares the five lists. The rules
are on the document, since each one compares several fields, and each problem carries the path of
the URI it's about. A clash shows on both URIs, because either may be the wrong one.

- **Errors** for what SKOS forbids: S46, and S27 among mappings. These are new fields, so an error
  can't stop a concept that publishes today, unless a custom field of the same name held a clash.
- **Warnings** for what's allowed but probably a mistake, including a mapping within one scheme.
- **Only the same-scheme check queries the dataset,** once per concept, and only if the concept has
  mappings. If the query fails, the check says nothing. Studio reports a check that throws as an
  *error*, which would block publishing over a warning.
- **URIs are compared exactly as written,** as RDF compares them.

None of the demos' 299 exact matches or 137 near misses trips a check.

### A concept is identified by its full URI

`baseIri` followed by `conceptId`. Mapping relies on this already: it's how the checks recognize a
concept's own URI, or one in its scheme. Export and import will rely on it too. `_id` is a second
check on import, and means nothing outside one dataset. `conceptId` alone is unique only beside its
base.

**This is very hard to change once files are out,** since every exported file will depend on it.

## Consequences

- **Later optional fields** reuse `hiddenUntilUsed`, `replaceCustomFields` and
  `replacedFieldsMessage`, for schemes as well as concepts.
- **The names are now reserved.** Every optional field added later reserves another, and should be
  added to [the instructions for moving from a custom
  field](../../moving-from-a-custom-field.md). Those are written for agents: they're linked from
  `llms.txt` and not from the site's navigation, which keeps a rare case out of the user docs.
- **The stored shape is fixed.** Anything other than a list of URIs would be a data migration.
- **Tools that check writes against the deployed schema,** such as Sanity's MCP server, refuse the
  new fields until the user deploys their schema again.
- **Not checked:** contradictions that arise through other vocabularies, and two concepts in one
  scheme with the same exact match. The second is left for the Health panel.
