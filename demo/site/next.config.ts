import {join} from 'node:path'

import type {NextConfig} from 'next'

/**
 * Four sites share this folder, and each build holds only one site's pages. The library's are
 * `page.tsx`, the catalog's `page.catalog.tsx`, the shop's `page.shop.tsx` and travel's
 * `page.travel.tsx`, side by side in `app/`, and so on for the layouts. Routes in plain `.ts` files are in all of them. Each builds
 * in its own folder, so that all can run at once. `run.ts` sets `DEMO_PACKAGE`.
 */
const others: Readonly<Record<string, NextConfig>> = {
  university: {distDir: '.next-university', pageExtensions: ['catalog.tsx', 'ts']},
  shop: {distDir: '.next-shop', pageExtensions: ['shop.tsx', 'ts']},
  travel: {distDir: '.next-travel', pageExtensions: ['travel.tsx', 'ts']},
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
