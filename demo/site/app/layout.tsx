import '@fontsource-variable/overpass/wght.css'
import './site.css'

import type {Metadata} from 'next'
import type {CSSProperties, ReactNode} from 'react'

import {iconUrl} from '../../icons.ts'
import {VisualEditing} from '../components/VisualEditing.tsx'
import {getEditing, settings} from './data.ts'

export const metadata: Metadata = {
  title: {default: settings.name, template: `%s | ${settings.name}`},
  description: settings.welcome,
  robots: {index: false, follow: false},
  icons: {icon: iconUrl('health')},
}

const {sign, signDeep, page, text, quiet, why} = settings.look
const look = {
  '--sign': sign,
  '--sign-deep': signDeep,
  '--page': page,
  '--text': text,
  '--quiet': quiet,
  '--why': why,
} as CSSProperties

export default async function Layout({children}: {children: ReactNode}) {
  const {on} = await getEditing()
  return (
    <html lang="en" style={look}>
      <body>
        {children}
        {on && <VisualEditing />}
      </body>
    </html>
  )
}
