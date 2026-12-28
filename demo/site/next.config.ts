import {join} from 'node:path'

import type {NextConfig} from 'next'

/**
 * Two sites share this folder, and each build holds only one site's pages. The library's are
 * `page.tsx` and the catalog's `page.catalog.tsx`, side by side in `app/`, and so on for the
 * layouts. Routes in plain `.ts` files are in both. Each builds in its own folder, so that both
 * can run at once. `run.ts` sets `DEMO_PACKAGE`.
 */
const site: NextConfig =
  process.env.DEMO_PACKAGE === 'university'
    ? {
        distDir: '.next-university',
        pageExtensions: ['catalog.tsx', 'ts'],
      }
    : {}

const config: NextConfig = {
  // The settings read `demo/registry.ts`, one folder up.
  turbopack: {root: join(import.meta.dirname, '..')},
  devIndicators: false,
  poweredByHeader: false,
  ...site,
}

export default config
