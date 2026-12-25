# Demo packages: document types and text fields

*Approved and built 2026-12-24, in `studio/demo/`. Part of phase 1 of the [plan](plan.md).*

These need settling before anything is scored. All six packages share one embeddings projection, and
changing it later can move every package's scores.

## Rules every type follows

- **The same three text fields everywhere:** `title`, `shortDescription`, `body`. They are what gets
  embedded, and nothing else is. Products are the one exception, below.
- **Type names carry the package's prefix,** because a run scores every document of a type. Their
  titles in Studio don't: `travelGuide` shows as "Guide". The shop's synced types keep Sanity Connect's
  names.
- **Tag fields sit at the top level** of the document, the only place AutoTag looks.
- **Tag fields come right after the title and slug,** above the description and body, so they show
  without scrolling (Andy). A real schema would put the text first.
- **Tag fields are never required,** so an untagged package is valid.
- **Every type a site would give a page has a `slug`.** A product's is `store.slug`.
- **A relationship is kept on one side only,** so the two can't disagree. A course names its
  instructors, and a researcher's courses are looked up from that.

## The types

*Tag fields: "3" is the most tags the field takes, "one" is a single reference.*

### Human Past

| Type | Count | Tag fields | Other fields |
|---|---|---|---|
| `pastArticle` | 73 | `themes` (6) | |
| `pastPost` | 5 | `themes` (3), `subject` (one), `methods` (Research Methods branch, no limit) | |
| `pastPage` | 3 | `subjects`, with AutoTag off on purpose | |

Taxonomy: **Human Past**, 42 concepts, 3 levels. Fields and limits are as they are in `autotag` today.

### Responsible travel

| Type | Count | Tag fields | Other fields |
|---|---|---|---|
| `travelGuide` | 45 | `interests` (4), `practices` (3) | country, region, best season, map location, image, related guides |
| `travelStory` | 15 | `interests` (3), `practices` (2) | author, date, image, guides it mentions |

Taxonomies: **Traveler Interests**, about 12 concepts, and **Responsible Practices**, about 14. Both
flat.

### Eco personal care shop

| Type | Count | Tag fields | Other fields |
|---|---|---|---|
| `product` | 100 | `concerns` (3), `ingredients` (4), `values` (3), `routineStep` (one) | `store` (from Shopify, read-only), `certifications`, full ingredient list, image |
| `shopGuide` | 50 | `concerns` (3), `ingredients` (3), `values` (2) | date, image, products it mentions |
| `productVariant` | ~150 | none | `store` |
| `collection` | ~10 | none | `store` |

Taxonomies: **Skin and Hair Concerns**, about 20 concepts in 2 levels; **Key Ingredients**, about 25 in
2 levels; **Product Values**, about 10, flat; **Routine Steps**, about 10, flat.

- **A product's title is in `store.title`,** where Sanity Connect puts it, so the projection reads it
  from there. `shortDescription` and `body` are written by editors in Sanity, beside `store`.
- **Labeled edge case:** 10 of the 100 products have only Shopify's own description, with nothing
  written in Sanity. Many real stores start this way.

### University

| Type | Count | Tag fields | Other fields |
|---|---|---|---|
| `uniProgram` | 50 | `primaryField` (one), `relatedFields` (3) | degree, length, format, its courses |
| `uniCourse` | 100 | `subjects` (3) | course code, credits, level, its instructors |
| `uniResearcher` | 40 | `expertise` (5), `methods` (Research Methods branch, 4) | role, department |

Taxonomy: **Academic Subjects**, about 90 concepts, 3 levels, with Research Methods as one of its top
concepts.

### Patient education

| Type | Count | Tag fields | Other fields |
|---|---|---|---|
| `healthArticle` | 150 | `topics` (5), `primaryTopic` (one) | audience, sources, date reviewed, related articles, `demonstrationNotice` |

Taxonomy: **Health Topics**, about 300 concepts, 4 to 5 levels.

`demonstrationNotice` is read-only and always reads "Content for demonstration purposes only."

### Museum collection

| Type | Count | Tag fields | Other fields |
|---|---|---|---|
| `museumObject` | 1,085 | `themes` (5) | the museum's own record: accession number, department, type, culture, technique, date, link, credit; image |
| `museumExhibition` | 15 | `themes` (3) | dates, image, objects in it |

Taxonomy: **Collection Themes**, about 80 concepts, 3 levels.

- `body` is the museum's own description, with its markup converted.
- `shortDescription` is built from the museum's record, like a gallery label: "Painting, oil on canvas.
  United States, c. 1765."

## The projection

```groq
{
  _type == "skosConcept" => { prefLabel, definition, scopeNote, example },
  _type == "pastArticle" => { title, shortDescription, body },
  _type == "pastPost" => { title, shortDescription, body },
  _type == "pastPage" => { title, shortDescription, body },
  _type == "travelGuide" => { title, shortDescription, body },
  _type == "travelStory" => { title, shortDescription, body },
  _type == "product" => { "title": store.title, shortDescription, body },
  _type == "shopGuide" => { title, shortDescription, body },
  _type == "uniProgram" => { title, shortDescription, body },
  _type == "uniCourse" => { title, shortDescription, body },
  _type == "uniResearcher" => { title, shortDescription, body },
  _type == "healthArticle" => { title, shortDescription, body },
  _type == "museumObject" => { title, shortDescription, body },
  _type == "museumExhibition" => { title, shortDescription, body }
}
```

**Checked, with no searches:** AutoTag's own parser accepts it, and run as an ordinary query on `demo`
it returns the right fields, a product's title included. Whether Sanity embeds the renamed
`store.title` as expected is confirmed when the shop is first scored.

AutoTag also reads a changed document's text directly, from its **content fields**. Most types use the
default, `title` and `body`. `museumObject` adds `shortDescription`. `product` uses `shortDescription`
and `body`, because a content field can't be nested inside `store`.

## Choices to confirm

1. **Certifications are a checklist, not a taxonomy.** Whether a soap is certified organic is a fact to
   look up. AutoTag judges what text is *about*, and could tag a certification a product doesn't have.
   Product Values covers what a product stands for, such as refillable packaging. This is also the first
   entry for the guidance notes: don't auto-tag facts that have to be right.
2. **The museum's short description comes from its catalog data.** Many descriptions never say what the
   object is, so this gives AutoTag that context. The cost is some repeated wording, such as "oil on
   canvas," across many objects.
3. **Research Methods lives inside Academic Subjects,** as it does in Human Past, so the university can
   test a branch field without needing a second taxonomy.
4. **Four tag fields on a product, and three on a guide, may be more than an editor would want,** but the
   shop is the package meant to test exactly that.

## Found along the way

- **Content fields can't be nested,** so AutoTag can't read text that Sanity Connect puts in `store`. A
  store whose copy lives only in Shopify gives AutoTag nothing to shortlist from, and each changed
  product then costs one search per concept instead of a few. The ten products above will show how much
  it matters.
- **`best-practices-notes.md` is out of date:** it gives the default content field as `body`. The code
  now uses `title` and `body`.
