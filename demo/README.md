# Demo packages

Sets of content and taxonomies for testing and demonstrating AutoTag, all in the `demo` dataset, each
with its own Studio workspace at `/demo-<name>`. The plan is in
[`docs/development/demo-packages/`](../docs/development/demo-packages/plan.md).

| Command, from the repository root | Does |
|---|---|
| `pnpm demo:build <package>` | Checks a package's sources and builds its import file. Touches no dataset |
| `pnpm demo:load <package>` | Says what a load would delete and import. Writes nothing |
| `pnpm demo:load <package> --run` | **Deletes everything the package has in `demo`, then imports it fresh** |
| `pnpm demo:update <package>` | Says what differs between the files and `demo` in concepts' labels, relations and outside links, and in the tags documents were written to have. Writes nothing. `--save <folder> --run` keeps the originals and an undo there, then adds what's missing, in place. `--replace-drafts` also deletes the drafts that hold only what AutoTag staged. `--replace-autotag` replaces published tags, only on documents whose tags are exactly the ones `results/first-run.json` says AutoTag gave. `--remove <text>` takes out a label or an outside link the files have dropped: name each one, exactly as the concept holds it. A hidden label that the files now show moves by itself. `--add-facts` fills in what other fields don't have yet, such as a picture's address in a catalog record, only where everything they do have is as the files say. Photographs that `demo:photos` published are left as they are |
| `pnpm demo:ids <package>` | Gives new concepts an identifier: leave `conceptId` blank, then run this |
| `pnpm demo:compare <package>` | Compares its AutoTag run with the tags its documents were written to have, and writes `results/first-run.json`. Reads `demo`, writes nothing to it, and spends no searches. `--check` only prints |
| `pnpm demo:sites` | Builds all five demo sites, one after another, then starts them together. Control-C stops them all. It stops before building if one is already running |
| `pnpm demo:site` | Builds and starts [the demo site](site/README.md) for patient education, at http://localhost:3040. Reads `demo`, writes nothing |
| `pnpm demo:site university` | The same for the university, at http://localhost:3041. All five sites can run at once |
| `pnpm demo:site shop` | The same for the shop, at http://localhost:3042 |
| `pnpm demo:site travel` | The same for the travel guides, at http://localhost:3043 |
| `pnpm demo:site museum` | The same for the museum, at http://localhost:3044 |
| `pnpm demo:photos <package>` | Says which photographs in its `photos.json` it would download from Wikimedia Commons, upload to `demo`, and set as its documents' images. Downloads and writes nothing. `--save <folder> --run` does it and keeps an undo there. It never replaces an image. `--except <slug>` leaves one out. **For travel, always add `--except uluru-from-the-ground`:** the park asks for a permit to show that photograph publicly |
| `pnpm demo:test` | Tests the tools |

They need Node 22.18 or later. Loading, updating, comparing and photographs need `sanity login`.

**What a load deletes:** every document of the package's types, its schemes and concepts, drafts of any
of them, and AutoTag's records for them, whether a load put them there or you made them in Studio. It
can't be undone.

**What it leaves:** the other packages, uploaded images, and anything that belongs to no package. If a
document outside the package refers to one inside it, the load stops before deleting anything.

**How a comparison gets the tags:** from the stored scores, with the plugin's own selection code at its default
settings. If the run was staged, every field must hold exactly those tags, or it stops and lists the ones that don't.
So it can't be used once someone has edited tags by hand, or edited a concept or document since the run.

**By hand:** `packages/<name>/states/untagged.ndjson` is an ordinary import file, so
`sanity datasets import` takes it too. That replaces documents, but clears nothing else.
