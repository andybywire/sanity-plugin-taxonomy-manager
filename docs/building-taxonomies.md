# Building Taxonomies

## Creating Concept Schemes

[SKOS Concept Schemes](https://www.w3.org/TR/skos-reference/#schemes) allow you to group individual concepts (sometimes referred to as terms) together as individual taxonomies, thesauri, or classification schemes. While concepts can be created and used as standalone entities, concept schemes offer a convenient way to namespace and describe terms and relationships designed for specific purposes.

![adding a concept scheme](_images/addConceptScheme.png)

When you add a new concept scheme, Taxonomy Manager will prompt to you add a name and description, and will then prompt you to start adding concepts. If you have not set a default `baseUri`, the scheme will be created with the most recently used base URI. If you have not yet created any other concepts or schemes, you will need to enter a base URI in the editor tab before you can publish the scheme.

## Adding Concepts

You can create SKOS Concepts via Sanity Studio's New Document buttons, or from within a SKOS Concept Scheme. Creating concepts within a scheme automatically adds concepts to the scheme in question, and creates hierarchical relationships between terms based on where in the tree view they are added.

### Top Concepts
Top Concepts are, by convention, used to signify the topmost concepts in the hierarchical relations for that scheme.  

![adding a top concept to a scheme](_images/addTopConcept.png)

### Concepts
Concepts are the fundamental elements of a SKOS vocabulary. Concepts are the ideas, meanings, or (categories of) objects and events which underlie your knowledge organization systems. Concepts are distinct from the labels used to refer to them. This distinction is important because it is what allows you to change and iterate the details of labels based on performance or user expectations, and to localize concepts with labels in different languages without changing the meaning or semantics of your scheme.  

![adding a child concept to a scheme](_images/addConcept.png)

All fields _except_ Preferred Label and Base IRI are optional, and are to be used as best fits the needs of your information modeling task. All Concept fields map to elements of the machine readable data model described in the [W3C SKOS Recommendation](https://www.w3.org/TR/skos-reference/).

## Governance Tools

A taxonomy is not a static artifact. To remain effective, project teams must be periodically review and updated their taxonomies as part of a deliberate governance process. Governance activities include revising, removing, combining, and adding terms as necessary. 

Taxonomy Manager's "Stats" view shows the real-time use of terms in document indexing. This view can help you identify overloaded concepts that might benefit from subcategorization, and infrequently or never used concepts that could be candidates for removal or recast as alternate labels.

![view of topic use statistics for a given concept scheme](_images/statsView.png)

Functionality for adding new and existing terms at specific locations in the hierarchy and for removing concepts from the scheme are available from the Tree View pane. Tree View also affords drag-and-drop editing for moving terms to new locations within the hierarchy.
