# Standards alignment: findings

*Reviewed 2026-12-31 against `main` at 6.5.3 (`fbac2e8`). The decisions these lead to are in
[`decisions.md`](decisions.md). Nothing in `src/` was changed.*

## In short

1. **The core of SKOS is sound.** Of the 32 terms in the SKOS vocabulary, 14 are stored, 6 can be
   derived from what's stored, 8 are missing and 4 (collections) are out of scope. Six of the 8
   missing are the mapping properties.
2. **Two of the six integrity conditions can be broken in the Studio with no warning:** label
   disjointness (S13), and `related` against the broader chain (S27). S27 can be broken by a single
   ordinary pick.
3. **The preferred label rule is stricter than SKOS in one way and weaker in two.** It refuses a label
   shared by two schemes, which SKOS and Z39.19 allow. It misses some real duplicates, and it can't
   handle a label containing a double quote.
4. **Two concepts that are each other's broader term disappear from the tree.** SKOS allows a loop, so
   this is the plugin's own problem, and the most serious one here.
5. **Identifiers are good, with three gaps:** the join between base URI and identifier, uniqueness, and
   a base URI that stays editable after publishing.
6. **Any field we add can break someone.** A built-in field with the same name as a user's custom field
   is a Studio schema error. The plugin's own demo packages already have an `exactMatch`.
7. **There is no documented way to import today.** The recipe linked from Creating Taxonomies has been
   retired by Sanity and returns 410.

SKOS "does not define a formal notion of conformance" ([Reference §1.8][ref]). It defines consistent
data. So the public page can say which terms are supported and which conditions are checked, but
shouldn't claim that the plugin is "SKOS conformant" or "certified."

## Sources, and what I couldn't read

| Source | Edition | Status |
|---|---|---|
| [SKOS Reference][ref], including SKOS-XL (Appendix B) | W3C Recommendation, 2009-08-18 | Current |
| [SKOS Primer][primer] | W3C Note, 2009-08-18 | Current |
| [ANSI/NISO Z39.19-2005 (R2010)][niso] | Reaffirmed 2010-02-01 | NISO still lists it, with no replacement and no status note. A revision went to a members' vote in early 2016. I found no published result. Usable, but it's 21 years old, and it covers one language only: §10.3 sends multilingual work to an ISO standard that ISO 25964 has since replaced |
| ISO 25964-1:2011, thesauri | Confirmed in 2022 | **About to be replaced.** A second edition passed its final vote on 2026-10-03, and ISO's catalog is reported as listing it for January 2027 |
| ISO 25964-2:2013, mapping | | Being revised. [DIN lists][din] a new project from 2026-08-04 |
| [Cool URIs for the Semantic Web][cool] | W3C Note, 2008 | Current |
| [DCMI Metadata Terms][dcmi] | Live page | Current |
| [qSKOS quality issues][qskos] | Wiki, 29 issues | Reference list |

**ISO 25964 is paywalled, and I haven't read its text.** What I say about it comes from three free
documents: the [data model][isomodel], the working group's [ISO 25964 to SKOS correspondence][corr] and
its [RDF schema][isothes]. iso.org also refuses automated reading, so the status above is from search
results. Check both before the public page cites an edition.

## 1. Conformance

**Yes**: stored as SKOS means it. **Partly**: stored with a limit. **Derivable**: not stored, but follows
from what is. **Missing**. **Out**: deliberately out of scope.

### SKOS classes and properties

