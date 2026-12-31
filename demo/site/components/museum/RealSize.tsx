import type {Work} from '../../lib/museum.ts'
import {hung, length} from '../../lib/size.ts'
import type {View} from '../../lib/view.ts'
import {WhyLabel} from '../Why.tsx'

/** #### Real Size: how large a work is, in words. */
export function RealSize({work, view}: {work: Work; view: View}) {
  const real = hung(work)
  return (
    <section className="real-size" aria-labelledby="size">
      <h2 id="size">Real size</h2>
      <p>
        {real
          ? `About ${length(real.height)} high${
              real.width > 3 * real.height ? ` and ${length(real.width)} wide` : ''
            }.`
          : 'Not recorded.'}
      </p>
      <WhyLabel view={view}>
        {real
          ? `A fact, from the museum’s record: ${work.heightNote.toLowerCase() || 'its height'}`
          : work.heightNote || 'The museum’s record has no size that fits its picture'}
      </WhyLabel>
    </section>
  )
}
