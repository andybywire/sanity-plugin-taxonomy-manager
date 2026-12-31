# AutoTag Setup

<p class='large'>AutoTag matches taxonomy terms to documents with configured fields using Sanity's <a href="https://www.sanity.io/docs/content-lake/dataset-embeddings">dataset embeddings</a>, which are available on every Sanity plan.</p>

AutoTag can be used from a concept scheme to tag a set of documents, or from the Taxonomy Manager input component to recommend tags for a specific document.

To use AutoTag, you'll need:

- **A concept scheme with published concepts.** AutoTag only matches published concepts.
- **Studio users who can publish.** AutoTag saves its scores in your dataset as they're made. By default, Sanity's Contributor role can only write drafts, so contributors can see matches and add tags to drafts, but AutoTag's scores and document pins or blocks will not be saved.

> [!NOTE]
> Matching uses Sanity's semantic search, which has a monthly quota for your organization and is billed past it. AutoTag shows what a search will cost before you run it.

## Enable AutoTag

AutoTag is off until you turn it on. First, enable AutoTag for the plugin:

```js
// sanity.config.ts
taxonomyManager({
  autoTag: true,
})
```

Then enable it for each field you want to tag, in the field's [`schemeFilter`](/configuring-fields?id=schemefilter) or [`branchFilter`](/configuring-fields?id=branchfilter):

```js
// schemaTypes/article.ts
defineField({
  name: 'topics',
  title: 'Topics',
  type: 'array',
  validation: (rule) => rule.max(5),
  of: [
    {
      type: 'reference',
      to: {type: 'skosConcept'},
      options: {
        filter: schemeFilter({schemeId: 'cf76c1', autoTag: true}),
        disableNew: true,
      },
    },
  ],
  components: {field: ArrayHierarchyInput},
}),
```

- The field can be a reference or an array of references, at the top level of a document type. Fields nested inside objects aren't supported yet.
- Use a [hierarchy field component](/configuring-fields?id=field-components) if you want matches to show in the document. Tagging from a concept scheme works without one.
- AutoTag respects `rule.max()`. Without it, the maximum you set for the scheme applies.

## Set a Projection

A projection tells Sanity which text to embed for each document. Projections affect AutoTag's results more than any other setting. Without a projection, Sanity embeds whole documents (including tags) and matches are weaker.

This command turns embeddings on and sets the projection. Run it from your Studio's folder, with your own dataset, document types, and field names:

```bash
sanity datasets embeddings enable production --wait --projection='{
  _type == "skosConcept" => { prefLabel, definition, example },
  _type == "article" => { title, summary, body },
  _type == "product" => { title, description }
}'
```

- **Include your concepts**, with the three fields shown. Leave out scope notes, which often say what a concept isn't.
- **Include every document type AutoTag tags.** Sanity doesn't embed a type the projection leaves out, so AutoTag can't match it.
- **Put the most topically salient text first**, such as a title and a summary. Sanity embeds only the start of very long documents.
- **Leave out the fields AutoTag tags.** Otherwise every new tag counts as an edit, and a document's own tags influence its matches.

> [!WARNING]
> `enable` replaces any projection your dataset already has. If you use embeddings for something else, run `sanity datasets embeddings status production` first, and keep the types and fields it needs.

Embedding is free, and takes a few minutes for a larger dataset. With `--wait`, the command returns once it's done.

## Prepare Concepts

AutoTag matches a concept's preferred label, definition, and example to the document fields you specify in the projection. A label alone will still match documents, but with a lower level of accuracy than including all three concept fields.

- **The definition tells concepts apart.** Definitions explain what kind of thing the concept is and what sets it apart from its neighbors: "A dating method that counts the growth rings in wood." When several concepts could match a document, the definition helps AutoTag choose between them.
- **The example finds the content.** Examples demonstrate what the content "looks like." Good examples are a few sentences that could have come from a document about the concept, in the words authors use: "The lab matched the narrow rings in the roof beam to a known run of dry summers. The outermost ring, just under the bark, showed that the oak was felled in the winter of 1482."

An example that only restates the definition, such as "Tree-ring dating is an example of a dating method," gives AutoTag nothing new to match. Read a few of the documents you want tagged before you write an example. Use those documents' terms, but don't copy their sentences. Include information that makes the concept unique. Examples that include details any of your documents might mention are more likely to match all of them.

A few more things help:

- **Keep the three fields under about 2,500 characters in all.** Text past that isn't read.
- **Write scope notes for people.** AutoTag doesn't match on them, so say whatever helps human indexers choose the right concept.
- **Publish your changes.** AutoTag uses the _published_ version of a concept, not the draft.

A coding agent can help you find concepts with gaps or clear mistakes. See [Agent Prompts](/autotag-prompts?id=prepare-concepts).

## Check Your Configuration

In the Taxonomy tool, open a concept scheme and choose the **AutoTag** tab. The **Configuration** panel lists what's required and what's recommended, and marks what's done. Hover an underlined item for the details.

![The Configuration panel, with its required and recommended steps](_images/autotagConfiguration.png)

To hand the rest to a coding agent, choose **Copy AutoTag configuration prompt**. It describes your scheme, what's already in place, and what's left to do.

When everything required is marked done, you're ready for a [first matching run](/tagging-with-autotag). Expect to do some tuning after it: [Improving AutoTag's Results](/improving-autotag-results) shows you how.

## Options

### autoTag

- Set in: `taxonomyManager()`
- Type: `boolean | object`
- Default: `false`

Pass `true` for the defaults, or an object to change them for every scheme:

```js
// sanity.config.ts
taxonomyManager({
  autoTag: {
    searchCap: 2000,
    rules: {topConcepts: 'always'},
  },
})
```

- **`searchCap`** (`number`) &mdash; the most searches one matching run may use. A run that needs more won't start. Default: `1000`.
- **`rules.topConcepts`** (`'leaves' | 'never' | 'always'`) &mdash; which top concepts can be used as tags. `'leaves'` allows only those with no narrower concepts, since the others usually just group terms. Default: `'leaves'`.
- **`rules.specificity`** (`'narrower-wins' | 'off'`) &mdash; whether a field can hold a concept beside its own broader concept. With `'narrower-wins'`, AutoTag keeps only the narrower one. Default: `'narrower-wins'`.
- **`rules.shortlistSize`** (`number`) &mdash; how many of the closest concepts a new or edited document is scored against when you refresh a scheme's matches. A higher number can find more matches, and uses more searches. Default: `15`.

### autoTag, for a field

- Set in: `schemeFilter()` or `branchFilter()`
- Type: `boolean | {contentFields: string[]}`
- Default: `false`

AutoTag reads a document's `title` and `body` when it looks for matches. If your main text is somewhere else, name those fields:

```js
schemeFilter({
  schemeId: 'cf76c1',
  autoTag: {contentFields: ['title', 'summary', 'content']},
})
```

Text and Portable Text fields both work.

## Upgrading

AutoTag replaces the plugin's earlier semantic recommendations, which have been removed. If your field components use the `semanticSearch` prop, take it out, then follow the steps above.
