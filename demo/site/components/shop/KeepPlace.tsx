'use client'

import {useRouter} from 'next/navigation'
import {useEffect, useRef} from 'react'

import {ASK_ID, blankId} from './places.ts'

/**
 * #### Keep Place
 * Keeps the keyboard where the work is. Opening a blank moves to its options, and choosing one or
 * closing them goes back to the blank. Escape closes them. Without scripts the links all still
 * work, one page after another.
 */
export function KeepPlace({open, close}: {open: string | null; close: string}) {
  const router = useRouter()
  const before = useRef(open)
  useEffect(() => {
    const was = before.current
    before.current = open
    // Not on arriving at an address with a blank already open.
    if (was === open) return
    const place = document.getElementById(open ? ASK_ID : blankId(was!))
    place?.focus({preventScroll: true})
    place?.scrollIntoView({block: open ? 'nearest' : 'center'})
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') router.push(close, {scroll: false})
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, close, router])
  return null
}
