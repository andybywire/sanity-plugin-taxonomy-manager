import {createClient} from '@sanity/client'
import {urlSearchParamPreviewPathname, validatePreviewUrl} from '@sanity/preview-url-secret'
import {draftMode} from 'next/headers'
import {redirect} from 'next/navigation'

import {DATASET, PROJECT_ID, siteUrl} from '../../../../settings.ts'
import {site} from '../../../site.ts'

/** A page of this site, whatever the address asked for: never another host. */
const pageOnly = (path: string | null | undefined) => {
  const home = siteUrl(site)
  const url = new URL(path || '/', home)
  return url.origin === home ? `${url.pathname}${url.search}` : '/'
}

/**
 * Studio's Presentation tool opens this first. With a token, it checks that a signed-in editor
 * sent the request, and the pages then show drafts. **Without one there's nothing to protect:**
 * the pages still open beside the Studio, showing what's published.
 */
export async function GET(request: Request) {
  const token = process.env.SANITY_API_READ_TOKEN
  let to = new URL(request.url).searchParams.get(urlSearchParamPreviewPathname)
  if (token) {
    const client = createClient({
      projectId: PROJECT_ID,
      dataset: DATASET,
      apiVersion: '2025-02-19',
      useCdn: false,
      token,
    })
    const {isValid, redirectTo} = await validatePreviewUrl(client, request.url)
    if (!isValid) return new Response('Open this page from the Presentation tool.', {status: 401})
    to = redirectTo ?? null
  }
  ;(await draftMode()).enable()
  redirect(pageOnly(to))
}
