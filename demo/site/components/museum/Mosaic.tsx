import Link from 'next/link'
import type {CSSProperties} from 'react'

import type {Work} from '../../lib/museum.ts'
import {viewHref, type View} from '../../lib/view.ts'
import {workPath} from './links.ts'
import {Cover} from './Picture.tsx'

/** How tall a row is at most, in CSS pixels, as `plan.css` has it. */
const TALL = {phone: 130, wide: 230}

/** #### Mosaic: works edge to edge, each row as tall as the next. */
export const Mosaic = ({works, view}: {works: readonly Work[]; view: View}) => (
  <ul className="mosaic">
    {works.map((work) => {
      const {width, height} = work.picture!
      // Nothing is so wide or so narrow that it can't be made out.
      const shape = Math.max(0.6, Math.min(2.4, width / height))
      return (
        <li key={work.id} style={{'--r': Math.round(shape * 1000) / 1000} as CSSProperties}>
          <Link href={viewHref(workPath(work), view)} prefetch={false}>
            <Cover
              picture={work.picture!}
              drawn={{
                phone: (TALL.phone * shape) / Math.max(1, shape),
                wide: (TALL.wide * shape) / Math.max(1, shape),
              }}
            />
            <span>
              {work.title}
              {work.by && <small>{work.by}</small>}
            </span>
          </Link>
        </li>
      )
    })}
  </ul>
)
