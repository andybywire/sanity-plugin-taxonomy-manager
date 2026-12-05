# ADR 0008 — Releases across the plugin: edits, markers and the version tooltip

**Status:** accepted. Ships
[#173](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/173), the backlog's
"Releases, across the board". Supersedes one finding in
[ADR 0005](0005-hierarchy-editing.md) and closes the release item
[ADR 0007](0007-hierarchy-input-selection.md) left open.

## Context

Content Releases worked in the plugin's mutations ([ADR 0005](0005-hierarchy-editing.md)), but
the Tree View said nothing about them. Its publication markers were turned off in a release, and
its tooltip never mentioned a release version in any perspective. Studio's own document lists do
both: in a release they mark each document that has a version in it with the release type's icon,
and their tooltip lists every version a document has.

ADR 0005 also left a warning: every release bug so far had been found by a person using the
Studio, not by the suite. So this pass began by using releases, before building anything for
them. The dev dataset had none, and the author cannot create one in the dev Studio, so three were
made through the Sanity MCP and left in place:

| Release | Type | Holds |
|---|---|---|
| `rAsap0173` "Anthropology refresh" | ASAP | Archaeology, Sociology, the article *Secrets in the Sand* |
| `rSchd0173` "Grade band rework" | scheduled (metadata only; never publishes itself) | Educational Resources, 4th grade |
| `rUndc0173` "Life sciences cleanup" | undecided | Genetics (which also has a draft), Sociology |

The author then ran each operation in the Studio, one at a time, and each release was read back
from the dataset afterward to see what it had collected.

## Decision

### Edits made in a release go to that release

The first pace found the worst kind of release bug. Adding a child concept in Anthropology
refresh wrote a **draft** concept and appended it to the scheme's **draft**, a draft that already
held an unpublished concept. Nothing reached the release. Publishing the scheme's draft would
have published both.

All six structural planners in `core/mutations.ts` took their target from the scheme's displayed
id, on ADR 0005's finding that Studio names the release version there before one exists. On
Studio 6.20 it does not: a scheme with no version in the selected release is displayed by its
draft or published id. The finding presumably held when it was recorded, against a release that
already held the scheme; it does not hold now.

`deriveSchemeMutationTarget` now takes the release from the **perspective**: `ReleaseContext`,
the same place the tree reads from, so an edit lands in the world the editor is looking at. The
displayed id contributes only the scheme's identity. Planning an edit in the published view
throws rather than guess a target, since a wrong guess is how this bug stayed hidden. The core
tests pin the shape that broke (a release selected, the scheme displayed by its published id),
and the Hierarchy and Move dialog tests drive the real controls with the same shape. Each was
confirmed to fail without the fix.

ADR 0005's finding is struck through where it stands, and its lesson sharpened: **the dataset is
evidence for the Studio version it was read under.**

### Studio's rules, reproduced

Read from the sanity 6.20 bundle, reproduced in the pure core rather than imported, because
none of them is exported:

- **Markers follow the perspective** (`resolveDocumentStatusIcons`). The drafts and published
  views draw the draft ring and the published dot; the published view now does too. A release
  draws one glyph, its type's, and only on concepts with a version in it: a bolt for ASAP, a clock
  for scheduled, a box for undecided. Every other row is unmarked, however its draft and published
  versions stand. `markersForPerspective` decides; `rowVersionFacts` supplies its facts.
- **The tooltip lists every version, in every perspective** (`DocumentVersionsStatus`): published,
  then draft, then each release version, with its release's title and a `Created` or `Edited`
  date. `versionStatusLines` builds the lines.
- **Releases sort as Studio sorts them** (`sortReleases`): undecided first, newest first; then
  scheduled, latest publish date first, undated last; then ASAP, newest first. That is
  `compareReleases`.
- **Titles and tones:** "Untitled release" for a release with none; cut at fifty characters with
  an ellipsis, the whole title kept for a `title` attribute (`releaseTitle`). ASAP badges in
  caution, scheduled in suggest, undecided in neutral (`releaseTone`).
- **What is left out:** agent bundles (releases named `agent-…`, which Studio keeps out of its
  tooltip) and inactive releases.

The release glyphs are Studio's `BoltSmallIcon`, `ClockSmallIcon` and `UnknownSmallIcon`, copied
path for path from the bundle (checked against it programmatically), as the ring and dot were.
None is exported from `sanity` or present in `@sanity/icons` 5.2.3. They are tinted with
`--card-badge-{tone}-icon-color`, the variable Studio's `ReleaseAvatarIcon` sets, and on a
selected row with the selected palette's icon colors, as the dots take its dot colors.

**One departure, on purpose.** In a release, a concept with no version in it is unmarked but keeps
its tooltip, which still lists its versions in other releases. Studio's lists hang the tooltip off
the icons, so an unmarked document has none. The author confirmed it reads right in use.

### One version watch, read under `raw`, its shape settled by measurement

A single watch replaces `useWatchPublishedConcepts`: `useWatchConceptVersions({ids})` returns
every version of the concepts on screen with their timestamps, and `useWatchReleases()` returns
the active releases by name. Both read under `raw`, because every version is the question and any
perspective would collapse them.

Three shapes were measured with `explain=true` against the fixtures:

| Shape | Plan | Outcome |
|---|---|---|
| An explicit list of every candidate id | one indexed `Fetch` | Ruled out by the listener |
| That list built inside GROQ from `$ids` and the release names | not folded; scans every concept | Slower, and wrong |
| Drafts and versions by path, narrowed by id suffix | indexed `Fetch`, then a `FilterStep` over concept drafts and versions | **Chosen** |

The explicit list fails on the **listener**, not the fetch. A watch's listener carries the same
parameters in its URL, and `@sanity/client` refuses a listener URL over 14,800 characters ("Query
too large for listener"). At about 41 encoded characters an id, with two entries per concept plus
one per release, the list would fail at around fifty concepts across five releases. The chosen
shape sends `$ids` alone; its server cost follows how many concepts are drafted or in a release,
not the size of the dataset.

Two details the measurement shaped:

- **An empty `$ids` is an off switch only because of a guard.** This query also matches drafts and
  versions by path, so without `count($ids) > 0` in front, an empty list would still fetch every
  concept draft and version and wake the listener on every concept edit. The planner folds the
  guard to a literal (`false AND …` in the fetch filter), and the listen endpoint accepts it.
- **The listener listens a little wider than the fetch**, since a listener cannot use the suffix
  test. Studio's `listenQuery` subscribes with `includeAllVersions: true`, so release-version
  mutations reach it; live updates were confirmed in the Studio.

### The watches mount only where markers are drawn

`VersionStatusProvider` runs both watches and provides them as `VersionStatusContext`. `Hierarchy`
mounts it for the structure Tree View alone. An input tree never mounts it, so the field input's
browse dialog runs neither query and opens neither listener connection. A hook cannot be skipped
from inside a component, and an empty id list quiets a query but still opens its connection. (Since
[#176](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/176), the version watch
opens no listener for an empty list. The releases watch still has no ids to empty.)

The context is `undefined` wherever the provider is not mounted, which is how a row knows to draw
nothing. The Move dialog's picker is the exception that needed a test: it sits inside the Tree View
and inherits the provider, so its rows gate markers on `inputComponent` themselves. Most picker
rows are select links that never draw markers; an unlabelled concept gets the detail link
instead, and the test uses one, so it fails if the gate goes.

Until the versions land, a row reads its facts from its own `_originalId`, so no row starts
unmarked and then gains its marker. The tooltip waits for the versions, since it is only seen on
hover.

## What the paces found

ADR 0005's lesson held: most of this was found by a person using the Studio and by reading the
releases back, not by the suite.

- **Structural edits in a release** were broken, as above. After the fix, the read-back showed the
  scheme's release version seeded from published (`_system.base` names the published revision),
  no draft content leaking in, promotion touching only the scheme, and Studio's delete removing a
  release-only concept along with its version.
- **Tagging in a release works.** The field inputs write through the form, so a change lands in
  the document's release version. A term that exists only in the release gets a weak reference with
  `_strengthenOnPublish` everywhere it is referenced: the scheme's membership, the new concept's
  `broader`, and the article's topic. Publishing the release strengthens them together. A document
  not yet in the release opens read-only, and the plugin's inputs respect it.
- **Stats and Tagged Resources agree** in each perspective, and differ correctly between them.
- **Seeding conventions differ, consistently.** Studio's *Add to release* copied the article's
  **draft** into the release, and recorded that honestly: `_system.base` names the draft's
  revision. The plugin's edits seed from **published**. Each seeds from what the editor is looking
  at: Studio's read-only form inside a release shows the draft, and the Tree View shows the
  release over published.
- **The Sanity MCP's `create_version` seeds from the draft too**, but writes a `_system.base`
  naming the published revision. Three fixtures came out holding draft content and were reset by
  hand. Compare a version against published after creating one that way.
- **SKOS reaches across schemes.** `broader` lives on the concept, so moving a concept in one scheme
  moves it in every scheme that lists it: in the fixtures, Sociology became an orphan in Subjects
  after a move in Educational Resources. Correct, and easy to miss.
- **A reference to a published concept that is also in the release is weakened**, because inside a
  release its `_originalId` names the version. Harmless, since publishing strengthens it.

## For the tagging pass

Dataset-embedding tagging is expected back, with a tagging pass (started from a scheme or a new
term) staged as a release rather than edited in place. Nothing found here should need changing
for that:

- Document writes made in a release land in versions, whether through the form or through the
  Actions API's `versionId`.
- A term created in the same release is referenced weakly and strengthened on publish.
- Counts and trees follow the perspective, so the release shows the pass's effect.

Two choices belong to that feature:

- **Which seed to use** when the pass pulls a document into the release. Studio's convention copies
  the draft, which keeps an editor's in-progress work but can ship draft content nobody meant to
  release; seeding from published is what the plugin's own edits do.
- **What the drafts view should say.** Stats counts follow the perspective
  ([ADR 0006](0006-governance-view.md)), so tagging staged in a release is invisible there until
  the release is opened.

## Consequences

- **The public API is unchanged.**
- **The data port changed shape:** `useWatchPublishedConcepts` is gone, and
  `useWatchConceptVersions` and `useWatchReleases` are added. `FakeDataPort` takes
  `conceptVersions` and `releases`, records `lastVersionsParams`, and counts `releasesWatched`.
  `TreeContext.publishedAt` is gone, replaced by `VersionStatusContext`.
- **The planners require a perspective.** Any future concept mutation takes it from
  `ReleaseContext`, never from the displayed id.
- **The listener URL limit is real for the id-scoped watches.** It was observed against Content
  Lake at 323 concepts on screen, in Stats and in the Tree View alike, since the usage watch and
  the version watch both send `$ids`. Fixed in
  [#176](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/176) by splitting the
  ids across listeners. [ADR 0006](0006-governance-view.md) has the measurements.
- **Open:**
  - Removing a concept created in the same release leaves its version in the release, listed by
    no scheme, for the release to publish. The drafts view does the same with a draft.
  - A warning when a structural edit will reshape another scheme.
  - Studio tints a paused single-document scheduled release caution; the plugin draws plain
    suggest.
