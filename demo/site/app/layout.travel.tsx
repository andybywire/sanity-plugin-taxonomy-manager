import '@fontsource-variable/big-shoulders-display'
import '@fontsource-variable/instrument-sans'
import './year.css'

import type {Metadata} from 'next'
import type {ReactNode} from 'react'

import {iconUrl} from '../../icons.ts'
import {VisualEditing} from '../components/VisualEditing.tsx'
import {getEditing, settings} from './travel-data.ts'

export const metadata: Metadata = {
  title: {default: settings.name, template: `%s | ${settings.name}`},
  description: settings.welcome,
  robots: {index: false, follow: false},
  icons: {icon: iconUrl('travel')},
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
