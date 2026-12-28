# Improving AutoTag's Results

<p class='large'>Expect to adjust AutoTag's default settings once you see how tags are applied to your content. An effective tagging strategy depends on your content, your concepts, and how you'll use the tags.</p>

Start first in the **Tune** section of the AutoTag pane. These settings allow you to adjust tag-matching parameters for the vocabulary as a whole. They cost no additional semantic searches to change, and nothing is tagged until you create drafts. 

If a single concept is consistently applied incorrectly, the concept itself may be the culprit. Find the causes and solutions to common concept description problems in the list below. 

The later sections cover problems that start somewhere else: in how your fields are set up, or in the content itself.

## Decide What Good Looks Like

There's no single best setting, because tags do different jobs. A tag that helps an editor find a missed topic might be out of place on a public page. Before you change anything, decide which of these is closest to what you need, and start from its settings.

| What you want | Settings to start from | What to expect |
| --- | --- | --- |
| A few tags you can rely on, with light review | Strong matches, and a max of 1 or 2 | A good share of fields will stay empty, often as many as a third |
| One good tag in every field | All matches, with a min and max of 1 | Secondary topics are left out |
| A shortlist for an editor to trim | All matches, with a min of 1 and a max of 3 or 4 | Editors will remove a good number of tags |
| The widest coverage | All matches, *Permissive* precision, and a max of about 4 | The most wrong tags, and the most review |

It also helps to decide which mistake costs you more: a wrong tag, or a missing one. Most settings trade one for the other.

## Tune in Small Steps

1. Click **Find matches** once. This is the only step that uses searches.
2. Open **Preview** for one field, and find about 20 documents you know well. Count the tags that are wrong, and the ones that are missing.
3. Change one setting. If too many tags are wrong, lower the max first, then try a stricter precision. Try Strong matches last, since it removes the most wrong tags but also leaves many fields empty. If too much is missing, go the other way.
4. Look at the same 20 documents again. When a change only trades one kind of mistake for the other, you've gone as far as settings can take you.
5. Tag a small batch and review it before you do the rest.

Each concept scheme keeps its own settings, so tune your vocabularies one at a time.

## One Concept Is on Everything

**How to tell:** In the **Tag** preview, the same concept keeps turning up on documents that aren't about it. If you've already published tags, its count in the **Stats** view is far above the others.

This is worth fixing early. A handful of concepts often cause a large share of the wrong tags, so they're the best place to start.

Read the concept as if you'd never seen your taxonomy, and look for one of these:

- **It has only a label.** "Migration" could mean people, birds, or databases. Add a definition and an example.
- **It's true of nearly everything you publish.** Most travel guides mention walking somewhere, so "travel on foot" fits them all. Say in the definition when it's the subject: "Trips planned around walking a route, from day hikes to long-distance trails." If you can't draw that line, the tag won't help your readers either, and you may not need it.
- **Its example is too general.** For a concept such as Nudes, an example about chalk, paper, and models could describe any drawing. Write about what only this concept has, and leave out details that any of your documents might mention. In a travel guide, that includes when to book and what the weather is like.
- **It's about something missing.** AutoTag looks for what a text is about, so it may match "Fragrance-Free" with products that talk about fragrance. Consider using a checkbox or a separate field for facts that represent clear, cut and dry categories like these. 

Publish the concept, then click **Refresh matches**. Editing one concept uses one search for every 199 documents in your collection. Preview the same documents again to see what changed. Most edits like these help, but some make things worse, so undo any that do. You may also find that another tag has taken the place of a wrong one. With All matches, AutoTag fills the field with its next-best match unless the min is 0.

If it's wrong on only a document or two, leave the concept as it is, and [block it](/tagging-with-autotag?id=pin-and-block) there.

## Too Many Tags Are Wrong

**How to tell:** The first tag on most documents is right, but the ones after it often aren't.

The first tag tends to be the best match by a clear margin. Each one after it is a little less certain, so a high max brings in weaker matches along with the useful ones.

