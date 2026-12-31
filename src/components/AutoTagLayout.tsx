import type {ComponentType} from 'react'
import type {LayoutProps} from 'sanity'

import type {AutoTagConfig} from '../core/autoTag/config'

import {DocumentMatchProvider} from './DocumentMatchProvider'
import {SchemeRunProvider} from './SchemeRunProvider'

/**
 * #### Auto Tag Layout
 * The Studio's layout, wrapped in the scheme run's holder (D25), and in it the
 * holder of single documents' matches (D96). The layout is
 * the Studio's root UI component, so a run held here outlives every view, pane
 * and tool the user moves between, and ends only with the workspace or the
 * page.
 */
export function autoTagLayout(autoTag: AutoTagConfig): ComponentType<LayoutProps> {
  function AutoTagLayout(props: LayoutProps) {
    return (
      <SchemeRunProvider autoTag={autoTag}>
        <DocumentMatchProvider>{props.renderDefault(props)}</DocumentMatchProvider>
      </SchemeRunProvider>
    )
  }
  return AutoTagLayout
}
