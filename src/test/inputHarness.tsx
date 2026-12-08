import {createRef, type ReactNode} from 'react'
import {vi} from 'vitest'

import type {ArrayHierarchyInput} from '../components/inputs/ArrayHierarchyInput'
import type {ReferenceHierarchyInput} from '../components/inputs/ReferenceHierarchyInput'

/**
 * Shared fixtures for the input-component jsdom tests. The components read Studio
 * hooks (`useClient`/`useFormValue`/`usePerspective`) that each test file stubs
 * via `vi.mock('sanity', …)`; this module supplies the bulky, mock-independent
 * pieces: a chainable client stub and field-props factories.
 */

/**
 * A Studio client stub that resolves the scheme lookup and no-ops mutations.
 * Pass `null` for a scheme the lookup does not find.
 */
export function fakeSchemeClient(
  scheme: Record<string, unknown> | null = {
    _id: 'scheme-x',
    _type: 'skosConceptScheme',
    title: 'Test Scheme',
  },
) {
  const client: Record<string, unknown> = {
    withConfig: () => client,
    fetch: vi.fn().mockResolvedValue({displayed: scheme}),
    patch: vi.fn(() => client),
    set: vi.fn(() => client),
    setIfMissing: vi.fn(() => client),
    append: vi.fn(() => client),
    commit: vi.fn().mockResolvedValue(undefined),
    create: vi.fn().mockResolvedValue(undefined),
    transaction: vi.fn(() => client),
  }
  return client as unknown as ReturnType<typeof import('sanity').useClient>
}

/**
 * A resolved field filter. Real `schemeFilter()`/`branchFilter()` resolve to a
 * single-argument function; the components treat a zero-arity filter as
 * misconfigured (`filter.length === 0`), so this keeps arity 1.
 */
export const filterFor =
  (params: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
  (_opts: unknown) =>
    Promise.resolve({filter: 'scheme-filter', params, ...extra})

/**
 * A field's props as Studio hands them to `components.field`: `children` is the
 * default input, already rendered, and `renderDefault` draws Studio's own field
 * — its title and validation — around whatever `children` it is given.
 */
const sharedProps = {
  level: 0,
  value: undefined,
  validation: [],
  presence: [],
  children: <div data-testid="default-input">default input</div>,
  renderDefault: ({title, children}: {title?: string; children?: ReactNode}) => (
    <div data-testid="default-field">
      <span>{title}</span>
      {children}
    </div>
  ),
}

/**
 * The field's own input props. The components save through `inputProps.onChange`
 * — the form's patch channel — so each props object gets a fresh spy to assert on.
 * `elementProps` are what the input spreads on the element Studio focuses, and
 * scrolls to, when the field's error is clicked in the Validation panel.
 */
const freshInputProps = () => ({
  onChange: vi.fn(),
  elementProps: {
    id: 'field-input',
    ref: createRef<HTMLElement>(),
    onFocus: vi.fn(),
    onBlur: vi.fn(),
    'aria-describedby': undefined,
  },
})

/** Minimal `ReferenceHierarchyInput` props. */
export function referenceFieldProps(overrides: Record<string, unknown> = {}) {
  return {
    ...sharedProps,
    inputProps: freshInputProps(),
    name: 'subject',
    title: 'Subject',
    path: ['subject'],
    schemaType: {jsonType: 'object', options: {filter: filterFor({schemeId: 'scheme-x'})}},
    ...overrides,
  } as unknown as Parameters<typeof ReferenceHierarchyInput>[0]
}

/** Minimal `ArrayHierarchyInput` props; the filter lives on `of[0].options`. */
export function arrayFieldProps(overrides: Record<string, unknown> = {}) {
  return {
    ...sharedProps,
    inputProps: freshInputProps(),
    name: 'topics',
    title: 'Topics',
    path: ['topics'],
    schemaType: {jsonType: 'array', of: [{options: {filter: filterFor({schemeId: 'scheme-x'})}}]},
    ...overrides,
  } as unknown as Parameters<typeof ArrayHierarchyInput>[0]
}
