import { createServer } from 'vite'
import { messagesPlugin } from './messages.mjs'

// Load the TypeScript modules in Node, then close the server whether or not the task succeeds.
export async function withModules(task) {
  const server = await createServer({
    configFile: false,
    plugins: [messagesPlugin()],
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, hmr: false, watch: null },
    appType: 'custom',
  })
  try {
    return await task((path) => server.ssrLoadModule(path))
  } finally {
    await server.close()
  }
}
