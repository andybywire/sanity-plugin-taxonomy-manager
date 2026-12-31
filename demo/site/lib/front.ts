import type {Museum, Picture, Work} from './museum.ts'
import {shapeOf} from './size.ts'
import type {Concept} from './vocabulary.ts'

/**
 * #### Front
 * What the home page shows. One great work fills the first screen, and changes with each visit.
 * Then a picture for each wing, and for each room in it. **No picture is on the page twice.**
 */

/** Part of a picture, in shares of it, from the top left. */
export type Part = {x: number; y: number; width: number; height: number}

export type Great = {
  /** The work, by slug. */
  work: string
  /** What can never be cut off or covered: a face, or the detail that makes the picture. */
  keep: Part
  /** The same for a window that's narrower than it's tall, where there's less to see. */
  keepNarrow?: Part
  /** The picture without its margins or its mount. The whole of it, if there's none. */
  within?: Part
  /** The corner its themes are in. The other has the card. */
  doors: 'left' | 'right'
  /**
   * How far down a wide window to bring what matters, as a share of it. A third by default, which
   * is the middle of what's over the doors. Lower where it's beside them.
   */
  level?: number
}

/**
 * The great works, picked and framed by eye from every work with a theme, on 2026-12-30. Each needs a
 * theme to be shown. **To be one, a work has to:**
 *
 * - be striking at the full width of a screen, and large enough in its museum's picture to be sharp
 * - have nothing important cut off or covered, at any shape of window (`checks/museum/front.ts`)
 * - have at least one theme to go in by
 * - add to the spread: every wing, and many cultures and centuries, with no two alike side by side
 * - not be sacred to a living Indigenous people, or show human remains
 */
