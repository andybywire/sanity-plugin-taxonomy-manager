/**
 * #### Studio Button
 * The size of the buttons in Studio's own chrome, such as Publish: 25px tall
 * (Andy, 2026-12-24). It's what Studio's `Button` sets on `@sanity/ui`'s, which
 * would be 33px by default. Spread it on a text button in AutoTag's views.
 */
export const STUDIO_BUTTON = {fontSize: 1, padding: 2, gap: 2} as const
