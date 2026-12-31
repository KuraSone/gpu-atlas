import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'

const folder = resolve('data/messages')
export const messageFiles = () => readdirSync(folder).map((file) => resolve(folder, file))

// { "topic.id": { zh, en } } from data/messages/<topic>.json.
export const readMessages = () =>
  Object.fromEntries(
    messageFiles().flatMap((file) =>
      Object.entries(JSON.parse(readFileSync(file, 'utf8'))).map(([id, message]) => [
        file.match(/([^/\\]+)\.json$/)[1] + '.' + id,
        message,
      ]),
    ),
  )

// The files keep both languages side by side. The page loads one language at a time.
export const messagesPlugin = () => ({
  name: 'gpu-atlas-messages',
  resolveId: (id) => (/^virtual:messages\/(zh|en)$/.test(id) ? '\0' + id : undefined),
  load(id) {
    const language = id.match(/^\0virtual:messages\/(zh|en)$/)?.[1]
    if (!language) return
    for (const file of messageFiles()) this.addWatchFile(file)
    const table = Object.fromEntries(
      Object.entries(readMessages()).map(([key, message]) => [key, message[language]]),
    )
    return 'export default JSON.parse(' + JSON.stringify(JSON.stringify(table)) + ')'
  },
})