export const GREAT: readonly Great[] = [
  {
    work: 'coronation-of-the-virgin-1944-79',
    keep: {x: 0.47, y: 0.065, width: 0.33, height: 0.315},
    doors: 'left',
  },
  {
    work: 'in-the-surf-recto-2001-41-a',
    keep: {x: 0.33, y: 0.45, width: 0.26, height: 0.3},
    doors: 'right',
    level: 0.5,
  },
  {
    work: 'south-wind-clear-sky-from-thirty-1930-189',
    keep: {x: 0.62, y: 0.18, width: 0.22, height: 0.27},
    within: {x: 0.02, y: 0.028, width: 0.96, height: 0.945},
    doors: 'left',
  },
  {
    work: 'nereid-sea-nymph-from-a-hanging-1953-18',
    keep: {x: 0.41, y: 0.19, width: 0.19, height: 0.2},
    within: {x: 0.02, y: 0.02, width: 0.965, height: 0.93},
    doors: 'left',
  },
  {
    work: 'fight-between-a-tiger-and-a-1949-186',
    keep: {x: 0.28, y: 0.6, width: 0.25, height: 0.22},
    doors: 'right',
    level: 0.4,
  },
  {
    work: 'royal-reception-in-a-landscape-left-1956-10',
    keep: {x: 0.62, y: 0.41, width: 0.2, height: 0.12},
    within: {x: 0.06, y: 0.135, width: 0.88, height: 0.74},
    doors: 'left',
  },
  {
    work: 'violette-heymann-1926-1976',
    keep: {x: 0.62, y: 0.23, width: 0.24, height: 0.27},
    within: {x: 0.005, y: 0.005, width: 0.99, height: 0.99},
    doors: 'left',
  },
  {
    work: 'irises-1954-603-1',
    keep: {x: 0.58, y: 0.12, width: 0.24, height: 0.4},
    within: {x: 0.03, y: 0.1, width: 0.945, height: 0.8},
    doors: 'left',
  },
  {
    work: 'portrait-of-a-man-1940-539',
    keep: {x: 0.25, y: 0.255, width: 0.27, height: 0.255},
    doors: 'right',
    level: 0.5,
  },
  {
    work: 'wearing-blanket-1921-560',
    keep: {x: 0.32, y: 0.16, width: 0.42, height: 0.3},
    keepNarrow: {x: 0.42, y: 0.17, width: 0.2, height: 0.28},
    within: {x: 0.08, y: 0.13, width: 0.86, height: 0.74},
    doors: 'left',
  },
  {
    work: 'twilight-in-the-wilderness-1965-233',
    keep: {x: 0.32, y: 0.52, width: 0.4, height: 0.2},
    within: {x: 0.006, y: 0.01, width: 0.988, height: 0.98},
    doors: 'left',
  },
  {
    work: 'prayer-niche-mihrab-1962-23',
    keep: {x: 0.35, y: 0.25, width: 0.3, height: 0.17},
    within: {x: 0.045, y: 0.035, width: 0.92, height: 0.86},
    doors: 'left',
  },
  {
    work: 'church-street-el-1977-43',
    keep: {x: 0.4, y: 0.16, width: 0.23, height: 0.25},
    doors: 'left',
  },
  {
    work: 'draupadi-rescued-from-abduction-from-a-2018-189',
    keep: {x: 0.42, y: 0.2, width: 0.32, height: 0.25},
    within: {x: 0.08, y: 0.11, width: 0.86, height: 0.77},
    doors: 'left',
  },
  {
    work: 'red-figure-fish-plate-octopi-mullet-1985-50',
    keep: {x: 0.62, y: 0.19, width: 0.21, height: 0.21},
    within: {x: 0.1, y: 0.03, width: 0.81, height: 0.94},
    doors: 'left',
  },
  {
    work: 'gift-cover-fukusa-with-tale-of-1916-1319',
    keep: {x: 0.33, y: 0.24, width: 0.25, height: 0.16},
    within: {x: 0.025, y: 0.02, width: 0.945, height: 0.96},
    doors: 'left',
  },
  {
    work: 'bathers-playing-with-a-crab-1939-269',
    keep: {x: 0.46, y: 0.3, width: 0.2, height: 0.2},
    doors: 'left',
  },
  {
    work: 'diptych-with-twelve-apostles-st-paul-2023-4',
    keep: {x: 0.1, y: 0.53, width: 0.76, height: 0.13},
    keepNarrow: {x: 0.09, y: 0.53, width: 0.38, height: 0.13},
    within: {x: 0.06, y: 0.105, width: 0.89, height: 0.85},
    doors: 'left',
  },
  {
    work: 'leaping-trout-1973-142',
    keep: {x: 0.14, y: 0.36, width: 0.58, height: 0.26},
    keepNarrow: {x: 0.47, y: 0.36, width: 0.25, height: 0.22},
    within: {x: 0.015, y: 0.02, width: 0.97, height: 0.96},
    doors: 'left',
  },
  {
    work: 'green-tara-1970-156',
    keep: {x: 0.44, y: 0.31, width: 0.15, height: 0.15},
    within: {x: 0.02, y: 0.02, width: 0.96, height: 0.96},
    doors: 'left',
    level: 0.34,
  },
  {
    work: 'mount-sainte-victoire-1958-21',
    keep: {x: 0.35, y: 0.15, width: 0.35, height: 0.25},
    doors: 'left',
  },
  {
    work: 'royal-women-celebrating-diwali-1971-82',
    keep: {x: 0.32, y: 0.52, width: 0.24, height: 0.2},
    within: {x: 0.055, y: 0.06, width: 0.9, height: 0.875},
    doors: 'right',
    level: 0.38,
  },
  {
    work: 'womans-cloak-chyrpy-1916-1468',
    keep: {x: 0.44, y: 0.035, width: 0.16, height: 0.16},
    within: {x: 0.13, y: 0.01, width: 0.74, height: 0.97},
    doors: 'left',
    level: 0.5,
  },
  {
    work: 'still-life-with-birds-and-fruit-1955-140',
    keep: {x: 0.09, y: 0.22, width: 0.3, height: 0.27},
    within: {x: 0.015, y: 0.03, width: 0.97, height: 0.94},
    doors: 'right',
    level: 0.4,
  },
]

const WHOLE: Part = {x: 0, y: 0, width: 1, height: 1}