- **The max is too high.** Lower it before you change anything else. It's the simplest setting to understand, and usually removes the most wrong tags for the fewest right ones lost.
- **Precision is too loose.** Try the next stricter level. The change is usually small, but it costs little.
- **A few concepts cause most of the trouble.** If the same names keep coming up, see [One Concept Is on Everything](#one-concept-is-on-everything).

Consider Strong matches if there are still too many. It leaves out everything below the bar that Precision sets, so it removes a lot of wrong tags at once. It works best where even the first tag is often wrong. Where the first tag is usually right, you'll lose many good tags along with the bad ones.

If Strong matches with a max of 1 or 2 leaves you with too little, see [Everything Is a Weak Match](#everything-is-a-weak-match).

## A Concept Is Never Used

**How to tell:** A concept has few tags or none in the **Stats** view, though you know of documents that should have it.

Start with the simple causes, since AutoTag leaves some concepts out on purpose:

- **It isn't published,** or its latest changes aren't. AutoTag only uses the published version. Publish it, then click **Refresh matches**.
- **It's a top concept with narrower concepts.** By default these group other terms, and aren't used as tags. A developer can change this with the [`topConcepts`](/setting-up-autotag?id=options) option.
- **The important part is in its scope note or alternate labels.** AutoTag doesn't match on either. Move what matters into the definition or the example.

If none of those apply, compare the concept with a few documents that should have it:

- **It leaves out how the topic shows up in your content.** A concept called Local Spending might describe hotels and guides, while your articles talk about buying from local makers. Name each of the main ways it appears.
- **Its example is set in a style your content never uses.** Rewrite it to sound like something you'd publish about this topic, and only this one. If some documents already match, keep the details they match on.
- **There may be nothing to match.** A concept with no content can point to a gap worth filling.

## Broad Concepts Are Missing

**How to tell:** Documents have specific tags, such as Heart Attack, but not the broader concept above them.

This is usually how it should work. AutoTag won't place a concept beside its own broader concept, because the narrower one already implies it. Broad concepts also tend to match less closely, since few documents are about a whole subject area.

- **To gather documents under a broad topic,** use the hierarchy. A page for Heart and Circulation can include everything tagged with its narrower concepts, so nobody has to apply both.
- **If a field really needs both,** a developer can turn this rule off with the [`specificity`](/setting-up-autotag?id=options) option.

## Secondary Topics Are Missing

**How to tell:** Most documents have one good tag, and nothing for the other subjects they cover.

When a document is mostly about one thing, that match can be so strong that everything else looks weak beside it.

- **The settings are too strict for a second tag.** Try All matches with *Permissive* precision, and check that the max leaves room. Expect several wrong tags for each right one, so this is best saved for fields you plan to review. In a small vocabulary, it may not change anything.
- **The topic only applies to a single section of a document.** Open the document and click **Find matches** in the tag field. Finding matches from the document reads the whole text section by section, so it can find a topic that searching from the AutoTag pane hides.
- **The topic is only mentioned.** AutoTag looks for what a text is about, so a passing reference may never match. Add these tags by hand, or consider a separate field if they matter to you.

## Two Concepts Get Mixed Up

**How to tell:** Documents about one concept are often tagged with another that's close to it in meaning.

Read the two definitions side by side. The definition is what tells similar concepts apart, so this is where to start.

- **The definitions don't say what's different.** Rewrite both so that each names what sets it apart from the other.
- **Their examples share the same terms.** Take the words that belong to one concept out of the other's example.
- **They may be the same idea.** If you can't explain the difference in a sentence, your authors probably can't either. Consider combining them, and keep the second name as an alternate label.

## Fields That Should Be Empty Have Tags

**How to tell:** Documents with nothing relevant to say still have one tag in the field, and it's usually wrong.

With All matches, the min tag count fills every field, even when the best match is a poor one.

- **Empty is sometimes the right answer.** Set the min to 0, or choose "Strong matches." Either one will also empty fields that should have a tag, and often more of those than the ones you meant to clear. This is worth doing when many of your fields should be empty. If it's only a few, it may be simpler to remove those tags in review.

## The Same Tag Is in Two Fields

**How to tell:** A document's main topic also appears in its field for related topics.

AutoTag fills each field on its own, and doesn't compare them. Whether this is a problem depends on what the fields are for. A main topic may well belong in a full list of topics, but not in a list of *other* topics.

- **If the fields ask different questions,** give each its own vocabulary, or its own branch with [`branchFilter`](/configuring-fields?id=branchfilter).
- **If they need the same vocabulary,** consider [blocking terms](/tagging-with-autotag?id=pin-and-block) from the duplicate field in review.

## One Type of Document Does Worse

**How to tell:** When you preview each document type on its own, one type has far more wrong or missing tags than the others.

All the types a scheme tags share one set of thresholds, so settings that suit your articles may not suit your staff profiles.

- **Look at what the text says.** A type that's mostly names, dates, and lists gives AutoTag little to work with. A sentence or two about the subject can help. It may also be the case that these document types are not a good match for AutoTag and should be tagged manually.
- **Tag the types separately,** if they seem to need different settings. In **Tag**, choose one type. Tune for it, create its drafts, and publish them before you start on the next. The improvement is likely to be small, so don't expect it to close a large gap.

## Everything Is a Weak Match

**How to tell:** The first tag is wrong about as often as it's right, whatever the settings.

This usually means that the text and the vocabulary are about different things.

- **The text doesn't say what you're tagging.** A museum record might describe who made a painting, and how, while the vocabulary asks what it shows. AutoTag only knows what's written. Add a short description of the subject, or tag from the images by hand.
- **AutoTag is reading the wrong text.** Check that your [projection](/setting-up-autotag?id=_2-set-a-projection) and [content fields](/setting-up-autotag?id=autotag-for-a-field) name the fields that hold your main text.
- **The concepts don't sound like your content.** Read five documents, then five of your examples. If they could have come from different organizations, rewrite the examples.
