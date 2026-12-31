'use client'

import {useRouter} from 'next/navigation'
import {useEffect, useRef} from 'react'

import {sent} from '../FindBox.tsx'
import {ASK_ID, blankId} from './places.ts'

/**
 * #### Keep Place
 * Keeps the keyboard where the work is. Opening a blank moves to its options, and choosing one or
 * closing them goes back to the blank, as does filling one by typing. Escape closes them. Without scripts the links all still
 * work, one page after another.
 */
export function KeepPlace({
  open,
  close,
  filled,
}: {
  open: string | null
  close: string
  /** The blank that typing just filled, and the word that did. */
  filled?: {question: string; typed: string}
}) {
  const router = useRouter()
  const before = useRef(open)
  useEffect(() => {
    const was = before.current
    before.current = open
    const byTyping = filled !== undefined && sent.word === filled.typed
    if (byTyping) sent.word = ''
    // Not on arriving at an address with a blank already open or filled.
    if (was === open && !byTyping) return
    const blank = byTyping ? filled.question : was
    const place = document.getElementById(open || !blank ? ASK_ID : blankId(blank))
    place?.focus({preventScroll: true})
    place?.scrollIntoView({block: open ? 'nearest' : 'center'})
  }, [open, filled])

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
