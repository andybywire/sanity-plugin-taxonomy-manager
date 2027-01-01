# SKOS Conformance

This page is for taxonomists and teams deciding whether Taxonomy Manager fits their work. It lists which parts of [SKOS](https://www.w3.org/TR/skos-reference/) the plugin supports, which rules it checks, and what it doesn't do.

It describes version 6.6, the current release. See the [Feature Roadmap](#feature-roadmap) for upcoming features.

## Defining "Conformance"

SKOS [doesn't define a formal test of conformance](https://www.w3.org/TR/skos-reference/#L434), so no tool can be certified against it. It defines a vocabulary, and six conditions that data must meet to be consistent.

When these docs call Taxonomy Manager "SKOS compliant," they mean that its concepts and schemes are built on the SKOS model and named with SKOS's own terms. They don't mean that every part of SKOS is available, or that every condition is checked.

## At a Glance

| Area | Support |
| --- | --- |
| Concepts and concept schemes | Yes |
| Preferred, alternate, and hidden labels | Yes, in one language |
| Broader, narrower, and related concepts | Yes |
| Concepts with more than one broader concept | Yes |
| Concepts in more than one scheme | Yes |
| Top concepts | Yes |
| Definitions, examples, and notes | Yes, one of each per concept |
| Mapping to other vocabularies | Yes, with all five mapping properties. Hidden until [turned on](/getting-started?id=optionalfields) |
| Notations | Not built in |
| Labels in several languages | No |
| Collections | No |
| SKOS-XL | No |
| Import and export as RDF | No |

## SKOS Terms

### Stored

Values for these attributes are declared via form fields or relationships built in the Tree View and are stored in the Sanity Content Lake.

| SKOS term | In Taxonomy Manager | Notes |
| --- | --- | --- |
| `skos:Concept` | Concept | |
| `skos:ConceptScheme` | Concept Scheme | |
| `skos:hasTopConcept` | Top Concepts | |
| `skos:prefLabel` | Preferred Label | Required. Plain text, with no language tag |
| `skos:altLabel` | Alternate Label(s) | A list, with no language tags |
| `skos:hiddenLabel` | Hidden Label(s) | A list, with no language tags |
| `skos:broader` | Broader Concept(s) | Applies in every scheme that the concept belongs to |
| `skos:related` | Related Concept(s) | Stored on one of the two concepts, and shown on that one |
| `skos:definition` | Definition | One per concept |
| `skos:example` | Examples | One text field per concept |
| `skos:scopeNote` | Scope Note | One per concept |
| `skos:historyNote` | History Notes | One text field per concept |
| `skos:editorialNote` | Editorial Notes | One text field per concept |
| `skos:changeNote` | Change Notes | One text field per concept |
| `skos:exactMatch` | Exact Matches | A list of URIs |
| `skos:closeMatch` | Close Matches | A list of URIs |
| `skos:broadMatch` | Broader Matches | A list of URIs |
| `skos:narrowMatch` | Narrower Matches | A list of URIs |
| `skos:relatedMatch` | Related Matches | A list of URIs |

### Derived

These attributes aren't explicitly declared, but can be derived from SKOS's semantic model. You can find their values with a GROQ query, or, once your taxonomy is in RDF, with a tool that supports SKOS inference.

| SKOS term | Follows from |
| --- | --- |
| `skos:narrower` | Another concept's Broader Concept(s) |
| `skos:inScheme` | A scheme's Top Concepts and Concepts |
| `skos:topConceptOf` | A scheme's Top Concepts |
| `skos:broaderTransitive`, `skos:narrowerTransitive` | The chain of broader concepts |
| `skos:mappingRelation` | Any of the five mapping properties |
| `skos:semanticRelation` | Any of the relationships between concepts, mappings included |

### Not Available

| SKOS term | What you can do today |
| --- | --- |
| `skos:notation`, `skos:note` | Add a [custom field](/getting-started?id=customconceptfields) |
| `skos:Collection`, `skos:OrderedCollection`, `skos:member`, `skos:memberList` | |

## Identifiers

Every concept and scheme has a URI, made from a base URI and a generated identifier: `https://example.com/vocab/` and `a1B2c3` make `https://example.com/vocab/a1B2c3`.

- Identifiers don't come from labels, so renaming a concept doesn't change its URI.
- An identifier can't be edited once it's assigned, unless you [enable identifier regeneration](/getting-started?id=ident).
- Changing the `baseUri` option affects new concepts only. Existing ones keep the URI they have.
- The base URI should end in `/` or `#`. Taxonomy Manager doesn't check this, or that identifiers are unique.

Taxonomy Manager doesn't publish these URIs. If you want each one to return something on the web, as [W3C recommends](https://www.w3.org/TR/cooluris/), your website has to do it.

## Integrity

SKOS sets six integrity conditions. Two of them can be broken in Taxonomy Manager without a warning.

| Condition | How it's handled |
| --- | --- |
| A concept scheme isn't also a concept (S9) | They're separate document types |
| Preferred, alternate, and hidden labels don't repeat each other on one concept (S13) | **Not checked.** Repeats within the alternate labels, or within the hidden labels, are caught |
| A concept has only one preferred label per language (S14) | There's one Preferred Label field |
| A related concept isn't also a broader or narrower one, at any distance (S27) | **Not checked.** When you choose a concept, those already chosen as broader or related aren't offered. Among mappings, one URI can't be both a related match and a broader or narrower one |
| A collection isn't a concept or a scheme (S37) | Doesn't arise. There are no collections |
| An exact match isn't also a broader, narrower, or related match (S46) | Checked within each concept. It's an error |

The mapping check compares the URIs on one concept. It can't see a contradiction that arises through links elsewhere, such as a chain of exact matches that runs through another vocabulary.

Some good practices go beyond these conditions:

| Practice | How it's handled |
| --- | --- |
| Preferred labels are unique | Checked against published concepts across the whole dataset, not only within a scheme. This is stricter than SKOS recommends |
| A concept isn't its own ancestor | The Tree View won't let you move a concept beneath one of its narrower concepts. The Broader Concept(s) field doesn't check, and concepts in a loop don't appear in the tree |
| A mapping links concepts in different schemes | A mapping to a concept in the same scheme gets a warning |
| One outside concept isn't both a broader and a narrower match, or both an exact and a close one | Either gets a warning |
| Top concepts have no broader concept in their scheme | The Tree View follows this. The Broader Concept(s) field doesn't check |

These checks run in Sanity Studio while a concept is open. Content written through Sanity's API isn't checked.

## Interoperability

### Data Portability

Taxonomy Manager is designed to help you create and manage SKOS compliant taxonomies in Sanity Studio, not to lock you in to a particular product or tool. Concepts and concept schemes you create in Taxonomy Manager remain part of your Sanity content collection until you remove them — even if you uninstall the Taxonomy Manager plugin.

To continue using concepts and schemes in the absence of the plugin, recreate the `skosConcept` and `skosConceptScheme` document types in your Studio configuration. Note that tree views, governance tools, and the plugin's input components and filters would no longer be available.

### Getting Data In and Out

There's no built-in import or export. Your taxonomy is stored as Sanity documents, with fields named after the SKOS terms they hold, and Sanity's [query](https://www.sanity.io/docs/groq) and [import](https://www.sanity.io/docs/content-lake/importing-data) tools work with it as they do with any content. Producing RDF from it takes a script of your own.

## Display Limitations

- The Tree View shows six levels: a top concept and five below it. Deeper concepts are stored, but not shown.
- Concept schemes with over 300 terms may lead to slow tree view and stats displays.
- There's no way to mark a concept as retired, or to point to its replacement.

## Related Standards

[ANSI/NISO Z39.19](https://www.niso.org/publications/ansiniso-z3919-2005-r2010) and ISO 25964 give guidance on building controlled vocabularies, rather than a format for them. Much of it is about judgment, such as how to phrase a term, and no tool can check that for you.

Taxonomy Manager gives you the structures they call for most: preferred and non-preferred terms, broader, narrower, and related terms, multiple broader terms, scope notes, and history notes. Unpublished drafts in Sanity can serve as candidate terms. The Stats view shows how often each term is used.

## Feature Roadmap

Iteration and improvement of Sanity Taxonomy Manager is ongoing. Future feature ideas include:

- Export to a spreadsheet, JSON-LD, and Turtle
- Import from a spreadsheet and from RDF

Something you'd like to see that's not yet on this list? [Start a discussion](https://github.com/andybywire/sanity-plugin-taxonomy-manager/discussions).
