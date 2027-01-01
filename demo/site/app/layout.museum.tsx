import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-600.css'
import '@fontsource/ibm-plex-mono/latin-ext-400.css'
import '@fontsource/ibm-plex-mono/latin-ext-600.css'
import '@fontsource/young-serif/latin-400.css'
import '@fontsource/young-serif/latin-ext-400.css'
import './plan.css'

import type {Metadata} from 'next'
import type {ReactNode} from 'react'

import {iconUrl} from '../../icons.ts'
import {VisualEditing} from '../components/VisualEditing.tsx'
import {getEditing, settings} from './museum-data.ts'

export const metadata: Metadata = {
  title: {default: settings.name, template: `%s | ${settings.name}`},
  description: settings.welcome,
  robots: {index: false, follow: false},
  icons: {icon: iconUrl('museum')},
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