| Term | Status | Where, and what's limited |
|---|---|---|
| `Concept` | Yes | [`skosConcept.tsx:21`](../../../src/skosConcept.tsx) |
| `ConceptScheme` | Yes | [`skosConceptScheme.tsx:18`](../../../src/skosConceptScheme.tsx) |
| `hasTopConcept` | Yes | `topConcepts`, [`skosConceptScheme.tsx:81`](../../../src/skosConceptScheme.tsx) |
| `inScheme` | Derivable | From a scheme's `topConcepts` and `concepts` together (`:81`, `:96`). A concept doesn't know its scheme |
| `topConceptOf` | Derivable | Inverse of `hasTopConcept` (S8) |
| `prefLabel` | Partly | One string, no language ([`skosConcept.tsx:32`](../../../src/skosConcept.tsx)) |
| `altLabel` | Partly | List of strings, no language (`:74`) |
| `hiddenLabel` | Partly | List of strings, no language (`:82`) |
| `notation` | **Missing** | |
| `note` | **Missing** | Only the six specific notes exist |
| `definition`, `example`, `scopeNote` | Partly | One plain text each, where SKOS allows many (`:52`, `:59`, `:66`) |
| `historyNote`, `editorialNote`, `changeNote` | Partly | The same (`:141`, `:148`, `:156`) |
| `broader` | Yes | `:108`. Held on the concept, so it applies in every scheme the concept is in |
| `narrower` | Derivable | Inverse of `broader` (S25). The tree is built this way ([`queries.ts:23`](../../../src/core/queries.ts)) |
| `related` | Yes | `:124`. Stored on one side. The other side follows (S23), but its editor never sees it |
| `broaderTransitive`, `narrowerTransitive` | Derivable | By design: §8.1 says not to state them |
| `semanticRelation` | Derivable | Parent of the others (S21) |
| `exactMatch`, `closeMatch`, `broadMatch`, `narrowMatch`, `relatedMatch`, `mappingRelation` | **Missing** | Users can add their own through `customConceptFields` |
| `Collection`, `OrderedCollection`, `member`, `memberList` | Out | |

SKOS-XL (labels as things in their own right, with links between them) is out of scope. Nothing stored
gets in its way, and plain labels are what most tools exchange.

### SKOS integrity conditions

There are six. Everything else in the Reference licenses an inference rather than setting a rule (§1.5).

| | Condition | Status | Detail |
|---|---|---|---|
| **S9** | A scheme isn't a concept | Partly | Separate document types. Nothing stops a scheme and a concept having the same URI |
| **S13** | Preferred, alternate and hidden labels don't overlap | **Not checked** | `altLabel` and `hiddenLabel` are each checked for repeats within themselves (`skosConcept.tsx:79`, `:88`), never against each other or `prefLabel` |
| **S14** | One preferred label per language | Yes | One field, one value |
| **S27** | `related` doesn't overlap the broader chain, at any distance | **Not checked** | See below |
| **S37** | A collection isn't a concept or scheme | Doesn't arise | No collections |
| **S46** | `exactMatch` doesn't overlap `broadMatch`, `narrowMatch` or `relatedMatch` | Doesn't arise | No mapping yet |

**S27 is weaker than first thought.** `conceptFilter` ([`validation.ts:20`](../../../src/core/validation.ts))
hides terms already picked *on this document*, and only from the search list. It doesn't validate.
Three ordinary actions get past it:

- Open the **broader** term and add its narrower one as `related`. The link is on the other document, so
  the filter doesn't see it. This breaks the condition directly, not at a distance.
- Relate a concept to its grandparent, or anything further up.
- Drag a concept beneath one it's related to. `canMoveConcept`
  ([`moveConcept.ts:46`](../../../src/core/tree/moveConcept.ts)) checks loops and depth, not `related`.

### Conventions SKOS recommends but doesn't require

