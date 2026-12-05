# ADR 0005 — Hierarchy editing: the concept-mutation surface

**Status:** accepted. Extends [ADR 0001](0001-pure-core-data-port.md), whose pure-core/data-port
shape this work follows rather than changes.

## Context

The Tree View could add and remove concepts, and nothing else. Re-parenting a term meant opening
the concept document and hand-editing its `broader` array — the one operation the tree exists to
make legible, done somewhere else.

Hierarchy editing adds moving (by command and by drag), promotion and demotion between a scheme's
`topConcepts[]` and `concepts[]`, filing an existing concept into a scheme, publication markers on
every row, and support for doing all of it inside a Content Release.

Two facts shaped every decision below.

**Patching a `skosConcept` is new surface.** Every pre-existing plan patched the *scheme*.
`planCreateConcept` wrote `broader` once at creation and nothing ever modified it. Moving a concept
and filing one as a child both write to a concept document, which the plugin had never done.

**We never hold a whole document.** The tree query projects `{id, _originalId, prefLabel, level,
…}`; the insert picker projects less. So `createIfNotExists` — the trick every scheme mutation
used — has nothing to create from on the concept side.

## Decision

### Mutate through the Actions API, not `client.transaction()`

Every concept mutation is dispatched as document actions.
`sanity.action.document.edit` creates the draft, or the release version, **from the published
document** and applies the patch in one call. That solves the missing-document problem outright:
the seam supplies a patch and an id, and the server supplies the content.

It also turned out to be a correctness requirement rather than a convenience. The scheme
mutations originally ran
`client.transaction().createIfNotExists({...displayed, _id: targetId}).patch(targetId, …)`, seeding
the target from `displayed` — the document the form holds. In the drafts perspective that is the
draft, and seeding from it is right. **Under a release perspective it is still the draft**, while
the Tree View queries with `perspective: [release]`, which layers over *published* and never shows
drafts.

Observed on the dev dataset: the `Subjects` scheme had 5 published members and 7 in its draft.
Adding a single concept inside a release wrote a version carrying **8** — the draft's 7 plus the
new one — while the editor was looking at 5. Two unpublished draft members joined the release
without being asked for, and publishing the release would have published them. Seeding server-side
from published makes the version match what is on screen.

So there is one path for everything, and `createIfNotExists` is gone:

| mutation | actions |
|---|---|
| create | ~~`document.create` (the concept) + `document.edit` (the scheme), atomically~~ one `document.edit` on the scheme; see below |
| remove / promote / demote / insert at root | one `document.edit` on the scheme |
| move | one `document.edit` on the concept |
| insert as a child | two `document.edit`s, atomically |

An action array is applied atomically, which is what the two-document mutations need: a scheme
member with no broader term renders at the root as an orphan, and a broader term on a non-member
renders nowhere. Either edit alone leaves the scheme wrong.

