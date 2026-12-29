/**
 * #### Words People Type
 * Fifteen things a traveler might type into the year, and what each should offer first.
 * **Written before the feature was built,** and not changed to suit it. A miss may be a gap in
 * the vocabularies' names, in the matching, or in this list.
 */
export type TypedWord = {
  typed: string
  /**
   * What to offer first: a term or a guide by the last part of its address, a country by its
   * name, or a month. `null` where nothing should be.
   */
  offers: {term: string} | {guide: string} | {country: string} | {month: string} | null
  /** Others that should be offered too, by the same names. */
  also?: readonly string[]
  /** Others that would be a mistake to offer at all. */
  not?: readonly string[]
  why: string
}

export const typedWords: readonly TypedWord[] = [
  {typed: 'trekking', offers: {term: 'hiking'}, why: 'Another name, and the spec’s own example'},
  {
    typed: 'hikeing',
    offers: {term: 'hiking'},
    why: 'A misspelling, which only a hidden label can catch',
  },
  {
    typed: 'safari',
    offers: {term: 'wildlife-watching'},
    not: ['ethical-wildlife-viewing'],
    why: 'Another name, in the singular. The practice is a different thing',
  },
  {
    typed: 'wheelchair',
    offers: {term: 'accessibility'},
    why: 'What people type. No name of the term’s has it yet, so it needs a hidden label',
  },
  {
    typed: 'flight free',
    offers: {term: 'lower-carbon-transport'},
    why: 'The start of another name',
  },
  {
    typed: 'dark sky',
    offers: {term: 'stargazing'},
    not: ['dark-nights-in-the-namib'],
    why: 'Another name, in the singular. A guide that shares only one of the words isn’t a match',
  },
  {
    typed: 'plastic free',
    offers: {term: 'waste-reduction'},
    why: 'A hyphen in the name, and none in what’s typed',
  },
  {
    typed: 'walking',
    offers: {term: 'hiking'},
    also: ['walking-the-kumano-kodo'],
    why: 'Another name for a term, and the start of a guide’s own. The term leads',
  },
  {
    typed: 'night train',
    offers: {guide: 'night-trains-from-vienna'},
    not: ['stargazing'],
    why: 'A guide by name, in the singular',
  },
  {
    typed: 'Japan',
    offers: {country: 'Japan'},
    why: 'A country, with three guides. No guide’s name has it',
  },
  {typed: 'USA', offers: {country: 'United States'}, why: 'What most people call it'},
  {
    typed: 'October',
    offers: {month: 'October'},
    why: 'A month is a choice here, so it can be typed',
  },
  {
    typed: 'Galapagos',
    offers: {guide: 'the-galapagos-by-the-rules'},
    why: 'Typed without its accent, and not the first word of the name',
  },
  {
    typed: 'Scotland',
    offers: {guide: 'scotlands-west-highland-line'},
    also: ['up-helly-aa-shetlands-fire-festival'],
    why: 'Not a country in the guides, which say United Kingdom. One has it in its name, and one only in its region',
  },
  {
    typed: 'Machu Picchu',
    offers: null,
    why: 'No guide goes there. Saying so beats offering something near',
  },
]
