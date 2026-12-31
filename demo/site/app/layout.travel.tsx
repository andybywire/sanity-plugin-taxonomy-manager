import '@fontsource-variable/big-shoulders-display'
import '@fontsource-variable/instrument-sans'
import './year.css'

import type {Metadata} from 'next'
import type {ReactNode} from 'react'

import {VisualEditing} from '../components/VisualEditing.tsx'
import {getEditing, settings} from './travel-data.ts'

export const metadata: Metadata = {
  title: {default: settings.name, template: `%s | ${settings.name}`},
  description: settings.welcome,
  robots: {index: false, follow: false},
  icons: {
    // Three seasons, as the year draws them.
    icon: `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path fill="#ffd21f" d="M0 0h16v16H0z"/><path fill="#111" d="M1 2h7v3H1zM5 6.5h7v3H5zM8 11h7v3H8z"/></svg>')}`,
  },
}

export default async function Layout({children}: {children: ReactNode}) {
  const {on} = await getEditing()
  return (
    <html lang="en">
      <body>
        <link rel="preconnect" href="https://cdn.sanity.io" />
        {children}
        {on && <VisualEditing />}
      </body>
    </html>
  )
}