**Create is no longer one of them**
([#179](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/179)). Creating the
concept here, with an empty label, meant every new concept opened with its required label marked
as an error: Studio validates only documents that exist, and a document Studio creates itself
doesn't exist until its first edit. A concept is now created the way Studio's own "Create new"
creates a referenced document. The scheme's reference is written up front, weak, with
`_strengthenOnPublish` naming the plugin's template and its parameters (the broader term and the
scheme's base IRI). The concept's pane opens on that template, and Studio writes the document, a
draft or a release version, on the first edit. Until then the scheme references a concept that
doesn't exist, so the trunk query returns such references separately and the Tree View draws each
as a `[new concept]` row that reopens or removes it. Hidden, an abandoned one would break the
scheme's next publish, because Studio's publish strengthens every `_strengthenOnPublish`
reference whether its target exists or not.

### Releases: what is actually true, as opposed to derivable

The id math made it *look* as though scheme-only mutations were release-aware and concept
mutations could not be. Both halves of that were checked against a real release on the dev
dataset before any of this was built, and the plan changed twice as a result. Recording the
findings, because every one of them is cheap to get wrong by reasoning:

- **`_originalId` reports `versions.<release>.<id>`** under a release perspective when a version
  exists, and the published id when it does not — the exact parallel of `drafts.<id>`.
- ~~**`displayed._id` is already the version id** before any version document exists.~~
  **Superseded ([#173](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/173)).**
  On Studio 6.20, a scheme with no version in the selected release is displayed by its draft or
  published id, so deriving the release from that id sent every structural edit made in such a
  release to drafts, the new concept included. The finding as first recorded said Studio sets the
  id from the perspective, independently of which snapshot supplies the content, and that the
  bundles' `version || draft || published` fallback was a misreading; on 6.20 the fallback is what
  happens. `deriveSchemeMutationTarget` now takes the release from the perspective
  (`ReleaseContext`, the same place the tree reads from) and the scheme's identity from the id.
  The lesson stands, sharpened: **the dataset is evidence for the Studio version it was read
  under.** A claim like this one wants re-reading when Studio moves.
  [ADR 0008](0008-releases-across-the-plugin.md) has the rest of the release pass.
- **`document.edit` reaches a release version** through `versionId` in place of `draftId`, and
  creates it from the published document when it does not exist. This is documented, under *Create
  a draft/version document with edits*. It means move and child-insert needed correct ids, not a
  new mutation path.
- **`sanity.action.document.version.create` is therefore never needed — and must not be used
  blindly.** It is **not idempotent**: a second call returns 409 `documentAlreadyExistsError`. An
  action array is atomic, so `[version.create, edit]` fails outright the second time a concept is
  touched in one release.
- **`client.action()` cannot express a version edit.** `@sanity/client@7.27.0` types `EditAction`
  with `draftId` only. Dispatch goes through
  `client.request({uri: '/data/actions/<dataset>'})` — the workaround Sanity's own Actions API
  guide gives for this gap. Revisit when the client types `versionId`.
- **`document.edit` falls back to the draft when there is no published document.** The action is
  documented as seeding from the published document, and where one exists that is what it does.
  Where none does, it seeds from the draft instead and records `_system.base` pointing at that
  draft's revision — it does not fail, and it does not write an empty document. Worth knowing,
  because it means the action will happily pull an unpublished concept into a release if it is
  handed one; see the picker's perspective, below.

### Drag state lives outside the port, and the gesture is not the tested unit

`ConceptDragContext` owns the gesture and nothing else: what a drop *means* is `canMoveConcept`
in [`core/tree/moveConcept.ts`](../../../src/core/tree/moveConcept.ts), and carrying it out is
`useConceptDrop`. Both the `Move to…` command
and the drag produce the same `planMoveConcept`, which is why the command shipped first — it made
the drag presentational and the keyboard path free.

jsdom implements no layout engine, so `pointerWithin` can never match and the gesture itself
cannot be asserted. Per ADR 0001 the asserted unit is **the plan that reaches the port**, never the
gesture. Where a drag-related invariant must be pinned, pin the mechanism rather than the
interaction — see the registry test described below.

### `@dnd-kit/core` as a runtime dependency

This is the plugin's fifth runtime dependency, which cuts against
[#99](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/99). Two things make it
acceptable, and the second is the one that matters:

- `sanity` itself depends on `@dnd-kit/core@6.3.1`, so consumers already have it.
- **Unlike the `@sanity/ui` duplicate-instance trap of [ADR 0004](0004-sanity-ui-v4.md), a second
  copy here is harmless.** We create our own `DndContext` inside our own subtree and never rely on
  one Studio provides, so two instances cannot cross-talk. `scripts/test-studio-install.mjs`
  therefore does not assert a single copy of it, and should not be extended to.

### The insert picker is ours, not Studio's

Every Studio search export is `@internal`: `ReferenceAutocomplete`, `SearchProvider`,
`SearchDialog`, `createSearch`, `ReferenceInputOptionsProvider`. The picker is built on
`Autocomplete` from `@sanity/ui/autocomplete` — a stable subpath under the ADR 0004 rule — driven
by our own debounced GROQ.

The cost of going our own way is near zero, because a custom query is required either way:
"concepts not already in this scheme" is not expressible through Studio's search, which also ranks
across every document type. What we reproduce is the look and the typeahead behavior; what we
decline is the coupling.

Three things it needed that were not obvious: an empty query lists what is available rather than
nothing; options must be rendered as buttons or they neither highlight nor take a pointer cursor;
and `openOnFocus` has to stay off, or a dismissing click inside the dialog reopens the list.

**The picker searches the perspective the tree is rendering, and this is a rule, not a detail.**
Its question has two halves — which concepts exist, and which are already in this scheme — and
the second comes from the tree. Asking them in different perspectives is incoherent, and was:
the search was pinned to `drafts` while the tree ran under `releaseContext`, so inside a release
the picker offered concepts that exist only as drafts and are invisible in that release. Filing
one created a version of it seeded from the draft, by the fallback described above, and the
release quietly acquired an unpublished concept that publishing it would publish
([#128](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/128)).

The original reason for pinning to `drafts` — that `_id` arrives normalized, so the scheme's
published references can be excluded without reconciling ids — holds under a release too, which
is why the fix is simply to follow the tree. **Any future query the plugin adds should take its
perspective from the same place the tree does**, rather than choosing one.

The behavior this settles: draft-only concepts are not offered while a release is selected. A
release is a set of changes on top of published, so a concept existing only as someone's draft
should not be drawn into one by a picker that never showed it in the tree. Filing it from the
drafts perspective stays open.

## The trap this plugin keeps falling into

Four independent instances now, and they are one thing:

1. **[ADR 0004](0004-sanity-ui-v4.md)** — `@sanity/ui` v4 moved components off the root entry, and
   two copies meant two React contexts.
2. **The insert picker** — every Studio search export is `@internal`.
3. **Publication markers** — `resolveDocumentStatusIcons` and `DocumentVersionsStatusIndicator` are
   both `@internal`, and the icons they draw with sit in Studio's `temporary-icons/`, marked for
   deletion. Reproduced rather than imported.
4. **[#126](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/126)** — a
   third-party registry whose halves are not symmetric. `@dnd-kit/core` registers a droppable by
   overwriting whatever holds that id, unregisters by deleting when the keys match, and keys the
   effect that does both on the id alone. Two trees in one `DndContext` sharing ids meant the
   `Move to…` dialog evicted the structure tree's drop targets and deleted them on close, leaving
   the tree undraggable until reload.

**The rule.** This plugin spans a `sanity` peer range and proves it with `pnpm
test:studio-install`. Reproduce behavior rather than importing internals — and where a third-party
API is unavoidable, read its source for asymmetries rather than assuming they are symmetric.

**What makes this class expensive is that no build step sees it.** `pnpm test`, `pnpm typecheck`,
`pnpm build` and `pnpm --filter studio build` all passed with every one of the four present. Three
were caught by a human using the Studio; the fourth by a dry-run consumer install. Where a bug of
this class is fixed, pin the *mechanism* in a test even when the interaction cannot be driven —
#126's test reads `useDndContext().droppableContainers.getEnabled()` across the dialog opening and
closing, and comes back empty without the fix.

## Consequences

- The plugin now writes to `skosConcept` documents, not only to schemes. Any future mutation
  should join the one Actions path in `core/mutations.ts` — add a plan kind and a branch in
  `conceptPlanEdits`, and the adapter needs no change at all.
- `conceptPlanEdits` is the whole of the seam's mutation logic, so every mutation stays testable as
  plain input→output. The adapter maps an edit onto an action and posts the array.
- Hierarchy editing works in a Content Release, which is the plugin's **bulk path**: there is
  deliberately no bulk-publish document action, because Content Releases already are that feature
  (and building one would have needed `@beta` Studio APIs for work Studio ships). An editor stages
  a restructure in a release and publishes it at once.
- **Publication markers stay off in a release.** A draft is not the comparable thing inside one —
  the release version is. Making them release-aware is a different question: "does this concept
  have a version in *this* release". *Answered in [ADR 0008](0008-releases-across-the-plugin.md):
  a release now marks its own versions with the release type's glyph, as Studio does.*
- Claims about Studio or Content Lake behavior in this plugin should be **observed before they are
  relied on**. Every release-related claim in the original plan was derived from id math, and most
  of them were wrong in one direction or the other.
- **Nothing in the gate found any of this.** The seeding bug, the `@dnd-kit` registry collision and
  the picker's perspective were all caught by a person using the Studio, or by reading a scratch
  release afterwards to see what it had accumulated. The suite went green throughout. That is not
  a gap to close by writing more jsdom tests — it is the reason the author's eyeball pass is part
  of the process rather than a formality, and the reason a release used in anger is worth more
  than another assertion. Where such a bug is found, pin the *mechanism* it turned on, which is
  usually testable even when the interaction is not.