/** Its museum has each picture at 3,400 pixels wide too, under another name. */
export const largeUrl = ({url}: Picture): string => url.replace(/_web\.jpg$/, '_print.jpg')

/**
 * #### Framing
 * What the page's styles need to fill any window with the part of a picture that's within its
 * margins, and to bring what matters to the middle of what isn't covered. All in shares.
 */
export function framing({keep, keepNarrow, within = WHOLE}: Great, {width, height}: Picture) {
  const middle = (part: Part) => ({
    x: (part.x + part.width / 2 - within.x) / within.width,
    y: (part.y + part.height / 2 - within.y) / within.height,
  })
  return {
    within,
    shape: (width * within.width) / (height * within.height),
    wide: middle(keep),
    narrow: middle(keepNarrow ?? keep),
  }
}

/** The great works that can be shown now: those with a picture, and a theme to go in by. */
export const greatWorks = ({work}: Pick<Museum, 'work'>): {great: Great; work: Work}[] =>
  GREAT.flatMap((great) => {
    const found = work(great.work)
    return found?.picture && found.themes.length > 0 ? [{great, work: found}] : []
  })

/**
 * Rooms and wings whose picture was picked by eye, by the last part of each one's address. The
 * first that has the theme, and isn't on the page already, is used. **The rest go by the rule.**
 */
