# Tagging with AutoTag

<p class='large'>Use AutoTag from a concept scheme to tag a whole collection, or from a document to find the best terms for one field.</p>

Both ways use the same matches. AutoTag compares a document's text with each concept's label, definition, and example, and scores how well they fit. If you haven't turned it on yet, start with [Setting Up AutoTag](/setting-up-autotag).

## Tag from a Scheme

In the Taxonomy tool, open a concept scheme and choose the **AutoTag** tab. You'll work down through three panels: **Match**, **Tune**, and **Tag**.

<!-- IMAGE TO COME. Save it as docs/_images/autotagScheme.png and replace this block with:
![The AutoTag tab on a concept scheme, with the Match and Tune panels open](_images/autotagScheme.png) -->
<div class="image-placeholder"><strong>Screenshot: autotagScheme.png</strong><br>A scheme that’s already been matched. Show <strong>Match</strong> with its three tiles and <strong>Tune</strong> with the tag overview and chart. Close Configuration and Tag.</div>

### Match

**Match** scores your documents against the scheme's concepts. The first run covers everything, and also calibrates AutoTag: it learns what a strong match looks like for your content. Calibration works best with at least 20 documents.

Check the cost shown in the panel, then choose **Find matches**. You can work elsewhere in Studio while it runs, but keep the browser tab open until it finishes.

Finding matches doesn't change your documents.

### Tune

**Tune** decides which matches become tags. Changes show right away and cost nothing, so try a few settings before you tag.

- **Precision** sets how close a match must be to count as strong. *Rigorous* gives the fewest strong matches and *Permissive* the most.
- **Existing tags** can be re-evaluated, so a better match can replace a tag that isn't [pinned](#pin-and-block), or kept as they are.
- **Min** and **Max tag count** set how many tags a field should hold. A field's own `rule.max()` applies if it's lower.
- **Which matches to use:** strong matches, strong and good matches, or all matches. With all matches, a field that comes up short takes its next-best matches, up to the minimum.

Expect to adjust these once you've seen some results. [Improving AutoTag's Results](/improving-autotag-results) suggests settings to start from, and what to do about common problems.

### Tag

**Tag** puts the tags on your documents, as drafts for you to review.

1. Choose the document types and fields to tag. Choose **Preview** beside a field to see each document's recommended tags.
2. Under **Filter and sort**, choose a batch size. Smaller batches are easier to review.
3. Choose **Create draft documents**, or **Add documents to a release** if your project uses Content Releases.
4. Review the drafts or the release, and make any changes you'd like.
5. Publish. Drafts can be published together from the panel. A release is published from Studio's Releases tool.

<!-- IMAGE TO COME. Save it as docs/_images/autotagPreview.png and replace this block with:
![Previewing the recommended tags for each document](_images/autotagPreview.png) -->
<div class="image-placeholder"><strong>Screenshot: autotagPreview.png</strong><br>The <strong>Tag</strong> panel with one field’s <strong>Preview</strong> open, showing a few documents and their recommended tags, with Filter and sort and the “Create draft documents” button below.</div>

AutoTag checks again as it goes, so it won't undo what other people have done in the meantime:

- **Creating drafts** keeps any tags added since you opened the panel. It skips a field it can't add to, such as one that's now full, and tells you how many it skipped.
- **Adding documents to a release** starts from a document's draft if it has one, so its unpublished edits go into the release too. The panel tells you how many documents that affects. To keep those edits out, publish or discard them first.
- **Publishing** leaves a draft alone if someone has edited it, or if its published document has changed. Discard an out-of-date draft, then tag the document again.

Changed your mind? Before you publish, **Discard draft documents** removes AutoTag's tags and leaves other unpublished edits in place. For a release, **Clear staged documents** deletes the release and everything in it, including anything other people have added.

A scheme can have one batch waiting at a time. Publish or discard it to start the next.

### Keep Matches Current

The **Match** panel counts the documents and concepts that are new or edited since the last run. **Refresh matches** scores only what changed.

