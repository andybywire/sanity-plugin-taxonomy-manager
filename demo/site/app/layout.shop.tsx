import '@fontsource-variable/bricolage-grotesque/opsz.css'
import './sentence.css'

import type {Metadata} from 'next'
import type {ReactNode} from 'react'

import {iconUrl} from '../../icons.ts'
import {VisualEditing} from '../components/VisualEditing.tsx'
import {getEditing, settings} from './shop-data.ts'

export const metadata: Metadata = {
  title: {default: settings.name, template: `%s | ${settings.name}`},
  description: settings.welcome,
  robots: {index: false, follow: false},
  icons: {icon: iconUrl('shop')},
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
