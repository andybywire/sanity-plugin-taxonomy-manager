# Moving from a Custom Field

Instructions for replacing a custom field on `skosConcept` with Taxonomy Manager's built-in field of the same name. They're written for AI agents, and work as well for people.

## When this applies

Since version 6.6, these fields are built in: `exactMatch`, `closeMatch`, `broadMatch`, `narrowMatch`, and `relatedMatch`. Each is a list of URLs.

If `customConceptFields` defines a field with one of these names, the built-in field is used instead. The Studio still starts, a message in the browser console names the fields, and stored data isn't changed. The built-in field is hidden on concepts where it's empty, until `optionalFields: {mapping: true}` is set.

## Steps

1. Delete the custom field from `customConceptFields` in the Studio's configuration.
2. Set `optionalFields: {mapping: true}` in the same options object.
3. Check the stored data:

   ```groq
   *[_type == "skosConcept" && defined(exactMatch)]{_id, prefLabel, exactMatch}
   ```

4. Fix any shape other than a list of URLs, using the table below. Concepts that hold one can't be published until it's fixed.
5. Deploy the schema with `npx sanity schema deploy`, if anything checks content against it. Sanity's MCP server does, and refuses fields that the deployed schema doesn't have.

| If the field holds | The Studio says | What to do |
| --- | --- | --- |
| A list of URLs | Nothing. It's valid | Nothing |
| A single URL | `Expected type "Array", got "String"`, and perhaps `Can't be a duplicate` | Run the script below |
| A list of objects, such as `{label, url}` | `Expected type "String", got "Object"` | Run the script below. It keeps only the URLs |
| Text that isn't a URL | `Not a valid URL` | Replace each one with the concept's URI. A script can't work these out |

## Migration script

Save this in the Studio folder as `migrations/exact-match-to-list/index.ts`. For one of the other four fields, change `FIELD`. If the objects keep the URL under another key, change `url`.

```ts
// migrations/exact-match-to-list/index.ts
import {at, defineMigration, set} from 'sanity/migrate'

const FIELD = 'exactMatch'

// The URI in one stored value. Change `url` to the key your objects use.
const toUri = (value: any) => (typeof value === 'string' ? value : value?.url)
const isUri = (value: unknown) => typeof value === 'string' && /^https?:\/\//.test(value)

export default defineMigration({
  title: `Store ${FIELD} as a list of URIs`,
  documentTypes: ['skosConcept'],
  filter: `defined(${FIELD})`,
  migrate: {
    document(doc: any) {
      const stored = Array.isArray(doc[FIELD]) ? doc[FIELD] : [doc[FIELD]]
      const uris = stored.map(toUri)
      if (!uris.every(isUri)) {
        console.warn(`Skipped ${doc._id}: not every value has a URI`, doc[FIELD])
        return []
      }
      const isDone = Array.isArray(doc[FIELD]) && doc[FIELD].every(isUri)
      return isDone ? [] : at(FIELD, set([...new Set(uris)]))
    },
  },
})
```

Run it without changing anything, and read what it would do:

```sh
npx sanity migration run exact-match-to-list
```

Show the result to the person whose dataset it is, and get their approval. Then back up the dataset, and run it for real:

```sh
npx sanity dataset export production
npx sanity migration run exact-match-to-list --no-dry-run
```

The script changes drafts as well as published concepts. It skips any concept with a value it can't read as a URL, and names it in the output.
