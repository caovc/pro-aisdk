import { resolve } from 'node:path'
import { createServer, normalizePath, type Plugin, type ViteDevServer } from 'vite'
import type { groups as LibraryGroups } from '../src/library'

const virtualId = 'virtual:gallery-catalog'
const resolvedId = '\0' + virtualId

export function galleryCatalog(): Plugin {
  let root: string
  let sourcePrefix: string
  let devServer: ViteDevServer | undefined

  return {
    name: 'fieldwork-gallery-catalog',
    configResolved(config) {
      root = config.root
      sourcePrefix = normalizePath(resolve(root, 'src')) + '/'
    },
    configureServer(server) { devServer = server },
    resolveId(id) { if (id === virtualId) return resolvedId },
    async load(id) {
      if (id !== resolvedId) return
      // In a production build the temporary server evaluates only the canonical registry.
      // It cannot recursively install this plugin or start an HTTP listener.
      const server = devServer ?? await createServer({
        root, configFile: false, appType: 'custom',
        optimizeDeps: { noDiscovery: true, include: [] },
        server: { middlewareMode: true, hmr: false, watch: null },
      })
      try {
        const { groups } = await server.ssrLoadModule('/src/library.ts') as { groups: typeof LibraryGroups }
        const index = groups.map(group => ({
          title: group.title,
          entries: group.entries.map(({ id, title, description, directory }) => ({ id, title, description, directory })),
        }))
        // Watch metadata supplied by family modules and their imported data, too.
        for (const file of server.environments.ssr.moduleGraph.fileToModulesMap.keys()) {
          if (file.startsWith(sourcePrefix) && /\.(?:tsx?|json)$/.test(file)) this.addWatchFile(file)
        }
        return 'export default ' + JSON.stringify(index)
      } finally {
        if (!devServer) await server.close()
      }
    },
    handleHotUpdate({ file, modules, server }) {
      if (!server.environments.ssr.moduleGraph.getModulesByFile(file)?.size) return
      const index = server.environments.client.moduleGraph.getModuleById(resolvedId)
      if (index) return [...modules, index]
    },
  }
}