export const PICKED: Readonly<Record<string, readonly string[]>> = {
  people: ['portrait-of-a-man-possibly-girolamo-1950-250', 'lucy-2021-148'],
  'everyday-life': ['the-circus-1958-56', 'holiday-on-the-hudson-1933-2291'],
  'natural-world': ['fight-between-a-tiger-and-a-1949-186', 'outskirts-of-paris-1929-951'],
  'sacred-subjects': ['manjushri-1989-67', 'head-of-an-angel-1989-154'],
  'myth-and-legend': ['cupid-amor-1971-100', 'wisdom-and-destiny-1928-580'],
  'power-and-status': ['jug-1966-22', 'backrest-of-a-litter-1952-233'],
  'belief-in-practice': ['shinto-deity-1978-3-1', 'mold-for-a-eulogia-blessing-bread-1951-152'],
  'objects-in-use': [
    'plate-with-putto-masques-and-trophies-1923-1088',
    'teapot-with-pines-2022-162',
  ],
  childhood: [
    'portrait-of-the-artists-children-emma-2012-56-a',
    'laundress-and-her-child-aline-and-1977-167',
  ],
  nudes: ['the-thinker-1917-42', 'torso-of-a-kouros-1953-125'],
  portraits: ['lucy-2021-148', 'portrait-of-a-woman-judith-colman-1920-3919'],
  'ruler-portraits': ['george-iii-1952-17', 'head-of-gudea-ensi-of-lagash-1963-680'],
  'self-portraits': ['self-portrait-with-five-muses-2012-30', 'self-portrait-1980-266'],
  'romantic-love': [
    'aurora-and-cephalus-2002-101',
    'hermes-ordering-calypso-to-release-odysseus-1992-2',
  ],
  'city-life': ['fishmarket-2020-113', 'piazza-san-marco-venice-1962-169'],
  'domestic-life': ['the-ghost-story-1923-416', 'the-dutton-family-in-the-drawing-2023-122'],
  hardship: ['destitute-mother-and-child-in-winter-2013-257', 'the-bread-line-2015-161'],
  hunting: ['dish-with-king-hormizd-ii-or-1962-150', 'charger-depicting-a-boar-hunt-1942-623'],
  labor: ['a-builder-of-boats-1972-905', 'the-boatyard-1977-123'],
  'farm-work': [
    'the-apple-gatherers-1926-485',
    'beauties-harvesting-bracken-from-the-series-2017-69',
  ],
  'industrial-work': ['the-pie-wagon-1953-371', 'pont-de-buis-on-the-doufine-1996-242'],
  leisure: ['reading-1950-89', 'the-circus-1958-56'],
  dance: ['dancing-sailors-1980-9', 'peasant-couple-dancing-1993-190'],
  games: [
    'the-dutton-family-in-the-drawing-2023-122',
    'the-biglin-brothers-turning-the-stake-1927-1984',
  ],
  music: ['lyre-ndongo-endongo-entongoli-or-kissar-1929-346', 'the-power-of-music-1991-110'],
  animals: ['statue-of-heqat-the-frog-goddess-1976-5', 'three-part-pitcher-1942-1081'],
  'big-cats': ['vessel-jaguar-1969-108', 'feline-pendant-2015-11'],
  birds: ['a-rooster-and-turkey-fighting-1986-59', 'bird-shaped-vessel-1948-458'],
  horses: ['trooper-of-the-plains-1868-1979-136', 'horse-shaped-drinking-vessel-1964-41'],
  flowers: ['pair-of-vases-1944-184', 'morning-glory-with-black-1958-42'],
  landscape: ['pollard-willow-1980-237', 'the-old-road-to-the-sea-1938-333'],
  gardens: ['portrait-of-an-qi-1971-17', 'the-gardener-1948-176-1'],
  mountains: ['south-wind-clear-sky-from-thirty-1930-189', 'a-home-in-the-wilderness-1970-162'],
  seascapes: ['harbor-of-boston-with-the-city-2004-35', 'capri-1975-4'],
  seasons: ['the-red-kerchief-1958-39', 'viewing-cherry-blossoms-at-gotenyama-2026-46'],
  'still-life': ['still-life-with-birds-and-fruit-1955-140', 'roses-in-a-vase-1941-14'],
  'buddhist-figures': ['virupa-1972-96', 'the-fourth-king-of-hell-2019-224'],
  bodhisattvas: ['green-tara-1970-156', 'standing-bodhisattva-1997-11'],
  buddhas: [
    'tantric-buddha-vairochana-as-vajrasattva-1989-104',
    'stele-with-shakyamuni-and-maitreya-1993-108',
  ],
  'christian-subjects': ['adoration-of-the-shepherds-1968-100', 'head-of-an-angel-1989-154'],
  'passion-of-christ': ['christ-on-the-cross-1952-222', 'crucified-christ-1982-127'],
  saints: ['saint-mary-magdalen-1988-108', 'diptych-with-twelve-apostles-st-paul-2023-4'],
  'virgin-and-child': ['virgin-and-child-with-saints-1966-237-a', 'virgin-and-child-1934-29'],
  'guardian-deities': ['a-heavenly-general-one-of-the-1988-53', 'heraldic-lion-1982-146'],
  'hebrew-bible-stories': ['samson-1972-50', 'noah-the-eve-of-the-deluge-1972-119'],
  'hindu-deities': ['vishnu-with-shri-and-bhu-1963-104', 'krishna-summoning-the-cows-1989-339'],
  allegories: ['sculptress-1986-136', 'amor-caritas-1923-726'],
  'classical-myths': [
    'calliope-muse-of-epic-poetry-2003-6-4',
    'charger-depicting-a-boar-hunt-1942-623',
  ],
  'bacchic-revels': ['red-figure-bell-krater-mixing-vessel-1989-73', 'dancing-satyr-1992-352-1'],
  'heroic-deeds': ['plaque-depicting-the-trojan-horse-from-1974-40', 'hercules-1987-2'],
  dragons: ['bowl-with-dragon-roundels-2022-237', 'plate-with-relief-dragon-among-clouds-1961-92'],
  'hybrid-creatures': ['mirror-support-siren-1967-204', 'basin-with-feathered-serpent-1965-20'],
  'literary-scenes': [
    'the-bag-of-gold-which-he-1962-279-306-a',
    'cordelia-parting-from-her-sisters-2013-261',
  ],
  spirits: ['demon-intoning-the-name-of-the-1991-77', 'and-now-they-never-meet-in-1954-651'],
  commemoration: [
    'george-washington-at-princeton-1917-946',
    'medal-commemorating-commodore-oliver-hazard-perry-1916-1868-a',
  ],
  rulership: [
    'royal-round-tent-made-for-muhammad-2014-388-1',
    'royal-round-tent-made-for-muhammad-2014-388-4',
  ],
  'court-life': [
    'royal-women-celebrating-diwali-1971-82',
    'hulagu-khan-giving-a-feast-and-2013-304',
  ],
  regalia: ['coronet-orikogbofo-1998-278', 'disk-pendant-akrafok-nmu-1935-310'],
  'status-symbols': ['plate-with-the-arms-of-the-1942-626', 'trophy-cup-1968-30-a'],
  war: ['the-brierwood-pipe-1944-524', 'warrior-figurine-with-shield-1990-178'],
  arms: ['corinthian-helmet-1926-54', 'helmet-1916-1502'],
  'battle-scenes': ['sindhu-raga-2004-110', 'how-the-french-king-made-war-1960-30'],
  'ancestor-veneration': [
    'cho-jae-ho-from-punhyang-cho-1999-15-2',
    'nursing-woman-with-child-1961-198',
  ],
  divination: ['ifa-diviners-necklace-odigba-ifa-1995-23'],
  masquerade: [
    'closed-sallet-with-grotesque-face-schembart-1916-1646',
    'headdress-zigiren-w-nd-1964-376',
  ],
  protection: ['frog-amulet-1980-123', 'pendant-1987-1'],
  'rites-of-passage': [
    'bridal-robe-hwarot-1918-552',
    'somebodys-luggage-miniature-wedding-album-of-2015-51',
  ],
  worship: ['parshva-1961-419', 'temple-relief-of-a-deity-1972-45'],
  'altar-furnishings': ['communion-cup-1980-79', 'hexafoil-shaped-table-with-mother-of-2026-4'],
  offerings: ['square-wine-container-fangyou-1963-103', 'a-night-scene-of-shiva-puja-2013-350'],
  pilgrimage: [
    'mold-for-a-eulogia-blessing-bread-1951-152',
    'mandala-of-the-three-shrines-at-1953-16',
  ],
  'private-devotion': [
    'a-ruler-seated-on-a-terrace-2018-135',
    'hours-of-charles-the-noble-king-1964-40-312-a',
  ],
  adornment: ['pendant-1987-1', 'cosmetic-vessel-1982-3'],
  clothing: ['womans-bridal-dress-tabard-2005-135-3', 'chasuble-1916-1441'],
  grooming: ['mirror-1950-7', 'caryatid-mirror-1983-196'],
  jewelry: ['animal-headed-figure-pendant-1948-18', 'pair-of-earrings-or-hair-ringlets-1968-102'],
  dining: ['dish-1915-712', 'qingbai-ware-bowl-with-cover-2020-173-1'],
  'tea-drinking': [
    'teapot-with-pines-2022-162',
    'black-glazed-teabowl-with-incised-characters-2020-175',
  ],
  'wine-drinking': ['red-figure-column-krater-mixing-vessel-1924-197', 'wine-vessel-jia-1989-150'],
  furnishing: ['empire-table-lamp-2018-264', 'cabinet-1984-177'],
  learning: [
    'figure-45-contraction-electrique-forte-des-2018-7',
    'pomona-britannica-no-72-amicua-melon-2020-167',
  ],
  calligraphy: [
    'albarello-jar-with-an-aphorism-1996-298',
    'persian-couplets-recto-sleeping-youth-verso-1944-494',
  ],
  'preparatory-studies': [
    'three-studies-of-a-woman-wearing-1987-31',
    'head-of-a-female-figure-in-2008-363',
  ],
  'scholars-studio': [
    'books-and-scholars-accoutrements-2011-37',
    'dog-shaped-paperweight-1987-160',
  ],
  trade: ['tremissis-of-honorius-obverse-1968-51-a', 'study-of-a-tulip-wit-en-2020-130'],
  money: [
    'tetradrachm-owl-crescent-moon-olive-branch-1920-267-b',
    'electrotype-replica-of-tetradrachm-owl-panathenaic-1916-977-b',
  ],
  'export-goods': ['wearing-blanket-1921-560', 'a-couple-from-the-series-costumes-2001-164'],
}

