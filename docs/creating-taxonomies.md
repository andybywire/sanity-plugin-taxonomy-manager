# Creating Taxonomies

## Concept Schemes

[SKOS Concept Schemes](https://www.w3.org/TR/skos-reference/#schemes) allow you to group individual concepts (sometimes referred to as terms) together as individual taxonomies, thesauri, or classification schemes. While concepts can be created and used as standalone entities, concept schemes offer a convenient way to namespace and describe terms and relationships designed for specific purposes, such as particular form fields in your Sanity documents. 

![adding a concept scheme](_images/addConceptScheme.png)

When you add a new concept scheme, Taxonomy Manager will prompt you to add a name and description, and will then prompt you to start adding concepts. If you have not set a default `baseUri`, the scheme will be created with the most recently used base URI. If you have not yet created any other concepts or schemes, you will need to enter a base URI in the editor tab before you can publish the scheme.

## Adding Concepts

Concepts are the fundamental elements of a SKOS vocabulary. Concepts are the ideas, meanings, or (categories of) objects and events which underlie your knowledge organization systems. 

Concepts are distinct from the labels used to refer to them. This distinction allows you to change and iterate the details of labels based on performance or user expectations without changing the underlying idea of what the concept represents. It also allows you to localize concepts with labels in different languages without changing the meaning or semantics of your scheme.  

Use the **⊕ Concept** button in the Tree View pane to create a new concept and automatically add it to the scheme. Existing concepts can be added from the **•••** menu.

![adding a concept to a scheme](_images/addConcept.png)

Add child concepts to concepts already in the concept hierarchy with the add new child concept and add existing child concept buttons to the right of an existing concept. 

![adding a child concept to a scheme](_images/addChildConcept.png)

All fields _except_ Preferred Label and Base IRI are optional, and are to be used as best fits the needs of your information modeling task. All Concept fields map to elements of the machine readable data model described in the [W3C SKOS Recommendation](https://www.w3.org/TR/skos-reference/).

## Top Concepts

Top Concepts are, by convention, used to signify the topmost concepts in the hierarchical relations for that scheme. Use the **⊕ Top Concept** button in the Tree View pane to create a new top concept and automatically add it to the scheme.

![adding a top concept to a scheme](_images/addTopConcept.png)

You can promote a concept with no broader concept relationships to a top concept from the **•••** menu to the right of the concept. Top concepts can likewise be demoted to standard concepts from the concept's **•••** menu.

![demoting a top concept to a standard concept](_images/demoteTopConcept.png)

## Governance Tools

A taxonomy is not a static artifact. To remain effective, project teams must periodically review and update their taxonomies as part of a deliberate governance process. Governance activities include revising, removing, combining, and adding terms as necessary. 

Taxonomy Manager's "Stats" view shows the real-time use of terms in document indexing. This view can help you identify overloaded concepts that might benefit from subcategorization, and infrequently or never used concepts that could be candidates for removal or recast as alternate labels.

![view of topic use statistics for a given concept scheme](_images/statsView.png)

Functionality for adding new and existing terms at specific locations in the hierarchy and for removing concepts from the scheme are available from the Tree View pane. Tree View also affords drag-and-drop editing for moving terms to new locations within the hierarchy.

## Taxonomy Import

Sanity offers a CLI and several client libraries for [importing content data](https://www.sanity.io/docs/content-lake/importing-data) into the Studio. There is also an [Import Taxonomy Terms](https://www.sanity.io/recipes/import-taxonomy-terms-b46af03f) script available on Sanity Exchange for importing SKOS formatted taxonomies directly into Taxonomy Manager. The import tool assumes your taxonomy is formatted using the provided [Google Sheets template](https://docs.google.com/spreadsheets/d/1eWaO_8pOdC7QwN4umnRnniEVFECMUc1b42FA3Ea7D0c/edit?gid=1890562484#gid=1890562484). Please see the [script documentation on Sanity Exchange](https://www.sanity.io/recipes/import-taxonomy-terms-b46af03f) for details.

With a scheme and its concepts in place, go to [Configuring Fields](/configuring-fields) to make those terms available to authors in your document schemas.
