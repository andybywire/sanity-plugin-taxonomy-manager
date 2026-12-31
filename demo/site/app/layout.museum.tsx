import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-600.css'
import '@fontsource/ibm-plex-mono/latin-ext-400.css'
import '@fontsource/ibm-plex-mono/latin-ext-600.css'
import '@fontsource/young-serif/latin-400.css'
import '@fontsource/young-serif/latin-ext-400.css'
import './plan.css'

import type {Metadata} from 'next'
import type {ReactNode} from 'react'

import {VisualEditing} from '../components/VisualEditing.tsx'
import {getEditing, settings} from './museum-data.ts'

export const metadata: Metadata = {
  title: {default: settings.name, template: `%s | ${settings.name}`},
  description: settings.welcome,
  robots: {index: false, follow: false},
  icons: {
    // Four rooms, with doors between them.
    icon: `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path fill="#fff" d="M0 0h16v16H0z"/><path fill="#6e1127" d="M1.5 1.5h7v5h-7zM10 1.5h4.5v8H10zM1.5 8h7v6.5h-7zM10 11h4.5v3.5H10zM4 6h2v3H4zM8 10h3v2H8zM11.5 9h2v3h-2z"/></svg>')}`,
  },
}

export default async function Layout({children}: {children: ReactNode}) {
  const {on} = await getEditing()
  return (
    <html lang="en">
      <body>
        {children}
        {on && <VisualEditing />}
      </body>
    </html>
  )
}
