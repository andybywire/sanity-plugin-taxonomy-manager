'use client'

import {useRouter} from 'next/navigation'
import {useEffect, useRef} from 'react'

/**
 * The word just sent from the box, until something is done with it. Kept outside the page, because
 * that redirects, and draws the page again. Empty on any address opened directly.
 */
export const sent = {word: ''}

/** Long enough that a word being typed asks once, and short enough to feel immediate. */
const PAUSE = 160

/**
 * #### Find Box
 * Where someone types a word. The server does the finding, so that hidden labels never reach
 * the browser: this only asks again as the word changes. Without scripts it's a plain form.
 */
export function FindBox({
  value,
  keep,
  label,
  placeholder,
  live = false,
  filled,
  action = '/',
}: {
  value: string
  /** The rest of the address, which typing keeps. */
  keep: Record<string, string>
  label: string
  placeholder?: string
  /** Whether what it finds is on this page, and can follow the typing. */
  live?: boolean
  /** The word that just filled a blank, and so has done its work. */
  filled?: string
  /** The page that says what a word finds. */
  action?: string
}) {
  const router = useRouter()
  const input = useRef<HTMLInputElement>(null)
  const waiting = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    // Choosing something empties the box. While it's being typed in, what's there is newer.
    if (input.current && document.activeElement !== input.current) input.current.value = value
  }, [value, filled])
  useEffect(() => () => clearTimeout(waiting.current), [])

  const address = (go = false) => {
    const find = input.current?.value.trim()
    const query = new URLSearchParams({
      ...keep,
      ...(find ? {find, ...(go ? {go: 'on'} : {})} : {}),
    }).toString()
    return query ? `${action}?${query}` : action
  }
  return (
    <form
      className="find"
      action={action}
      role="search"
      onSubmit={(event) => {
        event.preventDefault()
        clearTimeout(waiting.current)
        sent.word = input.current?.value.trim() ?? ''
        router.push(address(true), {scroll: !live})
      }}
    >
      <label htmlFor="find">{label}</label>
      <input
        ref={input}
        id="find"
        type="search"
        name="find"
        defaultValue={value}
        placeholder={placeholder}
        autoComplete="off"
        onChange={() => {
          if (!live) return
          clearTimeout(waiting.current)
          waiting.current = setTimeout(() => router.replace(address(), {scroll: false}), PAUSE)
        }}
      />
      {Object.entries(keep).map(([name, kept]) => (
        <input key={name} type="hidden" name={name} value={kept} />
      ))}
      {/* Asks for the blank to be filled, if there's only one thing the word can mean. */}
      <input type="hidden" name="go" value="on" />
      <button type="submit">Find</button>
    </form>
  )
}
