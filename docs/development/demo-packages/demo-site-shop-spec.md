# The shop demo site: what done looks like

*Andy chose the look, The Sentence, on 2026-12-28, from two working sketches. It follows [what every site
shares](demo-sites.md) and [the first site's spec](demo-site-spec.md), and this file holds only what's different.*

**Four small vocabularies, each asking one question, work together because each asks only one.** What does it help with?
What's it made with? What does it stand for? Where does it come in a routine? The shop, Rill & Thistle, puts them in one
sentence, and a shopper fills in the blanks:

> Shop products for **dry skin**, made with **ground oats**, that are **fragrance-free**, to **cleanse**.

It has the other sites' three uses: judging the demo content and its tags, showing the work to people, and illustrating the
documentation. It runs in the same app, locally, and is never published. There's no basket and no checkout.

## What's in it

- 100 products, 50 guides and 14 collections, and four vocabularies: Concerns (22 concepts, 2 levels), Ingredients (27,
  2 levels), Values (11) and Routine Steps (11).
- **Links made by hand:** a guide lists the products it mentions.
- **Tags:** concerns, key ingredients and values on products and guides, and one routine step on a product.
- **Facts, which aren't tags:** the full ingredient list, certifications, price and product type.

## What the data says, and what follows from it

Measured on the reviewed tags, 2026-12-28, for products:

- **Most pairs of choices match nothing.** 49 of 209 pairs of a concern and a step have a product, and the usual number is
  two. So each option shows how many products it would leave, one that would leave none can't be chosen, and the page never
  reaches a dead end by itself.
- **When an address does ask for something that isn't there,** say so and offer what to drop, with the count each would give.
- **Tags say what a product is about, not everything that's true of it.** Coconut Oil is tagged on 14 products and listed in
  24. Fragrance-Free is tagged on 13, and 39 have no added scent. So the page never says that a product
  *without* a tag lacks the thing.
- **AutoTag gave Fragrance-Free to 50 products, and 27 of them list a scent.** The "why" view should make that easy
  to find, since it's the best case for reviewing tags.

## The pages

Every page says that the content is for demonstration, that the shop and its products are invented, and that the drawings
are placeholders. Every page has the "why" switch.

| Page | What it has |
|---|---|
| **The sentence** (home) | The sentence with its four blanks, then what matches: products, then guides that fit. See below |
| **Product** | Name, price and drawing. What it's about, as a sentence of its own whose words are links, with no heading. **What's in it,** kept visibly apart: the ingredient list and certifications. The next step in a routine for the same concern, kept to the same part of the body by product type. Guides, with those linked by hand apart from those joined by tags |
| **Guide** | The text, its tags as links, and the products it mentions |
| **Term** (Dry Skin, Shea Butter) | Definition, other names, broader, narrower and related. Its products by routine step, then its guides |
| **Collection** | The shop's own 14, by product type, as Shopify has them. A plain way in for someone who wants a soap |

### The sentence

- **The address holds the choices,** so a sentence can be shared, and Back works.
- **Choosing a blank** opens its options in the page, with counts, not in a floating menu. It works by keyboard, and without
  JavaScript.
- **Each option also answers to its other names.** Typing "dandruff" offers Flaky Scalp and says why: "Another name for
  Flaky Scalp." A match on a hidden label offers the term and shows no label. This is the site's search. There's no page with
  two columns, as the other sites have.
- **A broader concept can fill a blank,** and takes in its narrower ones.
- **It has to read as English for all 71 terms,** alone and together: "that are refillable," "with traceable sourcing,"
  "made with aloe vera." Keep the wording for each in one file, and test every one.
- **"No added scent"** is a fact, so it's a separate switch and not a blank. It reads the ingredient list, against **a written
  list of the scented ingredients the shop uses.** A search for "essential oil" isn't enough: it misses lemon peel oil,
  cinnamon bark oil, clove powder and orange blossom extract. Rosemary leaf extract is there to keep oils fresh, so it doesn't
  count. Tools such as razors aren't "unscented," and are left out.

## The look: The Sentence

The sketch is `shop-site/sentence.html`, in the coordinating session's shared notes. It's a starting point, so refine it.

- **The sentence, very large, in black on orange,** `#E8502A`. A filled blank is white on black. White lettering on orange
  is too faint for text, so there isn't any.
- **Results in black-ruled rows on white,** each with its drawing.
- **It must not look like the university,** which also sets big heavy type on a color block. Its own typeface (the sketch has
  Bricolage Grotesque), and a page whose main feature is something you operate, not a title. If the two look like a pair side
  by side, change this one.
- **"Why" labels are light blue,** about `#A9E4FF`. Yellow is weak beside orange. Nothing else is light blue.
- **Drawings:** one plain line drawing for each of the 14 product types, in `shop-site/draw.js`. General placeholders, so that
  nobody takes them for real products. Redraw any that don't read at a glance. They live in the site's code, so nothing is
  uploaded.

## What carries over

The "why" switch, judging AutoTag's tags against the reviewed ones, building the whole site on AutoTag's tags, JSON-LD, and
the first spec's rules: hidden labels are never shown, tags are labeled honestly, and no claims about search rankings.
JSON-LD uses `Product`, with an `Offer` for its price, and tags as defined terms. No medical claims: a product is "for dry
skin," and never treats it.

## How it fits the app

- A third kind of site in `demo/site/`, beside the library and the catalog. **The first two look and behave exactly as they
  did.** Generalize only what the sites share.
- `pnpm demo:site shop`, on port 3042. All three can run at once.
- Presentation in the shop's Studio workspace. A product's title is in `store.title`, and its slug in `store.slug`.
- Commits are `chore:`. Nothing in the plugin's `src/` changes.

## The data

By [the health vocabulary's rules](health-vocabulary-rules.md), where they apply:

- **Hidden labels,** for what people type: "dandruf," "shea," "BO." Three at most, and none is fine.
- **Related concepts,** within each vocabulary, where a shopper would go next. Three at most. None across vocabularies: the
  tags already connect Dry Skin with Shea Butter, and the build tool doesn't take them.
- **No outside links** unless a match is exact and useful. The shop doesn't need them.
- **Values are checked against the text.** Remove a value a product's or guide's own text and facts don't support. A blind
  reader left out 21 of the Plastic-Free tags for that reason. Add none. List every removal with its reason, and note in
  `results/README.md` that the first run's figures were measured on the earlier set.
- **Published to the `demo` dataset** on 2026-12-28, with Andy's yes.

## How the builder checks the work

Each runs from a command, and its result goes in the final report. A check isn't tuned to pass.

1. **Words people type:** 15, and the term each should offer, committed before that feature is built.
2. **Sentences:** every option of every blank, and every pair. Each count shown is the number of results, no option leads to
   nothing, and each reads as English. An agent reads all 71 alone and a sample of 60 together.
3. **No added scent:** every product it shows, read against its ingredient list by a separate agent.
4. **Every page:** all products, guides, terms and collections, "why" on and off, and every link.
5. **Accessibility:** axe on each kind of page, and the sentence by keyboard, with a screen reader's names for each blank.
6. **Screens:** each kind of page at three widths, looked at. One beside the university's.
7. **JSON-LD:** it parses, and each identifier matches the vocabulary.
8. **The other two sites:** their own tests and checks, and their pages compared before and after.
9. **A fresh start:** clone, install, one command, working site.
10. **A second opinion** from a separate agent, given this file and the running site.