/**
 * Where to look in a few pictures, by accession number, where the usual place cuts off a face when
 * the picture is cropped to fill a card.
 */
export const FOCUS: Readonly<Record<string, string>> = {
  '1991.77': '50% 48%',
  '1989.104': '50% 14%',
  '1972.96': '50% 8%',
  '1963.104': '50% 18%',
  '1962.279.306.a': '50% 45%',
  '1952.222': '50% 8%',
  '1929.346': '50% 60%',
  '1989.67': '50% 40%',
}

/** Which types of work say what they show at a glance, and which are mostly text. */
const AT_A_GLANCE: Readonly<Record<string, number>> = {
  Painting: 0.25,
  Sculpture: 0.2,
  Jewelry: 0.2,
  Ceramic: 0.15,
  Metalwork: 0.15,
  Manuscript: -0.1,
  'Bound Volume': -0.25,
}

/** How well a work stands for a theme: it's most of what the work is about, and easy to see. */
const standsFor = (work: Work, theme: Concept): number =>
  0.8 / Math.max(1, work.themes.length) +
  (work.themes[0] === theme ? 0.4 : 0) -
  Math.abs(Math.log(shapeOf(work) / 1.05)) * 0.5 +
  (AT_A_GLANCE[work.record.type] ?? 0)

