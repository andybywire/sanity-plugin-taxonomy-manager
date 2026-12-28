# Creating Taxonomies

## Choose a Form That Fits the Job

There's no ideal size or shape for a taxonomy. What works depends on what you want it to do, and a form that's right for one job can get in the way of another. Start with the outcome that matters most to you, and let that decide how large, deep, and detailed your vocabulary should be.

| What you want | What tends to work | Where to put your effort |
| --- | --- | --- |
| **Recommend related content** | One specific vocabulary, with as many levels as the subject needs | Concepts narrow enough that sharing one means something |
| **Help people navigate** | A small vocabulary of two or three levels | Labels your audience recognizes, and groups that don't overlap |
| **Filter a collection** | Several small, mostly flat vocabularies, each answering one question | Values that nearly every item has |
| **Improve search** | Any size, with plenty of alternate and hidden labels | The words people really type |
| **Give context to AI tools** | Clear definitions and scope notes, with relationships spelled out | Saying what each concept means, and what it doesn't |

**Recommending related content** calls for detail. Two articles that share "Health" have little in common. Two that share "Gestational Diabetes" almost certainly do. The hierarchy matters as much as the detail: it connects an article on Gestational Diabetes with one on Type 2 Diabetes, even though they share no tag.

**Navigation** calls for restraint. Each extra level is another choice someone has to get right, and a very long list is hard to read. If your vocabulary is large and already matches users' mental models, you don't need a second one for navigation. Show its top level or two, and roll up nested categories under their parent terms.

**Filtering** works when each filter asks a different question such as "What is it for?" and "What is it made from?" Give each question its own vocabulary, even if it only has ten terms. Combined into one, the strongest subject tends to crowd out the rest. If a question applies to only some of your content, it may not make a good filter.

**Search** depends less on size than on names. People may rarely type your preferred label. Alternate labels cover the other terms they use, and hidden labels catch misspellings and shorthand you wouldn't want to display. The hierarchy helps a broad search, such as "heart disease," find articles about specific conditions.

**AI tools** can only use what you've written down. A bare list of labels leaves a model to guess what you mean by each one. Definitions, scope notes, and explicit relationships defined by broader terms make your meaning explicit. Stable identifiers let other systems refer to the same concept.

## One Vocabulary or Several?

Split by question, not by size. If two sets of terms answer different questions about the same item, such as its subject and its audience, keep them apart. If they answer the same question, such as its topic, keep them together, even when the list is long.

Many projects need more than one vocabulary form. A common arrangement is a detailed vocabulary for subjects, whose top levels also serve as navigation, and a few small ones for filtering.

## Plan Your Fields

Each question you want your tags to answer usually becomes a field in your documents, with a vocabulary behind it. Fields that ask for one clear thing, such as "What's the main topic?" or "Which step of a routine is this for?", are the easiest to fill in well. That's true for authors, and for [AutoTag](/setting-up-autotag).

Before you add a field, ask:

- **Would most documents have an answer?** If only a few would, the field will often be empty, or filled with something that doesn't quite fit. The concept may belong in a broader vocabulary instead.
- **Is it a subject, or a fact?** Prices, dates, certifications, and legal statuses have one correct value that someone needs to look up. Use a checkbox, a date, or a list of options for these.
- **Is it asking one question?** "What would I go for?" and "What's done responsibly here?" are two. Give each its own field.
- **Do the choices tell your content apart?** In a shop where nearly every product is vegan, a "Vegan" tag doesn't help anyone choose.

Then decide how many tags an author would really want to add, and set that limit with `rule.max()`. A field that holds everything a document mentions is less useful than one that holds what it's about.

[Configuring Fields](/configuring-fields) shows how to connect a field to a concept scheme, or to one branch of it. If you work with a coding agent, there's a [prompt for planning a taxonomy](/autotag-prompts?id=plan-a-taxonomy) that starts by reading your content.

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

## Writing Concepts

Labels are what people see first, but the rest of a concept is what keeps a vocabulary consistent as more people use it. Write each part for the person who has to decide whether a concept fits.

- **Preferred Label:** Name one thing, in the words your audience uses. Choose "Hiking," with "Walking" as an alternate label, over "Hiking and Walking."
- **Definition:** Say what kind of thing the concept is, and what sets it apart: "Hiking is travel on foot along trails and through open country, in which the walk itself is the reason to go." In a flat vocabulary, there's no broader concept to supply that context, so the definition has to.
- **Example:** Show the concept in use, with a few sentences that could have come from your own content. Someone reading only the example should be able to tell which concept it belongs to.
- **Scope Note:** Give people directions: what's included, what isn't, and which concept to use instead. "Includes day walks and long-distance trails, but not a stroll around a town."
- **Alternate and Hidden Labels:** Add the other names people use for the concept. Alternate labels can be displayed. Hidden labels are for misspellings and shorthand that should be found, but never shown.

Your first version doesn't have to be perfect. Give each concept a definition and an example, try the vocabulary on real content, and improve the concepts that cause trouble.

If you plan to use AutoTag, the definition and the example have specific jobs to do. See [Prepare Your Concepts](/setting-up-autotag?id=_3-prepare-your-concepts).

## Top Concepts

Top Concepts are, by convention, used to signify the topmost concepts in the hierarchical relations for that scheme. Use the **⊕ Top Concept** button in the Tree View pane to create a new top concept and automatically add it to the scheme.

![adding a top concept to a scheme](_images/addTopConcept.png)

You can promote a concept with no broader concept relationships to a top concept from the **•••** menu to the right of the concept. Top concepts can likewise be demoted to standard concepts from the concept's **•••** menu.

![demoting a top concept to a standard concept](_images/demoteTopConcept.png)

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

Sanity offers a CLI and several client libraries for [importing content data](https://www.sanity.io/docs/content-lake/importing-data) into the Studio. There is also an [Import Taxonomy Terms](https://www.sanity.io/recipes/import-taxonomy-terms-b46af03f) script available on Sanity Exchange for importing SKOS formatted taxonomies directly into Taxonomy Manager. The import tool assumes your taxonomy is formatted using the provided [Google Sheets template](https://docs.google.com/spreadsheets/d/1eWaO_8pOdC7QwN4umnRnniEVFECMUc1b42FA3Ea7D0c/edit?gid=1890562484#gid=1890562484). Please see the [script documentation on Sanity Exchange](https://www.sanity.io/recipes/import-taxonomy-terms-b46af03f) for details.

With a scheme and its concepts in place, go to [Configuring Fields](/configuring-fields) to make those terms available to authors in your document schemas.
