import {definePlugin, type WorkspaceOptions} from 'sanity'
import {defineDocuments, defineLocations, presentationTool} from 'sanity/presentation'

import {articlePath, SITE_URL, sites, topicPath, type SiteSettings} from './site/settings'

/**
 * #### Site Presentation
 * The Presentation tool for a package that has a demo site (`./site`): an article or a concept
 * opens beside its page, and the page follows the changes made to it.
 *
 * The other packages' concepts share the dataset, so each is asked for by its own id.
 */
const sitePresentation = definePlugin<SiteSettings>(({article, conceptPrefix}) => ({
  name: 'demo-site-presentation',
  plugins: [
    presentationTool({
      previewUrl: {
        initial: SITE_URL,
        previewMode: {enable: '/api/draft-mode/enable', disable: '/api/draft-mode/disable'},
      },
      resolve: {
        mainDocuments: defineDocuments([
          {
            route: articlePath(':slug'),
            filter: `_type == "${article.type}" && slug.current == $slug`,
          },
          {
            route: topicPath(':slug'),
            resolve: ({params: {slug}}) => ({
              filter: '_type == "skosConcept" && _id in [$id, $slug]',
              params: {id: conceptPrefix + slug, slug},
            }),
          },
        ]),
        locations: {
          [article.type]: defineLocations({
            select: {title: 'title', slug: 'slug.current'},
            resolve: (doc) =>
              doc?.slug
                ? {locations: [{title: doc.title || 'Untitled', href: articlePath(doc.slug)}]}
                : null,
          }),
          skosConcept: defineLocations({
            select: {id: '_id', title: 'prefLabel'},
            resolve: (doc) => {
              // A draft's or a release's id has the published one at its end.
              const id: string | undefined = doc?.id?.split('.').at(-1)
              if (!id?.startsWith(conceptPrefix)) return null
              const href = topicPath(id.slice(conceptPrefix.length))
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
