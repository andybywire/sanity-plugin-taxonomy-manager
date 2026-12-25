# Demo packages

Sets of content and taxonomies for testing and demonstrating AutoTag, all in the `demo` dataset, each
with its own Studio workspace at `/demo-<name>`. The plan is in
[`docs/development/demo-packages/`](../../docs/development/demo-packages/plan.md).

| Command, from the repository root | Does |
|---|---|
| `pnpm demo:build <package>` | Checks a package's sources and builds its import file. Touches no dataset |
| `pnpm demo:load <package>` | Says what a load would delete and import. Writes nothing |
| `pnpm demo:load <package> --run` | **Deletes everything the package has in `demo`, then imports it fresh** |
| `pnpm demo:ids <package>` | Gives new concepts an identifier: leave `conceptId` blank, then run this |
| `pnpm demo:test` | Tests the tools |

They need Node 22.18 or later, and loading needs `sanity login`.

**What a load deletes:** every document of the package's types, its schemes and concepts, drafts of any
of them, and AutoTag's records for them, whether a load put them there or you made them in Studio. It
can't be undone.

**What it leaves:** the other packages, uploaded images, and anything that belongs to no package. If a
document outside the package refers to one inside it, the load stops before deleting anything.

**By hand:** `packages/<name>/states/untagged.ndjson` is an ordinary import file, so
`sanity datasets import` takes it too. That replaces documents, but clears nothing else.
