# Health Topics: rules for hidden labels, related concepts and MeSH links

*Accepted by Andy on 2026-12-27 with the Heart and Circulation branch, the first drafted. Claude drafts each branch by
these, and Andy edits it. The columns are in [`demo/tools/taxonomy.ts`](../../../demo/tools/taxonomy.ts).*

## Hidden labels

- **What people type and you wouldn't display:** common misspellings, shorthand, words run together or split.
- **Three at most, and none is fine.** Not one for every concept.
- **A shorter or looser phrase is allowed** when people type it and mean this concept: "cholestrol," "clogged arteries."
- **Brand names belong here,** such as Tylenol for Acetaminophen. People type them, and the vocabulary never displays them.
  A site that explains its search shouldn't print the hidden label it matched.
- **Not a phrase found inside another common one.** "High blood" would answer a search for "high blood sugar."
- **Variants in capitals or plurals alone are left out.** Search has to handle those.
- **Other word forms are allowed** when people search with them: "dizzy," "coughing," "constipated."
- **Evidence first.** Wikipedia's redirects show which misspellings are real. Say which ones are judgment.
- A term fit to display is suggested as an alternate label, and added only when Andy says so.

## Related concepts

- **A main test, treatment, symptom or everyday step** a reader would go to next.
- **Three at most for a condition.** A symptom, test or treatment may collect more, since many conditions share it.
- **On the broader concept** when the link holds for everything beneath it, and not repeated below.
- **Not what the hierarchy says already.** Two concepts in one branch may still be related when one leads to the other,
  as Atrial Fibrillation does to Stroke, or when people confuse them and our scope notes point from one to the other, as
  with Irritable Bowel Syndrome and Inflammatory Bowel Disease.
- **Name a pair once,** on either concept. The build writes it on both.

## MeSH links

- **Our definition and MeSH's scope note have to mean the same thing.** A shared name isn't enough.
- **Exact matches only.** `closeMatch` and `broadMatch` are planned for a later release of the plugin (Andy).
- **Look at what sits beneath the MeSH term too.** Hematologic Tests lists Blood Tests as another name, but leaves out blood
  chemistry, such as the A1C test.
- **Broader, narrower or only similar: leave it blank** and record why. MeSH lists "Deep Vein Thrombosis" under Venous
  Thrombosis, which covers a clot in any vein, so ours has no link.
- **A wider scope note alone doesn't rule out a match** when the name and ordinary use are the same: MeSH's Coronary
  Artery Disease also counts causes other than plaque.
- **When our label and definition point to different descriptors, the definition decides if an alternate label agrees**
  (Andy). High Cholesterol, defined as excess fats in the blood and also called Hyperlipidemia, is Hyperlipidemias. With
  no alternate label to back it, leave it blank.
- **Descriptors only,** each fetched, never written from memory.

## Library of Congress links

The university vocabulary follows these rules, with [its own differences](../../../demo/packages/university/README.md).
Its headings need one more check than MeSH's: **read a heading's variants and narrower terms, since many have no scope
note.** Environmental Engineering has no note, but its narrower terms include greenhouses, life support systems and work
environments, so ours has no link. "Participatory research" is a variant of Participant Observation there, which is
another method.
