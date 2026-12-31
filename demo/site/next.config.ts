import {join} from 'node:path'

import type {NextConfig} from 'next'

import {sites} from './settings.ts'

/**
 * Five sites share this folder, and each build holds only one site's pages. The library's are
 * `page.tsx`, the catalog's `page.catalog.tsx`, the shop's `page.shop.tsx`, travel's
 * `page.travel.tsx` and the museum's `page.museum.tsx`, side by side in `app/`, and so on for the
 * layouts. Routes in plain `.ts` files are in all of them. Each builds in its own folder, so that
 * all can run at once. `run.ts` sets `DEMO_PACKAGE`.
 */
const others: Readonly<Record<string, NextConfig>> = {
  university: {distDir: '.next-university', pageExtensions: ['catalog.tsx', 'ts']},
  shop: {distDir: '.next-shop', pageExtensions: ['shop.tsx', 'ts']},
  travel: {distDir: '.next-travel', pageExtensions: ['travel.tsx', 'ts']},
  museum: {
    distDir: '.next-museum',
    pageExtensions: ['museum.tsx', 'ts'],
    // Its pictures stay on their own museum's server, which has each at one size. The site's
    // server asks for one when a page first shows it, and passes on a copy at the size it's drawn.
    images: {
      remotePatterns: [{protocol: 'https', hostname: sites.museum.source.pictures}],
      deviceSizes: [640, 900, 1300, 2000, 2900, 3400],
      imageSizes: [32, 64, 120, 200, 300, 440],
      qualities: [72],
      minimumCacheTTL: 60 * 60 * 24 * 30,
    },
  },
}
const site: NextConfig = others[process.env.DEMO_PACKAGE ?? ''] ?? {}

const config: NextConfig = {
  // The settings read `demo/registry.ts`, one folder up.
  turbopack: {root: join(import.meta.dirname, '..')},
  devIndicators: false,
  poweredByHeader: false,
  ...site,
}

export default config
