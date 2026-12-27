# Eco personal care shop

An invented brand, Rill & Thistle: 100 products, 50 guides and 14 collections, with four small taxonomies.
**It tests several fields tagged from several taxonomies.**

| File | Answers | Concepts |
|---|---|---|
| `taxonomies/concerns.csv` | What does someone want help with? | 22, 2 levels |
| `taxonomies/ingredients.csv` | What is it built around? | 27, 2 levels |
| `taxonomies/values.csv` | What does it stand for? | 11, flat |
| `taxonomies/routine-steps.csv` | Where does it come in a routine? | 11, flat |

Products become what Sanity Connect for Shopify would write: a `store` object, and a document for each
variant (`products.ts`). The plain category ("Bar Soap") is `store.productType`. Certifications are a
checklist, not tags: they're facts that have to be right.

## Edge cases, on purpose

- **Ten products have only Shopify's description,** with nothing written in Sanity, as many real stores start:
  AutoTag has only their titles to go on. They still have intended tags.
- **Values that could fit almost anything,** such as Waterless on any bar.
- One very short guide, one product with no routine step, and guides that mention an ingredient only to say
  it isn't the point.

No medical claims, and the brand, makers and cooperatives are invented.

## Do the documents earn their intended tags?

An agent tagged them from the text alone, without seeing the intended tags (`results/blind-tags.json`). It gave
508 of the 568 intended tags, and 508 of the 521 it gave were intended. The same model wrote and tagged, so
expect AutoTag to agree less.
