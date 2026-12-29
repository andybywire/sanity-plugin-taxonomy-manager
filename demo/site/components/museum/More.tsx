'use client'

import Link from 'next/link'
import {useRouter} from 'next/navigation'
import {useEffect, useRef} from 'react'

/**
 * #### More
 * The rest of a long wall. It's asked for as the end comes near, and the address says how much is
 * hung, so that going back finds the same place. Without scripts it's a link.
 */
export function More({href, children}: {href: string; children: React.ReactNode}) {
  const router = useRouter()
  const link = useRef<HTMLAnchorElement>(null)
  useEffect(() => {
    if (!link.current) return
    const seen = new IntersectionObserver(
      ([{isIntersecting}]) => {
        if (!isIntersecting) return
        seen.disconnect()
        router.replace(href, {scroll: false})
      },
      {rootMargin: '1200px'},
    )
    seen.observe(link.current)
    return () => seen.disconnect()
  }, [href, router])
  return (
    <Link ref={link} className="more" href={href} replace scroll={false} prefetch={false}>
      {children}
    </Link>
  )
}
