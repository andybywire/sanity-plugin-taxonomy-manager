# Creating Taxonomies


## Concept Schemes

[SKOS Concept Schemes](https://www.w3.org/TR/skos-reference/#schemes) allow you to group individual concepts (sometimes referred to as terms) together as individual taxonomies, thesauri, or classification schemes. While concepts can be created and used as standalone entities, concept schemes offer a convenient way to namespace and describe terms and relationships designed for specific purposes, such as particular form fields in your Sanity documents. 

![adding a concept scheme](_images/addConceptScheme.png)

When you add a new concept scheme, Taxonomy Manager will prompt you to add a name and description, and will then prompt you to start adding concepts. If you have not set a default `baseUri`, the scheme will be created with the most recently used base URI. If you have not yet created any other concepts or schemes, you will need to enter a base URI in the editor tab before you can publish the scheme.

Not sure how to organize your terms? An AI agent can help you [plan a taxonomy](/autotag-prompts?id=plan-a-taxonomy) from the content you already have.

## Adding Top Concepts

Top Concepts are, by convention, used to signify the topmost concepts in the hierarchical relations for that scheme. Use the **⊕ Top Concept** button in the Tree View pane to create a new top concept and automatically add it to the scheme.

![adding a top concept to a scheme](_images/addTopConcept.png)

You can promote a concept with no broader concept relationships to a top concept from the **•••** menu to the right of the concept. Top concepts can likewise be demoted to standard concepts from the concept's **•••** menu.

![demoting a top concept to a standard concept](_images/demoteTopConcept.png)

## Adding Concepts

Concepts are the fundamental elements of a SKOS vocabulary. Concepts are the ideas, meanings, or (categories of) objects and events which underlie your knowledge organization systems. 

Concepts are distinct from the labels used to refer to them. This distinction allows you to change and iterate the details of labels based on performance or user expectations without changing the underlying idea of what the concept represents. It also allows you to localize concepts with labels in different languages without changing the meaning or semantics of your scheme.  

Use the **⊕ Concept** button in the Tree View pane to create a new concept and automatically add it to the scheme. Existing concepts can be added from the **•••** menu.

![adding a concept to a scheme](_images/addConcept.png)

Add child concepts to concepts already in the concept hierarchy with the add new child concept and add existing child concept buttons to the right of an existing concept. 

![adding a child concept to a scheme](_images/addChildConcept.png)

All fields _except_ Preferred Label and Base IRI are optional, and are to be used as best fits the needs of your information modeling task. All Concept fields map to elements of the machine readable data model described in the [W3C SKOS Recommendation](https://www.w3.org/TR/skos-reference/).

## Writing Concepts

Labels are what people see first, but the rest of a concept is what keeps a vocabulary consistent as more people use it. Write each part for the person who has to decide whether a concept fits.

- **Preferred Label:** Name one thing, in the words your audience uses. Choose "Hiking," with "Walking" as an alternate label, over "Hiking and Walking."
- **Definition:** Say what kind of thing the concept is, and what sets it apart: "Hiking is travel on foot along trails and through open country, in which the walk itself is the reason to go." In a flat vocabulary, there's no broader concept to supply that context, so the definition has to.
- **Example:** Show the concept in use, with a few sentences that could have come from your own content. Someone reading only the example should be able to tell which concept it belongs to.
- **Scope Note:** Give people directions: what's included, what isn't, and which concept to use instead. "Includes day walks and long-distance trails, but not a stroll around a town."
- **Alternate and Hidden Labels:** Add the other names people use for the concept. Alternate labels can be displayed. Hidden labels are for misspellings and shorthand that should be found, but never shown.

Your first version doesn't have to be perfect. Give each concept a definition and an example, try the vocabulary on real content, and improve the concepts that cause trouble.

If you plan to use AutoTag, the definition and the example have specific jobs to do. See [Prepare Concepts](/setting-up-autotag?id=prepare-concepts).

## Mapping Properties

Mapping properties record how your concepts relate to concepts in other vocabularies, such as MeSH, the Library of Congress Subject Headings, or Wikidata. They let other systems recognize what your terms mean, and let you combine your content with content that's indexed elsewhere.

To show the mapping fields on every concept, set `optionalFields: {mapping: true}` in your [plugin options](/getting-started?id=optionalfields). They're in a collapsed group called Mapping Properties.

#### Choosing a Property

Each field describes the _outside_ concept, compared with yours.

| Field | Use it when the outside concept | Your concept | Outside concept |
| --- | --- | --- | --- |
| **Exact Matches** (`skos:exactMatch`) | Means the same thing, and either could be used in place of the other | Asthma | Asthma |
| **Close Matches** (`skos:closeMatch`) | Means nearly the same thing, and could stand in for yours for some purposes | Rehabilitation | Medical Rehabilitation |
| **Broader Matches** (`skos:broadMatch`) | Is broader than yours | Childhood Asthma | Asthma |
| **Narrower Matches** (`skos:narrowMatch`) | Is narrower than yours | Asthma | Childhood Asthma |
| **Related Matches** (`skos:relatedMatch`) | Is associated with yours, but isn't broader, narrower, or the same | Preventing Falls | Accidental Falls |

A concept can have several matches, and can use more than one of the fields. If your concept covers two ideas that another vocabulary keeps apart, for example, each of those is a narrower match.

Be sparing with exact matches. SKOS treats them as transitive, so if two concepts are both exact matches for a third, they're taken to be exact matches for each other.

#### Finding a Concept's URI

Enter the URI that the other vocabulary uses to _identify_ the concept. This isn't always the address of its web page.

| Vocabulary | URI | Not |
| --- | --- | --- |
| Wikidata | `http://www.wikidata.org/entity/Q5` | `https://www.wikidata.org/wiki/Q5` |
| MeSH | `http://id.nlm.nih.gov/mesh/D020246` | `https://meshb.nlm.nih.gov/record/ui?ui=D020246` |
| Library of Congress | `http://id.loc.gov/authorities/subjects/sh85083022` | `https://id.loc.gov/authorities/subjects/sh85083022.html` |

Copy it exactly, including whether it starts with `http` or `https`. To other systems, those are two different URIs.


## Checking a Taxonomy

It's much easier to change a vocabulary before it's been used to tag a few hundred documents. Look for these problems first:

- **Concepts that are easy to confuse.** For each pair, write down what makes them different, in a sentence. If you can't, consider combining them, and keep the second name as an alternate label.
- **Directions that only go one way.** If the scope note for Waste Reduction sends litter on trails to Trail Care, make sure that Trail Care mentions litter.
- **Directions that could be read two ways.** "Use Sacred Places" tells people to choose it instead. If both concepts can apply, say "use Sacred Places as well."
- **Cases at the edge.** Think of a few documents that nearly fit a concept, and decide whether they do. If the answer isn't clear from the definition or the scope note, add it.

Then ask someone who didn't work on the vocabulary to tag about 20 documents, using only what you've written. Pay the most attention to where they hesitate. Those are the concepts that will cause trouble for your authors, and for AutoTag.

To see whether your audience can find things where you've put them, you'll need to ask them. Card sorting and tree testing are good ways to do that.

## Governance Tools

A taxonomy is not a static artifact. To remain effective, project teams must periodically review and update their taxonomies as part of a deliberate governance process. Governance activities include revising, removing, combining, and adding terms as necessary. 

Taxonomy Manager's "Stats" view shows the real-time use of terms in document indexing. This view can help you identify overloaded concepts that might benefit from subcategorization, and infrequently or never used concepts that could be candidates for removal or recast as alternate labels.

![view of topic use statistics for a given concept scheme](_images/statsView.png)

Functionality for adding new and existing terms at specific locations in the hierarchy and for removing concepts from the scheme are available from the Tree View pane. Tree View also affords drag-and-drop editing for moving terms to new locations within the hierarchy.

## Taxonomy Import

Sanity offers a CLI and several client libraries for [importing content data](https://www.sanity.io/docs/content-lake/importing-data) into the Studio. Taxonomy Manager doesn't have an import tool of its own yet. Concepts and concept schemes are ordinary Sanity documents, so any of these methods can create them.

With a scheme and its concepts in place, go to [Configuring Fields](/configuring-fields) to make those terms available to authors in your document schemas.