| Convention | Status | Detail |
|---|---|---|
| Preferred labels unique **within a scheme** (Primer §2.2.1, §2.5) | Stricter and weaker | Checked across the dataset, imperfectly. See [Problems found](#5-problems-found-not-fixed) |
| A top concept has no broader one in its scheme (Reference §4.6.3) | Partly | The tree's promote and insert respect it ([`queries.ts:396`](../../../src/core/queries.ts)). The `broader` field on the form doesn't |
| No loops in `broader` (Reference §8.6.8) | Partly | The tree's Move refuses one (`moveConcept.ts:76`). The form accepts it, and the concepts vanish |
| `broader` means the immediate parent (Reference §8.1) | Not checked | A concept can sit under both a term and that term's parent |
| Notations unique within a scheme (Reference §6.5.3) | Doesn't arise | |
| Mappings only between schemes (Reference §10.6.1) | Doesn't arise | |

### Z39.19: what a tool can support or check

| Practice | Section | Status | Detail |
|---|---|---|---|
| Term form: nouns, plural for things you count, singular for the rest | 6.4, 6.5 | Not checked | Rightly. It takes judgment and is per language. A report could list likely mismatches |
| No limit on term length | 11.4.2 | Yes | |
| Homographs told apart with a qualifier: *Mercury (planet)* | 6.2.1 | Partly | Typed into the label. The dataset-wide rule forces a qualifier even when the two are in different schemes, where c) says it can be left out |
| Near-duplicates: capitals, qualifiers | 11.4.6 | **Missing** | Matching is exact, so *Birds* and *birds* both pass |
| Same entry term on two concepts | 11.4.6 | **Missing** | Alternate labels aren't compared between concepts. It's allowed, but an editor should be shown it |
| Reciprocal relationships | 8.1.1, 11.4.3 | Partly | BT/NT yes, by derivation. RT is stored once and shown once |
| Kinds of hierarchy: generic, instance, whole-part | 8.3.1 to 8.3.3 | Missing | One `broader`. The codes are optional in the standard |
| Polyhierarchy | 8.3.4, 11.4.2 | Yes | Several broader terms, each drawn in the tree |
| No limit on hierarchy depth | 11.4.2 | Partly | Six tiers: a root and five below it ([`moveConcept.ts:8`](../../../src/core/tree/moveConcept.ts), `queries.ts:6`). `branchFilter` stops at five below its branch ([`branchFilter.ts:77`](../../../src/helpers/branchFilter.ts)). Deeper terms are stored, but not shown or offered |
| Scope notes and history notes | 6.2.2, 6.2.3 | Yes | |
| Dates and authorship of changes | 11.3, 11.3.2.2 | Partly | Sanity keeps created and updated dates and a revision history, for as long as the plan allows. Nothing is written to `historyNote` |
| Sources consulted for a term | 11.1.4 | Missing | |
| Classification number | 11.1.4 | Missing | This is `notation` |
| Candidate terms | 11.1.6, 11.4.5 | **Yes, natively** | An unpublished draft is one: marked in the tree, absent from the live site, with the same fields. Content Releases do it in bulk. The docs never say so |
| Retired terms, with a pointer to the replacement | 11.3.2.1 | **Missing** | Removing a concept from its scheme leaves its tags in place and says nothing about why |
| Deleting: confirm, and say what's orphaned | 11.4.4 | Partly | "Remove from scheme" acts at once ([`ConceptRow.tsx:185`](../../../src/components/ConceptRow.tsx)). Narrower terms surface at the root with no notice |
| Find a term by its entry terms | 11.4.7 | Partly | The "add existing concept" picker searches preferred labels only (`queries.ts:408`) |
| Hierarchical and alphabetical displays | 11.4 | Yes | Tree View, and the Concepts list |
| Counts of terms used | 11.4.8 | Yes | Stats view |
| Reports: orphans, terms without notes, statistics | 11.4.8 | Missing | The backlog's Health panel |

### qSKOS

Of its 29 checks, 5 concern published links (broken links, in-links and so on) and don't apply to a
Studio. Most of the other 24 can be computed from a scheme and its concepts, and the demo packages
already check several in `demo/tools/taxonomy.ts` on the AutoTag branch. Export, import and the Health
panel all need the same checks, so they're worth writing once, in the pure core.

## 2. Identifiers

A concept's URI is `baseIri` followed directly by `conceptId`; a scheme's uses `schemeId`. Both parts are
stored on each document.

**What's good**

- Identifiers are opaque and don't come from the label, so renaming a concept doesn't change its URI.
  That is what [Cool URIs §4.5][cool] means by stable.
- `conceptId` is read-only once set, and changing it takes a deliberate option (`ident.regenUi`).
- Changing the `baseUri` option leaves existing concepts alone. **That's correct**, and needs explaining
  rather than fixing.
