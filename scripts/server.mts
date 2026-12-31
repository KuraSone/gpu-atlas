import { createServer } from 'vite'
import { messagesPlugin } from './messages.mts'

type Modules = {
  '/src/catalog/assemble.ts': typeof import('../src/catalog/assemble')
  '/src/catalog/audit.ts': typeof import('../src/catalog/audit')
  '/src/catalog/chipCatalog.ts': typeof import('../src/catalog/chipCatalog')
  '/src/catalog/data.ts': typeof import('../src/catalog/data')
  '/src/catalog/details.ts': typeof import('../src/catalog/details')
  '/src/catalog/filters.ts': typeof import('../src/catalog/filters')
  '/src/catalog/gameArchitecture.ts': typeof import('../src/catalog/gameArchitecture')
  '/src/catalog/gameFilters.ts': typeof import('../src/catalog/gameFilters')
  '/src/catalog/gameMemory.ts': typeof import('../src/catalog/gameMemory')
  '/src/catalog/games.ts': typeof import('../src/catalog/games')
  '/src/catalog/ladders.ts': typeof import('../src/catalog/ladders')
  '/src/catalog/links.ts': typeof import('../src/catalog/links')
  '/src/catalog/shown.ts': typeof import('../src/catalog/shown')
  '/src/catalog/snapshot.ts': typeof import('../src/catalog/snapshot')
  '/src/catalog/sourceCategories.ts': typeof import('../src/catalog/sourceCategories')
  '/src/catalog/specWriter.ts': typeof import('../src/catalog/specWriter')
  '/src/catalog/useCatalog.ts': typeof import('../src/catalog/useCatalog')
  '/src/catalog/vendors.ts': typeof import('../src/catalog/vendors')
  '/src/catalog/videoOutputs.ts': typeof import('../src/catalog/videoOutputs')
  '/src/i18n/index.ts': typeof import('../src/i18n/index')
}
export type Load = <Path extends keyof Modules>(path: Path) => Promise<Modules[Path]>

// Load the page's modules in Node, then close the server whether or not the task succeeds.
export async function withModules<T>(task: (load: Load) => Promise<T>) {
  const server = await createServer({
    configFile: false,
    plugins: [messagesPlugin()],
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, hmr: false, watch: null },
    appType: 'custom',
  })
  try {
    return await task(
      async <Path extends keyof Modules>(path: Path) => (await server.ssrLoadModule(path)) as Modules[Path],
    )
  } finally {
    await server.close()
  }
}
