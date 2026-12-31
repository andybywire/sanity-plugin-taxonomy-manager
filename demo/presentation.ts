import {definePlugin, type WorkspaceOptions} from 'sanity'
import {defineDocuments, defineLocations, presentationTool} from 'sanity/presentation'

import {siteUrl, sites} from './site/settings'

type Site = (typeof sites)[keyof typeof sites]

/** Where a field is: at a document's top, or in the object that Shopify's are synced to. */
const at = (object: string | undefined, field: string) => (object ? `${object}.${field}` : field)

/**
 * #### Site Presentation
 * The Presentation tool for a package that has a demo site (`./site`): a document or a concept
 * opens beside its page, and the page follows the changes made to it.
 *
 * The other packages' concepts share the dataset, so each is asked for by its own id.
 */
const sitePresentation = definePlugin<Site>(({paths, port, conceptPrefix, titlesIn = {}}) => ({
  name: 'demo-site-presentation',
  plugins: [
    presentationTool({
      previewUrl: {
        initial: siteUrl({port}),
        previewMode: {enable: '/api/draft-mode/enable', disable: '/api/draft-mode/disable'},
      },
      resolve: {
        mainDocuments: defineDocuments([
          ...Object.entries(paths.documents).map(([type, path]) => ({
            route: `${path}/:slug`,
            filter: `_type == "${type}" && ${at(titlesIn[type], 'slug.current')} == $slug`,
          })),
          {
            route: `${paths.concept}/:slug`,
            resolve: ({params: {slug}}) => ({
              filter: '_type == "skosConcept" && _id in [$id, $slug]',
              params: {id: conceptPrefix + slug, slug},
            }),
          },
        ]),
        locations: {
          ...Object.fromEntries(
            Object.entries(paths.documents).map(([type, path]) => [
              type,
              defineLocations({
                select: {
                  title: at(titlesIn[type], 'title'),
                  slug: at(titlesIn[type], 'slug.current'),
                },
                resolve: (doc) =>
                  doc?.slug
                    ? {locations: [{title: doc.title || 'Untitled', href: `${path}/${doc.slug}`}]}
                    : null,
              }),
            ]),
          ),
          skosConcept: defineLocations({
            select: {id: '_id', title: 'prefLabel'},
            resolve: (doc) => {
              // A draft's or a release's id has the published one at its end.
              const id: string | undefined = doc?.id?.split('.').at(-1)
              if (!id?.startsWith(conceptPrefix)) return null
              const href = `${paths.concept}/${id.slice(conceptPrefix.length)}`
              return {locations: [{title: doc?.title || 'Untitled', href}]}
            },
          }),
        },
      },
    }),
  ],
}))

/** #### With Sites: adds Presentation to the workspaces whose package has a demo site. */
export const withSites = (workspaces: WorkspaceOptions[]): WorkspaceOptions[] =>
  workspaces.map((workspace) => {
    const site = Object.values(sites).find(({package: {name}}) => workspace.name === `demo-${name}`)
    if (!site) return workspace
    return {...workspace, plugins: [...(workspace.plugins ?? []), sitePresentation(site)]}
  })
