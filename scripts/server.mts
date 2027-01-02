import { createServer } from 'vite'
import { messagesPlugin } from './messages.mts'

type Modules = {
  '/src/catalog/assemble.ts': typeof import('../src/catalog/assemble')
  '/src/catalog/audit.ts': typeof import('../src/catalog/audit')
  '/src/catalog/cardDetail.ts': typeof import('../src/catalog/cardDetail')
  '/src/catalog/data.ts': typeof import('../src/catalog/data')
  '/src/catalog/filters.ts': typeof import('../src/catalog/filters')
  '/src/catalog/games.ts': typeof import('../src/catalog/games')
  '/src/catalog/gameMemory.ts': typeof import('../src/catalog/gameMemory')
  '/src/catalog/hardware.ts': typeof import('../src/catalog/hardware')
  '/src/catalog/snapshot.ts': typeof import('../src/catalog/snapshot')
  '/src/catalog/sourceCategories.ts': typeof import('../src/catalog/sourceCategories')
  '/src/catalog/vendors.ts': typeof import('../src/catalog/vendors')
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
