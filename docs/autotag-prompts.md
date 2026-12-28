# Prompts for AutoTag

<p class='large'>Copy one of these into your coding agent to get help planning a taxonomy, preparing its concepts, improving your results, or finding the words people search with.</p>

Replace anything in [brackets] before you send a prompt. Each one asks the agent to check with you before it changes your content or uses semantic searches, which are billed past your quota.

An agent can read your content and draft quickly, but it doesn't know what your organization calls things, what your audience looks for, or what's coming next. Plan to review what it suggests with people who do.

To set up AutoTag for a concept scheme, use the **Copy AutoTag configuration prompt** button in the scheme's **Configuration** panel instead. It fills in what's already done for that scheme, and what's left.

## Plan a Taxonomy

Use this before you create a concept scheme, or when you're not sure that one vocabulary can do everything you need.

```text
Help me plan a taxonomy for my Sanity content. I use sanity-plugin-taxonomy-manager, which stores
SKOS concept schemes and concepts.

What I want it to do: [recommend related content / help people navigate / filter a collection /
improve search / give context to AI tools]. The most important one is [outcome].
The document types it's for: [types].

First, ask me up to five questions about our audience, the terms we already use, and who will look
after the taxonomy. Then:

1. Read at least 20 published documents, covering every type. Don't propose anything until you have.
2. List the questions these documents answer, such as what they're about, who they're for, and what
   need they meet. For each question, estimate the share of documents that have an answer.
3. Recommend a form that fits the outcome:
   - Related content: one specific vocabulary, with as many levels as the subject needs.
   - Navigation: two or three levels, in words our audience knows. The top of a larger vocabulary
     can do this job.
   - Filtering: a small, mostly flat vocabulary for each question that nearly every item answers.
   - Search: any size, with plenty of alternate and hidden labels.
   - AI tools: a clear definition and scope note for each concept, and explicit relationships.
   Split vocabularies by question, not by size.
4. Say which questions shouldn't be a taxonomy. Facts such as dates, prices, certifications, and
   audiences usually belong in a field of their own.
5. Draft the top two levels only, with a one-sentence definition for each concept and two or three
   documents it would apply to.

Show me the plan and wait for my comments. Tell me what you were unsure of, and where the content
didn't give you enough to go on. Don't create or change any documents.
```

## Prepare Your Concepts

Use this before a first matching run, to fill gaps and fix clear mistakes. It won't tell you which concepts will be tagged incorrectly, since that's hard to predict by reading. A first run shows you that, and the next prompt helps you act on it.

```text
Get the concepts in my "[scheme title]" concept scheme (schemeId "[schemeId]") ready for a first
AutoTag run. AutoTag is part of sanity-plugin-taxonomy-manager. It matches documents with each
concept's preferred label, definition, and example. It doesn't use scope notes or alternate labels.
The scheme is in the [dataset] dataset of Sanity project [projectId].

First, read about 20 published documents of the types I'll tag, [types], chosen at random. Then
suggest a change only where there's a clear fault:

- It has no definition or no example.
- The definition doesn't say what kind of thing the concept is.
- My documents show the concept in a common way that neither the definition nor the example mentions,
  even if the scope note does. Work it into the definition or the example. Leave the scope note as
  it is, and don't copy what it says the concept isn't, or which concept to use instead. AutoTag
  could match on those words.
- The example explains the concept, instead of sounding like content about it.

Leave every other concept alone, even if you could improve the wording. For each one you change, show
me the old text, the new text, and the fault. In an example, write two or three sentences that could
have come from a document about that concept. Use the terms my documents use, but don't copy their
sentences, and leave out details that most of my documents share.

Then list these separately, as questions for me and without suggesting new text:

- Pairs of concepts whose difference you can't explain in a sentence.
- Concepts about something that's absent, such as "fragrance-free". AutoTag looks for what a text is
  about, so these may work better as a separate field.
- Concepts that would fit nearly every document you read.

Don't change labels, and don't save anything until I approve it. Then save my approved changes as
drafts, so I can publish them. If a concept already has a draft, stop and ask me. Don't run any
semantic searches.
```

## Improve Your Results

Use this after a matching run. [Improving AutoTag's Results](/improving-autotag-results) covers the same steps, if you'd rather do it yourself.

```text
Help me improve AutoTag's results for my "[scheme title]" concept scheme (schemeId "[schemeId]").
AutoTag is part of sanity-plugin-taxonomy-manager.

Read this guide first: https://sanitytaxonomymanager.com/improving-autotag-results.md

What the tags are for: [purpose].
My current settings: [precision, which matches to use, min and max tag count, and the field's own
limit, if it has one].
The mistake that costs me more: [a wrong tag / a missing tag].
What I'm seeing: [for example, "Hiking" is on articles that aren't about hiking].

1. Ask me for about 20 documents I know well, with the tags AutoTag recommended for each and the
   tags I'd expect. You can't see the preview yourself, so work from what I give you.
2. Sort the mistakes by cause: the settings, a few concepts, how the fields are set up, or text that
   doesn't say what I'm tagging.
3. Start with the settings, since they're free to change. Tell me one change to make in the Tune
   panel, why, and what I'm likely to lose by making it. Wait for me to report back.
4. If the same concepts keep going wrong, suggest a new definition and example for no more than three
   at a time. Write about what only that concept has. If it already matches some documents correctly,
   keep the details they match on. Show me the old text beside the new, so I can go back to it.
5. After I refresh the matches, compare the same 20 documents. If a change made things worse, tell me
   to undo it.

A first run isn't the final result, and it isn't a failure either. Some tuning is normal. If the
documents don't say enough for AutoTag to work with, tell me that instead of rewriting concepts.

Refreshing matches uses semantic searches, which are billed past my quota. Tell me how many a change
will need: one for each edited concept, for every 199 documents. Don't edit any documents without
asking me first.
```

## Add the Words People Search With

Use this to improve your site's own search. AutoTag doesn't match on alternate or hidden labels, so adding them won't change your tags.

```text
Suggest alternate and hidden labels for my "[scheme title]" concept scheme (schemeId "[schemeId]"),
so that people can find content by the words they really use. I use sanity-plugin-taxonomy-manager.

Our audience is [audience]. [If you have search logs, say where they are.]

- Alternate labels (altLabel) are other names we'd be happy to display: synonyms, everyday or
  technical terms, and well-known abbreviations.
- Hidden labels (hiddenLabel) are for matching only, and are never displayed: common misspellings,
  shorthand, and looser words that people type when this is what they're after. "Sleep problems"
  isn't another name for Insomnia, but someone who searches for it would want to find it.

For each concept, suggest up to three of each, and only where they help. None is fine. Start with
the words someone new to the subject would try, and leave the misspellings for last. An alternate
label has to mean the same as the concept. An example of it, or something broader, isn't another
name for it, but it may make a good hidden label. Leave out words so general that they'd bring up
content on other subjects, such as "science" or "design." Don't suggest a label that's already in
use on another concept, and leave out variations that are only a plural or a capital letter. Keep
the labels that are already there.

Use our search logs or our own content as evidence where you can. Mark the labels that have some, and
say what it is. I'll treat the rest as your best guess.

Show me a table, and don't save anything until I approve it. Then save my approved changes as drafts,
so I can publish them.
```
