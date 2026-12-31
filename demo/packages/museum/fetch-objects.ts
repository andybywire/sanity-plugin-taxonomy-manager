/**
 * Makes `data/objects.jsonl` from the Cleveland Museum of Art's open access API: records and
 * images it has released under CC0 (https://www.clevelandart.org/open-access).
 *
 *   node demo/packages/museum/fetch-objects.ts
 *
 * Run once: the file it wrote is kept, since the museum's records change daily and intended tags are
 * added to it by hand. It picks 1,085 objects with a real description, spread across departments.
 * `add-pictures.ts` then moves each picture's address into its `catalog`, with the work's real height.
 *
 * **Left out, by the words in each record:** human remains, burial goods, sacred objects of Indigenous
 * peoples, and works whose record suggests a contested history. It's a filter, not a judgment on each
 * object, so it leaves out some it needn't, and could miss one.
 */
import {createHash} from 'node:crypto'
import {existsSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'

const COUNT = 1085
const OUT = join(import.meta.dirname, 'data', 'objects.jsonl')
if (existsSync(OUT)) throw new Error(`${OUT} exists. Delete it first to fetch again.`)

const FIELDS =
  'id,accession_number,share_license_status,title,creation_date,culture,technique,department,type,description,creditline,url,images'
const LEFT_OUT =
  /\b(mumm(y|ies|ified)|coffin|sarcophag|shabt|ushabt|funera|burial|buried|tomb|grave(s|yard)?\b|cinerary|reliquar|relics?\b|human (bone|remains|hair|skull)|skull|scalp|kachina|katsina|medicine (man|bundle)|sacred bundle|ghost dance|ancestor figure|nkisi|benin|punitive|loot|plunder|repatriat|restitut|confiscat|nazi|khmer|angkor|cambodia|gandhara|bubon)/i
const INDIGENOUS = /\b(Native North America|Art of the Americas|Pacific|Oceani)/i
const SACRED = /\b(sacred|ceremon|ritual|spirit|shaman|mask|deity|god(dess)?|altar|offering)/i

type Artwork = {
  accession_number: string
  share_license_status: string
  title: string | null
  creation_date: string | null
  culture: string[] | null
  technique: string | null
  department: string | null
  type: string | null
  description: string | null
  creditline: string | null
  url: string | null
  images: {web?: {url?: string}} | null
}

const plain = (html: string) =>
  html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&amp;/g, '&')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
const order = (text: string) => createHash('sha256').update(text).digest('hex')
const slugOf = ({title, accession_number}: Artwork) =>
  `${title!
    .normalize('NFKD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .split('-')
    .filter(Boolean)
    .slice(0, 6)
    .join('-')}-${accession_number.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`.replace(/^-|-$/g, '')

const all = new Map<string, Artwork>()
const pages = await Promise.all(
  [0, 1000, 2000, 4000, 6000, 9000, 13000, 18000, 24000, 30000].map(async (skip) => {
    const url = `https://openaccess-api.clevelandart.org/api/artworks/?cc0&has_image=1&limit=1000&skip=${skip}&fields=${FIELDS}`
    const response = await fetch(url)
    if (!response.ok) throw new Error(`${response.status} for ${url}`)
    return ((await response.json()) as {data: Artwork[]}).data
  }),
)
for (const work of pages.flat()) all.set(work.accession_number, work)

const kept = [...all.values()].filter((work) => {
  const {title, description, department, culture, technique, share_license_status} = work
  if (share_license_status !== 'CC0' || !title || !description || !technique) return false
  const length = plain(description).join(' ').length
  if (length < 280 || length > 2500) return false
  const text = `${title} ${description} ${technique}`
  if (LEFT_OUT.test(text)) return false
  return (
    !(INDIGENOUS.test(`${department} ${culture}`) || department === 'African Art') ||
    !SACRED.test(text)
  )
})

// Round by round, one from each department, so the largest don't crowd out the rest.
const departments = new Map<string, Artwork[]>()
for (const work of kept.sort((a, b) =>
  order(a.accession_number) < order(b.accession_number) ? -1 : 1,
))
  departments.set(work.department!, [...(departments.get(work.department!) ?? []), work])
const chosen: Artwork[] = []
while (chosen.length < COUNT && [...departments.values()].some((list) => list.length > 0))
  for (const list of departments.values()) {
    const next = list.shift()
    if (next && chosen.length < COUNT) chosen.push(next)
  }

const lines = chosen
  .map((work) => {
    const culture = work.culture?.[0]?.split(',').slice(0, 2).join(',').trim() ?? ''
    const label = `${work.type}, ${work.technique!.split(';')[0].trim()}`
    return {
      slug: slugOf(work),
      title: plain(work.title!).join(' '),
      shortDescription: `${label}. ${[culture, work.creation_date].filter(Boolean).join(', ')}.`,
      paragraphs: plain(work.description!),
      fields: {
        catalog: {
          accessionNumber: work.accession_number,
          department: work.department,
          objectType: work.type,
          culture: work.culture?.join('; ') ?? '',
          technique: work.technique,
          creationDate: work.creation_date ?? '',
          creditLine: `The Cleveland Museum of Art, ${work.creditline ?? ''} ${work.accession_number}`,
          url: work.url,
        },
      },
      imageUrl: work.images?.web?.url ?? null,
    }
  })
  .sort((a, b) => (a.slug < b.slug ? -1 : 1))
writeFileSync(OUT, lines.map((line) => JSON.stringify(line) + '\n').join(''))
console.log(`${all.size} read, ${kept.length} fit, ${lines.length} written`)
console.log(
  Object.fromEntries(
    [...Map.groupBy(lines, (l) => l.fields.catalog.department)].map(([k, v]) => [k, v.length]),
  ),
)