/** #### Best For: works that could stand for a theme, the best first. */
export function bestFor({within, directly, work}: Museum, theme: Concept): Work[] {
  const all = within(theme)
  const own = directly(theme)
  const picked = (PICKED[theme.slug] ?? []).flatMap((slug) => {
    const found = work(slug)
    return found && all.includes(found) ? [found] : []
  })
  const ruled = [...(own.length > 0 ? own : all)].sort(
    (a, b) => standsFor(b, theme) - standsFor(a, theme) || a.slug.localeCompare(b.slug, 'en'),
  )
  return [...new Set([...picked, ...ruled, ...all])].filter(({picture}) => picture)
}

/** #### Lead Of: the one of some works that's best to look at large, whatever it shows. */
export const leadOf = (works: readonly Work[]): Work | undefined =>
  works
    .filter(({picture}) => picture)
    .map((work, at) => ({
      work,
      // An exhibition's list has its first ones first, and that decides between two much alike.
      score:
        (AT_A_GLANCE[work.record.type] ?? 0) * 2 -
        Math.abs(Math.log(shapeOf(work) / 1.05)) -
        at * 0.02,
    }))
    .sort((a, b) => b.score - a.score)[0]?.work

/**
 * #### Pictures For
 * One work for each theme that has any, and none of them twice. Those with the least to choose
 * from choose first. A theme with nothing left has no picture.
 *
 * @param taken - works that are on the page already
 */
export function picturesFor(
  museum: Museum,
  themes: readonly Concept[],
  taken: ReadonlySet<Work>,
): Map<Concept, Work> {
  const used = new Set(taken)
  const pictures = new Map<Concept, Work>()
  const isPicked = ({slug}: Concept) => Number(slug in PICKED)
  const inTurn = [...themes].sort(
    (a, b) => isPicked(b) - isPicked(a) || museum.within(a).length - museum.within(b).length,
  )
  for (const theme of inTurn) {
    const found = bestFor(museum, theme).find((work) => !used.has(work))
    if (!found) continue
    used.add(found)
    pictures.set(theme, found)
  }
  return pictures
}

/** Every theme beneath the top ones, each once, in the vocabulary's order. */
export const roomThemes = ({vocabulary}: Pick<Museum, 'vocabulary'>): Concept[] => [
  ...new Set(
    vocabulary.tops.flatMap(({narrower}) => narrower.flatMap((room) => [room, ...room.narrower])),
  ),
]

/** #### Shuffled: every work with a picture, in an order that mixes them and never changes. */
export const shuffled = (works: readonly Work[]): Work[] => {
  const place = ({slug}: Work) =>
    [...slug].reduce((hash, one) => Math.imul(hash ^ one.charCodeAt(0), 16777619) >>> 0, 2166136261)
  return works.filter(({picture}) => picture).sort((a, b) => place(a) - place(b))
}
