/**
 * Lets Node run the plugin's own core from source, for `pnpm demo:test`: its files import each
 * other with no extension, which Node doesn't look for. Used with `--import`, beside
 * `--experimental-transform-types`. The other tools don't need it: `sanity exec` does both.
 */
import {registerHooks} from 'node:module'

registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context)
    } catch (error) {
      if (!specifier.startsWith('.')) throw error
      return nextResolve(`${specifier}.ts`, context)
    }
  },
})
