'use client'

import Link from 'next/link'
import {useRouter} from 'next/navigation'
import {useRef, type ReactNode} from 'react'

import {coverSet, type Drawn} from '../../lib/picture.ts'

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
    >
      {children}
    </Link>
  )
}
