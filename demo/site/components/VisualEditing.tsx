'use client'

import {VisualEditing as Overlays, type HistoryAdapterNavigate} from '@sanity/visual-editing/react'
import {usePathname, useRouter, useSearchParams} from 'next/navigation'
import {Suspense, useCallback, useEffect, useMemo, useState} from 'react'

/**
 * #### Visual Editing
 * What joins the page to Studio's Presentation tool: it tells the tool which page is open, goes
 * where the tool says, and reads the page again when a document changes. This is what
 * `next-sanity` does, without the whole of Studio that it asks for as a peer.
 */
export function VisualEditing() {
  return (
    <Suspense>
      <Connected />
    </Suspense>
  )
}

function Connected() {
  const router = useRouter()
  const pathname = usePathname()
  const search = useSearchParams().toString()
  const [navigate, setNavigate] = useState<HistoryAdapterNavigate>()

  const history = useMemo(
    () => ({
      subscribe: (tell: HistoryAdapterNavigate) => {
        setNavigate(() => tell)
        return () => setNavigate(undefined)
      },
      update: ({type, url}: {type: 'push' | 'pop' | 'replace'; url: string}) => {
        if (type === 'pop') router.back()
        else router[type](url)
      },
    }),
    [router],
  )
  useEffect(() => {
    navigate?.({type: 'push', url: search ? `${pathname}?${search}` : pathname})
  }, [navigate, pathname, search])

  const refresh = useCallback(async () => {
    router.refresh()
    // Long enough for the tool to show that something is happening.
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }, [router])

  return <Overlays portal history={history} refresh={refresh} />
}
