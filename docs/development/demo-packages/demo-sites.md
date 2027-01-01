# The demo sites: what they share, and what sets each apart

*From Andy, 2026-12-28, after seeing the first two. Each site also has a spec of its own.*

## Every site

- **An audience, and what they came to do.** If neither is clear, don't build it.
- **A brutalist aesthetic, not a shared design.** Plain, bold and undecorated, with the structure in full view. It makes
  the sites a set, and keeps attention on their information architecture. Each works it out in its own way: they don't
  have to share typefaces, grids or ways of interacting, and shouldn't by default.
- **A structure of its own.** The layout answers to the content, its hierarchy, and what the audience came to do. Reuse a
  pattern where it's the best fit for those, and otherwise look for a way to be different. A new site isn't an existing
  one in another color.
- **One color each,** so it's clear at a glance which one is open. Its icon is in that color too, in the browser's tab and Studio's workspace
  menu: one shape the site is known by, in [`icons.ts`](../../../demo/icons.ts).
- **Presentation in Studio,** showing drafts.
- **The "why" view,** and AutoTag's tags to judge against the reviewed ones. One color is kept for its labels, chosen to
  stand out on that site: yellow on the first two, and light blue on the shop. On the yellow travel site, consider blue or green, which should
  stand out from black text better than black labels would.

## The colors

| Site | Color | State |
|---|---|---|
| Patient education | Blue, `#1B4375` | Built: [spec](demo-site-spec.md) |
| University | Green, `#0B4F3C` | Built: [spec](demo-site-university-spec.md) |
| Travel | Yellow, `#FFD21F` | Built: [spec](demo-site-travel-spec.md) |
| Eco personal care shop | Orange, `#E8502A` | Built: [spec](demo-site-shop-spec.md) |
| Museum | Burgundy, `#6E1127` | Built: [spec](demo-site-museum-spec.md) |

**Human Past won't have a site.** Andy dropped it on 2026-12-30, because it had no clear audience. The package stays, as
AutoTag's test collection: see [`coordination.md`](coordination.md).
