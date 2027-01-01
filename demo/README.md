# Demo packages

Sets of content and taxonomies for testing and demonstrating AutoTag, all in the `demo` dataset, each
with its own Studio workspace at `/demo-<name>`. The plan is in
[`docs/development/demo-packages/`](../docs/development/demo-packages/plan.md).

## Switch a package to another version

Each package can be loaded in three versions. `demo` holds one at a time, and loading another replaces it, **along with anything
you changed in Studio.** Switching spends no searches.

| Version | Has | Load it to show |
|---|---|---|
| `untagged` | Documents and vocabulary | AutoTag from the start. Finding matches then spends a full run of searches |
| `first-run` | AutoTag's own tags, published, and its scores | Looking after a vocabulary, without spending a run |
| `reviewed` | The intended tags, and the same scores | What good tags make possible. **The demo sites need this one** |

Run these from the repository root, on a branch that has this folder. This example uses travel.

1. **See what it would do.** This writes nothing to `demo`.

   ```bash
   pnpm demo:load travel first-run
   ```

2. **Do it.** This deletes the package from `demo` and imports the version you named. It can't be undone.

   ```bash
   pnpm demo:load travel first-run --run
   ```

   It ends with "is loaded," and a count. If the import stops partway, run the same command again.

3. **Wait a minute or two, then reload Studio** (`pnpm dev`), at the package's address below. Check the counts in **Stats**. After
   `first-run` or `reviewed`, the **AutoTag** tab should say that matches are up to date, with **Refresh matches** disabled.

4. **Put `reviewed` back when you're done,** if the package has a site.

   ```bash
   pnpm demo:load travel reviewed --run
   ```

| Package | In Studio | Site |
|---|---|---|
| `health` | http://localhost:3333/demo-health | http://localhost:3040 |
| `university` | http://localhost:3333/demo-university | http://localhost:3041 |
| `shop` | http://localhost:3333/demo-shop | http://localhost:3042 |
| `travel` | http://localhost:3333/demo-travel | http://localhost:3043 |
| `museum` | http://localhost:3333/demo-museum | http://localhost:3044 |
| `human-past` | http://localhost:3333/demo-human-past | None, and no `reviewed` version |

**If something's in the way**

- **"Not signed in":** run `pnpm --filter studio exec sanity login`.
- **A file is "out of date":** you've changed a `.csv` or a document. Run `pnpm demo:build travel`, then load again. Every version
  gets the change.
- **Refresh matches is enabled:** a concept's text has changed since its scores were saved. Refreshing spends a few searches, and the
  panel shows how many first. The shop's Bad Breath is like this now.
- **Studio shows other packages, or none:** it's running from another worktree. Stop it, and run `pnpm dev` from this one.

## Every command

| Command, from the repository root | Does |
|---|---|
| `pnpm demo:build <package>` | Checks a package's sources and builds its import file. Touches no dataset |
| `pnpm demo:load <package> [version]` | Says what a load would delete and import. Writes nothing to `demo`. The [versions](#switch-a-package-to-another-version) are `untagged`, unless you name another, `first-run` and `reviewed` |
| `pnpm demo:load <package> [version] --run` | **Deletes everything the package has in `demo`, then imports that version** |
| `pnpm demo:capture <package>` | After a new first run, and `demo:compare`: saves AutoTag's scores from `demo`, and the ids of uploaded photographs, for `first-run` and `reviewed`. Leaves out pins and blocks. Writes nothing to `demo` |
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