- Six characters from 62 is enough: at 1,000 concepts, the chance of any clash is about 1 in 100,000.

**What isn't**

| | Problem | Effect |
|---|---|---|
| a | **The ending isn't checked.** `baseIriField.ts` only requires a URL, and [`RdfUri.tsx:18`](../../../src/components/inputs/RdfUri.tsx) joins the parts as they are | `https://example.com/vocab` gives `https://example.com/vocababc123`. The option's own comment asks for `/` or `#` ([`index.ts:19`](../../../src/index.ts)), but the docs page doesn't |
| b | **Half the URI is locked and half isn't.** `baseIri` can be edited on a published concept | One edit, once published, gives a live concept a new URI |
| c | **Nothing checks uniqueness** | `schemeFilter` finds a scheme by `schemeId` alone, across the dataset ([`schemeFilter.ts:66`](../../../src/helpers/schemeFilter.ts)). Two schemes with one id merge in every field that uses it. `branchFilter` has the same exposure within a scheme |
| d | **The documented example is unsafe.** Getting Started shows five digits with a `Q` prefix | Only 100,000 values: a 5% chance of a clash at 100 concepts, 50% at 372. Wikidata's numbers are issued in sequence; these are random |
| e | **Two ways to create a concept give different bases.** From the tree, it takes the scheme's `baseIri` ([`newConcept.ts:102`](../../../src/core/newConcept.ts)). From New document, it takes the option ([`skosConcept.tsx:26`](../../../src/skosConcept.tsx)) | One scheme can hold a mix |
| f | **Some identifiers look like numbers** to a spreadsheet: `123456`, `12E456` | About 1 in 32,000. That's 1.6% of 500-concept taxonomies. A full URI isn't affected |
| g | **Some concepts have no URI.** Ones made in old versions may have no `conceptId`, and `baseIri` is required only in the form | They can't be exported to RDF until they get one |

The plugin doesn't serve these URIs. The user's website does, and SKOS recommends that it should (§1.8).
The docs suggest a directory on the user's site but not what to do with it. Cool URIs §3 asks that a
concept's URI not double as a web page's. That matters most for the documented `https://example.com/`,
where concepts share the root with the site's own pages.

## 3. Missing fields