- **Refresh for new documents and concepts.** They have no matches until you do.
- **The cost is checked again when you refresh.** If someone else has already refreshed, it costs nothing. If it would cost more than you were shown, AutoTag tells you and waits.
- **Edits can often wait.** AutoTag goes on using an edited document's last scores. A corrected typo won't change its tags; a rewrite might.
- **Recalibrate only when AutoTag recommends it.** Recalibrating searches everything again, and can change a few borderline tags. AutoTag recommends it when the first run covered too few documents, or when Sanity's embedding model appears to have changed.

## Tag from a Document

In a field with AutoTag on, choose **Browse taxonomy tree**. Matches from the scheme's last run are already marked. For a new or edited document, the bar below the tree offers the next step and shows what it costs:

1. **Find matches** searches for concepts that fit the document's text as it stands, saved or not.
2. **Rank matches** scores the best of those to show how strong each one is. It's ready about a minute after your last edit, once Sanity has caught up with your changes. It needs the scheme's first run, so until then matches show without a strength.

If you haven't edited the document in the last minute, **Find matches** does both.

Select a concept to apply it, matched or not. AutoTag never applies one for you here.

<!-- IMAGE TO COME. Save it as docs/_images/autotagDocument.png and replace this block with:
![Matches marked in the hierarchy tree for one document](_images/autotagDocument.png) -->
<div class="image-placeholder"><strong>Screenshot: autotagDocument.png</strong><br>The tree dialog open from a document, after ranking. Show strong, good, and needs review labels, one applied tag, and the bar at the bottom.</div>

### What the Labels Mean

| Label | Meaning |
| --- | --- |
| **strong match** | One of the best matches for this document. |
| **good match** | A better than average match for this document. |
| **match** | Fits the document's text, but hasn't been ranked yet. |
| **needs review** | Worth a look. Either the two steps disagreed about it, or the concept has changed since the scheme's matches were last refreshed. |

A *needs review* label lasts until you search again or reload Studio.

### Pin and Block

Point to a row to pin or block its concept.

<!-- IMAGE TO COME. Save it as docs/_images/autotagPin.png and replace this block with:
![A pinned tag and a blocked concept in the hierarchy tree](_images/autotagPin.png) -->
<div class="image-placeholder"><strong>Screenshot: autotagPin.png</strong><br>A close crop of the tree dialog with one <strong>pinned</strong> tag and one <strong>blocked</strong> concept. Hover the pin so its tooltip shows.</div>

- **Pin** a tag you've applied, so AutoTag won't remove or replace it.
- **Block** a match you don't want, so AutoTag won't recommend it for that field again.

Each applies to one field on one document, wherever you use AutoTag, and is saved right away rather than with your draft. Removing a pinned tag also unpins it, and applying a blocked concept unblocks it.

## Weak or Missing Matches

These are the quick things to check. If the matches are there but the tags aren't what you'd choose, see [Improving AutoTag's Results](/improving-autotag-results).

- **Look at the concept first.** A clear definition and a typical example both help, and [each does a different job](/setting-up-autotag?id=_3-prepare-your-concepts):
  - If a concept misses documents it should match, rewrite its example to read more like them.
  - If AutoTag confuses it with a similar concept, sharpen both definitions to say what sets each apart.
- **Check that it's published.** AutoTag doesn't see draft concepts, or unpublished changes to published ones.
- **Check the document's text.** AutoTag reads the [content fields](/setting-up-autotag?id=autotag-for-a-field) you've set, `title` and `body` by default.
- **Check the projection.** It should include the document type and its main text, and leave out tag fields.
- **Wait a minute** after creating or editing a document or concept, then refresh.
- **Check that there's something to match.** Documents with no text are left out, and cost nothing. So are concepts with no label, definition, or example.
- **Some concepts aren't meant to match.** By default, a top concept with narrower concepts is never used as a tag. If you've added one by hand, AutoTag replaces it when a narrower concept fits. [Pin](#pin-and-block) it to keep it.
