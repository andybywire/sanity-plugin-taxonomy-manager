import {LayerProvider, ThemeProvider} from '@sanity/ui'
import {buildTheme} from '@sanity/ui/theme'
import {ToastProvider} from '@sanity/ui/toast'
import {render, type RenderResult} from '@testing-library/react'
import {useMemo, type ContextType, type ReactElement, type ReactNode} from 'react'
import {LocaleContext} from 'sanity/_singletons'

const theme = buildTheme()

/** What a test can ask of the stack it renders in. */
export interface UiOptions {
  /**
   * Studio's locale, as Studio's `LocaleProvider` would give it: `en-US`
   * unless a test asks for another, or `null` for no Studio locale at all.
   */
  locale?: string | null
}

/**
 * Render a component inside the @sanity/ui provider stack (theme, layers,
 * toasts) and Studio's locale, so Studio UI primitives — popovers, portals,
 * toasts, dates — behave as they do in the Studio, without booting a full
 * Studio. Used by component interaction tests.
 */
export function renderWithUi(ui: ReactElement, {locale}: UiOptions = {}): RenderResult {
  return render(ui, {
    wrapper: ({children}) => <UiProviders locale={locale}>{children}</UiProviders>,
  })
}

/** The same stack as a standalone wrapper, for `renderHook`. */
export function UiProviders({
  children,
  locale = 'en-US',
}: {children: ReactNode} & UiOptions): ReactElement {
  const studioLocale = useMemo(() => (locale === null ? null : localeContext(locale)), [locale])
  const stack = (
    <ThemeProvider theme={theme}>
      <LayerProvider>
        <ToastProvider>{children}</ToastProvider>
      </LayerProvider>
    </ThemeProvider>
  )
  return studioLocale ? (
    <LocaleContext.Provider value={studioLocale}>{stack}</LocaleContext.Provider>
  ) : (
    stack
  )
}

/** Only the part of Studio's locale context the plugin reads: the current locale. */
function localeContext(id: string): NonNullable<ContextType<typeof LocaleContext>> {
  return {currentLocale: {id, title: id}, locales: []} as unknown as NonNullable<
    ContextType<typeof LocaleContext>
  >
}
