'use client'

import {useEffect, useRef} from 'react'

import {sent} from '../FindBox.tsx'

/**
 * #### Keep Place
 * Keeps someone where the change is. Choosing far down the page brings the first rows that fit
 * back into view. Choosing by typing moves the keyboard to what was found, since the offers it
 * was on have gone. Neither happens on arriving at an address.
 */
export function KeepPlace({choices, said}: {choices: string; said: string}) {
  const before = useRef({choices, said})
  useEffect(() => {
    const was = before.current
    before.current = {choices, said}
    const byTyping = said !== '' && (sent.word === said || said !== was.said)
    const isNew = choices !== was.choices || (byTyping && sent.word === said)
    if (byTyping && sent.word === said) sent.word = ''
    if (!isNew) return
    const found = document.getElementById('found')
    if (byTyping) found?.focus({preventScroll: true})
    const year = document.getElementById('year')
    if (year && (byTyping || year.getBoundingClientRect().top < 0)) year.scrollIntoView()
  }, [choices, said])
  return null
}
