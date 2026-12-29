import {openTravels} from '../../lib/open.ts'
import {MONTHS} from '../../lib/season.ts'
import {sites} from '../../settings.ts'

/** Every guide's season as text, beside the months it's read into, to be read by someone else. */
const {
  reviewed: {guides},
} = await openTravels(sites.travel)
const unread = guides.filter(({season}) => season.months.length === 0)
for (const {title, season} of guides)
  console.log(
    `${title}\n    "${season.text}" -> ${season.months.map((month) => MONTHS[month].slice(0, 3)).join(' ') || 'NOT READ'}`,
  )
console.log(`${guides.length - unread.length} of ${guides.length} seasons read`)
console.log(
  MONTHS.map(
    (name, month) =>
      `${name.slice(0, 3)} ${guides.filter(({season}) => season.months.includes(month)).length}`,
  ).join(', '),
)
process.exitCode = unread.length > 0 ? 1 : 0
