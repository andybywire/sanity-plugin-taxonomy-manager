import {join} from 'node:path'

import type {NextConfig} from 'next'

const config: NextConfig = {
  // The settings read `demo/registry.ts`, one folder up.
  turbopack: {root: join(import.meta.dirname, '..')},
  devIndicators: false,
  poweredByHeader: false,
}

export default config
