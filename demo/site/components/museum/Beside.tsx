import type {CSSProperties} from 'react'

import type {Work} from '../../lib/museum.ts'
import {hung, length} from '../../lib/size.ts'
import type {View} from '../../lib/view.ts'
import {WhyLabel} from '../Why.tsx'
import {Figure, FIGURES} from './Figure.tsx'
import {Picture} from './Picture.tsx'

/** The tallest that's better beside a hand than a person. */
const HANDHELD = 0.45
/** The most room there is, in CSS pixels. */
const TALL = 300
const WIDE = 520

/** #### Beside: a work at its real size next to a person, or a hand where it's small. */
export function Beside({work, view}: {work: Work; view: View}) {
  const real = hung(work)
  if (!real)
    return (
      <section className="beside" aria-labelledby="size">
        <h2 id="size">Real size</h2>
        <p>Not recorded.</p>
        <WhyLabel view={view}>
          {work.heightNote || 'The museum’s record has no size that fits its picture'}
        </WhyLabel>
      </section>
    )
  const kind = Math.max(real.height, real.width) <= HANDHELD ? 'hand' : 'person'
  const figure = FIGURES[kind]
  const gap = figure.width * 0.35
  const meter = Math.min(
    TALL / Math.max(real.height, figure.height),
    WIDE / (real.width + figure.width + gap),
  )
  const wide = real.width * meter
  return (
    <section className="beside" aria-labelledby="size">
      <h2 id="size">Real size</h2>
      <div
        className="beside-drawing"
        aria-hidden="true"
        style={
          {
            '--all': real.width + figure.width + gap,
            '--most': `${Math.round((real.width + figure.width + gap) * meter)}px`,
            '--gap': gap,
            '--w': real.width,
            '--h': real.height,
            '--fw': figure.width,
            '--fh': figure.height,
          } as CSSProperties
        }
      >
        <Figure kind={kind} />
        <span className={`frame${work.picture ? '' : ' is-empty'}`}>
          {work.picture && <Picture picture={work.picture} drawn={{phone: wide, wide}} cropped />}
        </span>
      </div>
      <p>
        About {length(real.height)} high
        {real.width > 3 * real.height && ` and ${length(real.width)} wide`}, beside{' '}
        {kind === 'hand' ? 'a hand' : 'a person'} of {figure.said}.
      </p>
      <WhyLabel view={view}>
        A fact, from the museum’s record: {work.heightNote.toLowerCase() || 'its height'}
      </WhyLabel>
    </section>
  )
}
