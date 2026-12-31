import { readFileSync, readdirSync } from 'node:fs'
import { basename, resolve } from 'node:path'
import type { Plugin } from 'vite'

type Message = Record<'zh' | 'en', string>
const folder = resolve('data/messages')
export const messageFiles = () => readdirSync(folder).map((file) => resolve(folder, file))

// { "topic.id": { zh, en } } from data/messages/<topic>.json.
export const readMessages = (): Record<string, Message> =>
  Object.fromEntries(
    messageFiles().flatMap((file) =>
      Object.entries<Message>(JSON.parse(readFileSync(file, 'utf8'))).map(([id, message]) => [
        basename(file, '.json') + '.' + id,
        message,
      ]),
    ),
  )

// The files keep both languages side by side. The page loads one language at a time.
export const messagesPlugin = (): Plugin => ({
  name: 'gpu-atlas-messages',
  resolveId: (id) => (/^virtual:messages\/(zh|en)$/.test(id) ? '\0' + id : undefined),
  load(id) {
    const language = id.match(/^\0virtual:messages\/(zh|en)$/)?.[1] as keyof Message | undefined
    if (!language) return
    for (const file of messageFiles()) this.addWatchFile(file)
    const table = Object.fromEntries(
      Object.entries(readMessages()).map(([key, message]) => [key, message[language]]),
    )
    return 'export default JSON.parse(' + JSON.stringify(JSON.stringify(table)) + ')'
  },
})
