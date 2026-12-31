# ADR 0007 — The hierarchy input: selection, the form's patch channel, one implementation

**Status:** accepted. Ships backlog item 2 (*multi-tag + in-tree display of applied tags*) as
[#161](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/161), with
[#162](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/162) and
[#163](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/163) in the same
release. Extends [ADR 0001](0001-pure-core-data-port.md), and retires the "third mutation site"
it recorded in `ArrayHierarchyInput.handleAction`.

## Context

The tree browser behind `ReferenceHierarchyInput` and `ArrayHierarchyInput` could only add. It
did not show which terms a field already held, offered no way to take one out, and answered a
repeat click on an array with a "Taxonomy Term Not Added" warning. Every pick also waited on the
network: both inputs wrote with `client.patch(...).commit()` straight to the Content Lake and
closed the dialog only when the commit came back — and on a published document, only after
fetching it and creating its draft by hand.

The two components were the same code about five times over — filter resolution, scheme lookup,
configuration warnings, loading, browse-only preview, dialog — differing in where the filter
lives, what an empty value looks like, and how a pick is written. And the input tree offered
concepts that existed only as drafts, so content could be tagged with a term nobody had
published, held by a weak reference until somebody did.

## Decision

### Write through the form, not the client

A field component receives `inputProps.onChange`, the form's own patch channel. The inputs now
write through it with `set`, `unset`, `setIfMissing` and `insert`. The form applies a patch to
its local copy at once and creates the draft or release version itself, in whichever
perspective the editor is working — so the dialog closes on the click, and the
fetch-and-create-draft branch is gone. An array item carries its own `_key` (`@sanity/uuid`):
the form does not generate one the way `commit({autoGenerateArrayKeys})` did.

The client path also bypassed a field's `readOnly`. The browse button now honors it, and so does
the write.

**Studio has no form-level undo, and this did not add one.** It was claimed during development
that saving through the form put a pick in Studio's undo history; Cmd+Z does nothing to a pick,
and Studio's own bundle binds no undo shortcut for form edits. The way back is Review Changes'
per-field Revert, which works off the document's diff however the change was written. The reasons for this
path are the instant local apply and Studio owning draft and version creation — not undo.

### One implementation behind both public names

`components/inputs/HierarchyInput` is the only implementation. It reads the field's kind from
`schemaType.jsonType`, and the pure `core/hierarchyField` says where that kind's filter lives
and what is wrong with a misconfigured field. The two public components are their JSDoc and one
line each, passing their own name for the configuration warnings. The public API is the same six
exports.

`HierarchyInput` is internal for now. The plan: release it publicly once this has shipped, keep
the two type-specific components as thin aliases through a deprecation period, then remove them
in a major. Because it reads the kind itself, making it public is an export and documentation.

### A click toggles, and the core decides what it does

`core/fieldValue.planTermToggle` turns a click into one of three plans:

- **add** — set an empty reference field, or append to an array;
- **remove** — unset a reference field, or remove *every* copy of the term from an array, by
  `_key` where an item has one and by index where it does not, last first, since index paths
  shift as items go. A non-object item (stored data can hold anything) reads as empty rather than
  being dropped, so the items after it keep their positions;
- **replace** — a reference field holding another term takes this one.

The shell writes the plan. A reference field's dialog closes on any change; an array's stays
open so more terms can be added. Min/max validation stays with Studio.

**Tooltips** say what the click will do: `Add "X"`, `Remove "X"`, or `Replace "A" with "X"` —
`Replace the current term with "X"` when the held term is not in the tree. The `(recommended)`
suffix went; the badge already says it.

**Toasts** confirm reference-field changes only, in Studio's `success` tone, which it uses for a
completed action, deletions included: `Removed "A"` and `Added "B"`, with the field in the
description, the removal first. They stand in for the tree, which has just closed. Arrays get
none: their dialog stays open, the fill is the feedback, and a toast per click would stack.

The tree's labels for its concepts (`core/tree/conceptLabels`) are how a replaced term gets
named, in the tooltip before the click and the toast after it.

### Selected is Studio's current-item fill, shared with the Tree View

The blue a held term takes is the treatment the Tree View already drew for the concept whose
pane is open (ADR 0006). It is now one hook, `useSelectedStyle`, which both links read; its
rationale for the chip grounds, the paired foreground and the focus ring moved with it unchanged.
A `recommended` chip on a selected row takes the same deeper-blue ground as `top concept`.
*The chip was removed with the recommendations in
[#186](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/186).*

The input tree learns what the field holds through `InputSelectionContext`, provided by
`InputHierarchy` only when it is choosing for a field. Everywhere else it is `null`, which is how
the Tree View's Move dialog — the same component — keeps its plain `Select "X"` rows. A held term
is `aria-pressed` in a field; the picker's rows carry no pressed state.

### A branch holding a held term opens on load

`core/tree/revealSelected` sets `hasMatchingDescendant` on every ancestor of a held term — the
flag, and the rule, recommendations already use. A row reads it once, when it mounts, so a branch
an editor closes stays closed and removing a term collapses nothing. A term under two broader
terms opens both branches, and shows as selected at both.

### Input trees offer published terms, or the release's

`core/perspective.inputTreePerspective`: the default view offers `published`; a release offers
itself. A release needed no change — the plugin already queries one as a single-layer stack over
published, which never shows drafts (ADR 0005). A term in a field input is therefore either
established or shipping with the content that uses it, and a pick from the default view is
always a strong reference.

**This is the field's decision, not the tree's.** `InputHierarchy` is also the Move dialog's
picker, rendered under the pane's perspective. Changing the perspective inside it switched that
picker to `published` too, hiding draft-only parents from a move — caught during development.
So `HierarchyInput` provides `ReleaseContext` itself, rendering the tree directly rather than
through `TreeView` (which would provide Studio's own perspective), and `InputHierarchy` takes
whatever its context names.

The scheme lookup runs in the same perspective, so a field cannot find a scheme its tree cannot
show. An empty lookup used to leave the field on its spinner forever; under `published`, a scheme
still in draft became the ordinary case, so it now gets a notice in place of the browse button.

Semantic recommendations already scored against `published`, so they now describe the set the
default-view tree shows. *Removed in
[#186](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/186);
`revealSelected` is now the only thing that sets `hasMatchingDescendant`.*

**Not covered:** Studio's own search box, above the button on fields that are not `browseOnly`.
That is Studio's reference input, searching in the editor's perspective, and restricting it would
mean changing the filter `schemeFilter()` and `branchFilter()` hand to Studio for every field that
uses them. Draft-only terms already in a field stay there; they no longer appear in the tree, so
they come out through Studio's own controls.

### The Tree View's tooltip dates each version

Where the publication dots are drawn, hovering a concept now shows what Studio's document lists
show over their own: one line per version, published first — a medium `Published` or `Draft`
over a muted `Published {date}`, `Edited {date}`, or `Created {date}` for a version not written
since it was made, each beside its marker. Where no dots are drawn, a release or the published
view, the tooltip stays `View "X"`. Release versions are left out on purpose: releases want a
validation pass of their own across the plugin, and this was not the place to start it.
*[ADR 0008](0008-releases-across-the-plugin.md) is that pass: the tooltip now lists every
version, release versions included, in every perspective, from a version watch that replaces the
published-concepts query described below.*

The dates need two queries' worth of data. The tree is read under drafts, so a row's own
timestamps are its draft's when it has one: the tree queries now project `_createdAt` and
`_updatedAt`, and the published-concepts query — which is only asked about drafted concepts —
returns `{id, _updatedAt}`. The port's `useWatchPublishedConcepts` answers with a map from id to
published date rather than a set, carried in `TreeContext.publishedAt`.

The phrasing is Studio's `useRelativeTime(at, {minimal: true, useTemporalPhrase: true})`:
`Feb 8`, `Nov 17, 2025` once a whole year has passed, then `last week`, `yesterday`,
`3 hr. ago`, `just now`. That hook is marked `@internal` and the plugin spans a range of Studio
versions, so `core/versionStatus` reproduces it with `Intl` — about thirty lines — in Studio's own
locale from the public `useCurrentLocale()`.

## The `<Activity>` trap

`@sanity/ui` v4's `Tooltip` keeps its content in a hidden React `<Activity>`. React renders that
content ahead of time and keeps it between openings, and it found its way into this work three
times:

- **A clock read during render is stale.** The tooltip's first version dated against the moment
  it rendered — which is when the tree loaded, so an edit made minutes later still said "just
  now". A hidden Activity runs no effects and mounts them afresh each time it is shown, so the
  time is now taken in a mount effect: exactly "each time the tooltip opens", however it opened.
  `Tooltip` replaces its child's `onMouseEnter` and `onFocus` with its own, so stamping the time
  on hover would have been silently dropped.
- **The content is in the DOM before anyone hovers.** A test that finds tooltip text proves
  nothing; it has to assert the text is *visible*. Two tests written for this would have passed
  with no hover at all, until they were changed to.
- **A row holds its tooltip's markup.** A `querySelector` over a row found the tooltip's hidden
  markers before the row's own; the test helper now looks inside the label button. In Studio, it
  means every row carries its tooltip's DOM — a few elements more than the old one-line
  `View "X"`, scaling with the scheme.

## Also found

- **GROQ answers a missing list with `null`, not `[]`.** A scheme with no top concepts, or a leaf
  with no children, comes back `null`, and a default parameter only catches `undefined`. The new
  label walk used one and crashed the dev Studio's reference fields, while its tests, which filled
  every list, passed. The core's existing walks all guard with `?? []`;
  follow them.

## Consequences

- **The public API is unchanged.** `TreeView`'s props gained an optional `selection`, and its
  `selectConcept` now also receives the tree's labels — both additive.
- **The data port changed shape** in one place: `useWatchPublishedConcepts` returns a
  `ReadonlyMap<string, string>`. The port is internal; `FakeDataPort` takes the dates as
  `publishedAt`. *Since retired, with `publishedAt`, by
  [ADR 0008](0008-releases-across-the-plugin.md)'s version watch.*
- **`TreeView`'s `inputComponent` branch is no longer used inside the plugin** — the input renders
  `InputHierarchy` directly. It stays, as public API.
- **Open:** the public `HierarchyInput`; the Move dialog's tooltip reading `Move to "X"`
  ([#164](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/164)); release
  versions in the Tree View tooltip, with the wider release pass (*done:
  [ADR 0008](0008-releases-across-the-plugin.md)*); and Studio's own search box.
