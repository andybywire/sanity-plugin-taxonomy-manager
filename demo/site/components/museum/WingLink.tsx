'use client'

import Link from 'next/link'
import {useRouter} from 'next/navigation'
import {useEffect, useRef, type ReactNode} from 'react'

import {coverSet, type Drawn} from '../../lib/picture.ts'

/** Whether a wing was just opened by hand, and not by an address. */
const chosen = {id: ''}

export type Ahead = {url: string; width: number; height: number; drawn: Drawn}

/**
 * #### Wing Link
 * Opens a wing. Pointing at it, or reaching it by keyboard, asks for what's in it: the page, and the
 * very copies of its rooms' pictures that the page will show.
 */
export function WingLink({
  href,
  ahead,
  isOpen,
  id,
  children,
}: {
  href: string
  ahead: readonly Ahead[]
  isOpen: boolean
  id: string
  children: ReactNode
}) {
  const router = useRouter()
  const asked = useRef(false)
  const ask = () => {
    if (asked.current || isOpen) return
    asked.current = true
    router.prefetch(href)
    for (const {drawn, ...picture} of ahead) {
      const {src, srcSet, sizes} = coverSet(picture, drawn)
      const image = new Image()
      image.sizes = sizes
      image.srcset = srcSet
      image.src = src
    }
  }
  return (
    <Link
      id={id}
      className={`card is-wing${isOpen ? ' is-open' : ''}`}
      href={href}
      scroll={false}
      prefetch={false}
      aria-expanded={isOpen}
      onPointerEnter={ask}
      onPointerDown={ask}
      onFocus={ask}
      onClick={() => (chosen.id = isOpen ? '' : id)}
    >
      {children}
    </Link>
  )
}

/**
 * #### Rooms
 * What's in an open wing. It's brought into sight when it's opened, since it's beneath the wings
 * and may be beneath the screen too.
 */
export function Rooms({wing, children}: {wing: string; children: ReactNode}) {
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (chosen.id !== wing || !panel.current) return
    chosen.id = ''
    const {top, bottom} = panel.current.getBoundingClientRect()
    if (bottom <= innerHeight) return
    const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches
    // As far as its end, or as far as keeps the wing's own name above it.
    scrollBy({
      top: Math.min(bottom - innerHeight, top - 180),
      behavior: isStill ? 'auto' : 'smooth',
    })
  }, [wing])
  return (
    <div ref={panel} className="rooms">
      {children}
    </div>
  )
}
