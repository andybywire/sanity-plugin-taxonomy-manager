# Notes for Future Iteration

Guidance written for the user docs and taken out again, kept here so that it isn't lost. None of it is on the site's own pages.

## Choosing and planning a taxonomy

*Taken out of [Creating Taxonomies](../creating-taxonomies.md) on 2026-12-30. That page is about how to use Taxonomy Manager, and this
pushed the how-to a long way down. The main points are still in the "Plan a Taxonomy" prompt, in [Agent Prompts](../autotag-prompts.md). The
evidence behind it is in [`taxonomy-forms.md`](demo-packages/taxonomy-forms.md).*

### Choose a Form That Fits the Job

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

### One Vocabulary or Several?

Split by question, not by size. If two sets of terms answer different questions about the same item, such as its subject and its audience, keep them apart. If they answer the same question, such as its topic, keep them together, even when the list is long.

Many projects need more than one vocabulary form. A common arrangement is a detailed vocabulary for subjects, whose top levels also serve as navigation, and a few small ones for filtering.

### Plan Your Fields

Each question you want your tags to answer usually becomes a field in your documents, with a vocabulary behind it. Fields that ask for one clear thing, such as "What's the main topic?" or "Which step of a routine is this for?", are the easiest to fill in well. That's true for authors, and for [AutoTag](/setting-up-autotag).

Before you add a field, ask:

- **Would most documents have an answer?** If only a few would, the field will often be empty, or filled with something that doesn't quite fit. The concept may belong in a broader vocabulary instead.
- **Is it a subject, or a fact?** Prices, dates, certifications, and legal statuses have one correct value that someone needs to look up. Use a checkbox, a date, or a list of options for these.
- **Is it asking one question?** "What would I go for?" and "What's done responsibly here?" are two. Give each its own field.
- **Do the choices tell your content apart?** In a shop where nearly every product is vegan, a "Vegan" tag doesn't help anyone choose.

Then decide how many tags an author would really want to add, and set that limit with `rule.max()`. A field that holds everything a document mentions is less useful than one that holds what it's about.

[Configuring Fields](/configuring-fields) shows how to connect a field to a concept scheme, or to one branch of it. If you work with a coding agent, there's a [prompt for planning a taxonomy](/autotag-prompts?id=plan-a-taxonomy) that starts by reading your content.