All can be added without a data migration. None affects AutoTag, which reads the label, definition and
example. **Every one can clash with a custom field of the same name**, which stops the Studio with
`Found 2 fields with name "…" in object` ([Sanity's docs][dupe]). See decision 5.

| Field | Who needs it | Cost | Worth it? |
|---|---|---|---|
| `exactMatch`, `closeMatch`, `broadMatch`, `narrowMatch`, `relatedMatch` | Anyone aligning with MeSH, LCSH, Wikidata, IAB or a parent organization. Any import that has them | Small | **Yes, first** |
| `notation` | Anyone with real codes: NAICS, ICD, Dewey, in-house | Small | **Yes** |
| Scheme `creator`, `publisher`, `license`, `version`, `issued` | Anyone publishing or sharing a vocabulary. A license is what lets others use it | Small | **Yes, with export** |
| Default language, a plugin option | Every RDF export, which should tag its labels | Small | **Yes, with export** |
| Retired marker and "use instead" | Larger vocabularies, over years | Medium: the tree, inputs and AutoTag should all respect it | Yes, later |
| Other languages | Multilingual organizations | Large | Design now, build later |
| `source` for a concept | Health, law, standards bodies | Small | When asked |
| `note` | Only imports that use the generic note | Small | No. Import it as an editorial note, and say so |
| Kinds of hierarchy | Strict thesauri | Medium, in editing effort above all | No. The ISO extension's own properties for it are still marked "proposed" |
| Several values for a definition, note or example | Imports, occasionally | A change of type, so breaking | No. Join on import, and say so |

## 4. Gaps, ranked by what they block

| Rank | Gap | Export | Import | Mapping | Languages | Credibility |
|---|---|---|---|---|---|---|
| 1 | What identifies a concept, once exported | ● | ● | ● | | ● |
| 2 | Labels unique across the dataset, not the scheme | | ● | | ● | ● |
| 3 | Labels containing a double quote can't be published | | ● | | | ● |
| 4 | Loops make concepts vanish | | ● | | | ● |
| 5 | S13 and S27 unchecked | ○ | ● | | ● | ● |
| 6 | Same-name custom fields | | | ● | ● | |
| 7 | No mapping properties | | ○ | ● | | ● |
| 8 | No default language | ● | ● | | ● | ○ |
| 9 | Identifiers not unique, base URI unchecked | ● | ● | | | ○ |
| 10 | No license, creator or version on a scheme | ○ | | | | ● |
| 11 | No `notation` | ○ | ○ | | | ● |
| 12 | Tree stops at six tiers | | ○ | | | ○ |
| 13 | Nothing for retired terms | ○ | ○ | | | ● |
| 14 | `related` shown on one side only | | | | | ○ |

● blocks it, or gets it wrong. ○ weakens it.

**For the plan:** export can write today's data almost as it is. Import can't be trusted until 1 to 5 are
settled, because it would create the very cases the Studio currently hides or refuses.

## 5. Problems found, not fixed

For 1 to 3 I ran the plugin's own queries through `groq-js` on hand-built documents, except that drafts
aren't compared, which is from reading the code, as are 4 to 6. For 7 I fetched the link.

1. **A label with a double quote can't be published.** The label goes straight into the query text
   ([`skosConcept.tsx:42`](../../../src/skosConcept.tsx)), so `5" pipe` is a syntax error. Studio reports
   a failed check as an error, which blocks publishing. A backslash is worse in a quiet way: `AC\DC` never
   matches its duplicate. A query parameter fixes both.
2. **Real duplicates get through.** The check takes the *first* published concept with the label
   (`:44`). Where two exist and the first is the one being edited, it passes. Drafts aren't compared, so
   two new concepts with one label can both be published.
3. **A loop hides both concepts.** If A's broader is B and B's is A, neither is a root, so neither is
   drawn, in the tree or the inputs. They stay in the scheme and can still be tagged. The form allows it.
4. **`related` can point at a concept's own parent or child,** as described under S27.
5. **`TAGGED_RESOURCE_FILTER` counts anything that isn't a concept or scheme**
   (`queries.ts:299`). Correct today. A future collection type would count as tagged content.
6. **The Concepts list sorts by a field that doesn't exist.** The "Top Concepts" ordering uses
   `topConcept` (`skosConcept.tsx:169`), which concepts haven't got.
7. **Dead link:** Creating Taxonomies sends readers to `sanity.io/recipes/import-taxonomy-terms-b46af03f`,
   twice. Sanity has retired community recipes. The backlog cited it too, until this review.
8. **A misleading example:** Getting Started's sample custom field is `sameAs`, for "the same concept in
   another vocabulary." SKOS advises against `owl:sameAs` for that, and offers `exactMatch`
   (Primer §3.1).

[ref]: https://www.w3.org/TR/skos-reference/
[primer]: https://www.w3.org/TR/skos-primer/
[niso]: https://www.niso.org/publications/ansiniso-z3919-2005-r2010
[din]: https://www.din.de/en/getting-involved/standards-committees/nid/wdc-proj:din21:392704379
[cool]: https://www.w3.org/TR/cooluris/
[dcmi]: https://www.dublincore.org/specifications/dublin-core/dcmi-terms/
[qskos]: https://github.com/cmader/qSKOS/wiki/Quality-Issues
[isomodel]: https://www.niso.org/schemas/iso25964/Model_2011-06-02.jpg
[corr]: http://groups.niso.org/higherlogic/ws/public/download/12351/Correspondence%20ISO25964-SKOSXL-MADS-2013-12-11.pdf
[isothes]: http://purl.org/iso25964/skos-thes
[dupe]: https://www.sanity.io/docs/help/schema-object-fields-invalid
