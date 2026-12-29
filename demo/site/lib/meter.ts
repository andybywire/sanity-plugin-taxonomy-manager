import type {Near} from './size.ts'

/**
 * How many CSS pixels a meter is on a wall, on a phone and on a wider screen. `--far` and `--close`
 * in `plan.css` say the same, and `checks/museum/wall.ts` holds them to it.
 */
export const METER: Readonly<Record<Near, {phone: number; wide: number}>> = {
  far: {phone: 110, wide: 240},
  close: {phone: 290, wide: 800},
}
