/**
 * #### Words People Type
 * Fifteen things a visitor might type into the museum's box, and what each should offer first.
 * **Written before the feature was built,** and not changed to suit it. A miss may be a gap in
 * the vocabulary's names, in the matching, or in this list.
 */
export type TypedWord = {
  typed: string
  /**
   * What to offer first: a theme, a work or an exhibition by the last part of its address, or a
   * place by its name. `null` where nothing should be.
   */
  offers: {theme: string} | {work: string} | {exhibition: string} | {place: string} | null
  /** Others that should be offered too, by the same names. */
  also?: readonly string[]
  /** Others that would be a mistake to offer at all. */
  not?: readonly string[]
  why: string
}

export const typedWords: readonly TypedWord[] = [
  {
    typed: 'mermaid',
    offers: {theme: 'hybrid-creatures'},
    why: 'The spec’s own example. No name of the theme’s has it yet, so it needs one',
  },
  {
    typed: 'jewlery',
    offers: {theme: 'jewelry'},
    why: 'A misspelling, which only a hidden label can catch',
  },
  {
    typed: 'madonna',
    offers: {theme: 'virgin-and-child'},
    why: 'Another name, and the start of a longer one',
  },
  {
    typed: 'crucifixion',
    offers: {theme: 'passion-of-christ'},
    why: 'Another name. Works with it in their titles come after',
  },
  {typed: 'sword', offers: {theme: 'arms'}, also: ['sword-1919-69'], why: 'Another name, singular'},
  {typed: 'hercules', offers: {theme: 'heroic-deeds'}, why: 'A hero, as another name'},
  {
    typed: 'self portrait',
    offers: {theme: 'self-portraits'},
    not: ['ruler-portraits'],
    why: 'A hyphen in the name, and none in what’s typed',
  },
  {
    typed: 'lion',
    offers: {theme: 'big-cats'},
    not: ['pavilion-richelieu-louvre-paris-1991-160'],
    why: 'Another name, in the singular. A pavilion only has the letters in it',
  },
  {
    typed: 'dragons',
    offers: {theme: 'dragons'},
    also: ['here-be-dragons'],
    why: 'A theme, an exhibition and a dozen works. The theme leads',
  },
  {
    typed: 'weddings',
    offers: {theme: 'rites-of-passage'},
    why: 'Another name, for something the theme’s own name doesn’t suggest',
  },
  {typed: 'Korea', offers: {place: 'Korea'}, why: 'A culture, which is a fact and not a theme'},
  {
    typed: 'America',
    offers: {place: 'United States'},
    why: 'The museum’s records say both “America” and “United States”',
  },
  {typed: 'Egyptian', offers: {place: 'Egypt'}, why: 'The adjective. The records use the name'},
  {
    typed: 'death of dido',
    offers: {work: 'the-death-of-dido-1915-79-8'},
    why: 'A work, by part of its title',
  },
  {
    typed: 'Monet',
    offers: null,
    why: 'The records here have no field for who made a work. Saying so beats offering Money',
  },
]
