import {useEffect, useState, type RefObject} from 'react'

/** How many rows a long list draws at first, and adds as its end comes near. */
export const ROWS_AT_A_TIME = 50

/** How far below what's in view the next rows are drawn, so scrolling doesn't catch up with them. */
const AHEAD = '400px 0px'

/**
 * #### Use Rows In View
 * How many of a long list's rows to draw (D128): the first
 * {@link ROWS_AT_A_TIME}, and as many again each time the list's end comes near.
 * A batch can be 1,000 documents, and each row keeps a live preview of its own:
 * drawn all at once, over 1,000 took the Staging Preview nearly two seconds to
 * open, and most of one to follow each change in Tune.
 *
 * Draw what `endRef` is given after the last row, while there is one. A browser
 * without `IntersectionObserver` gets every row.
 *
 * @param total - how many rows there are
 * @param root - what scrolls, when it isn't the pane
 */
export function useRowsInView(
  total: number,
  root?: RefObject<HTMLElement | null>,
): {shown: number; endRef: ((element: HTMLElement | null) => void) | null} {
  const [limit, setLimit] = useState(() =>
    typeof IntersectionObserver === 'undefined' ? Infinity : ROWS_AT_A_TIME,
  )
  const [end, setEnd] = useState<HTMLElement | null>(null)
  const more = limit < total

  // Watched afresh after each addition: an end that's still in view adds more.
  useEffect(() => {
    if (!end || !more) return undefined
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setLimit((n) => n + ROWS_AT_A_TIME)
      },
      {root: root?.current ?? null, rootMargin: AHEAD},
    )
    observer.observe(end)
    return () => observer.disconnect()
  }, [end, more, limit, root])

  return {shown: Math.min(limit, total), endRef: more ? setEnd : null}
}
