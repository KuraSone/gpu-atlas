import { defineConfig } from 'vitest/config'
import { messagesPlugin } from './scripts/messages.mts'

export default defineConfig({
  plugins: [messagesPlugin()],
  test: { include: ['tests/*.test.ts'] },
})
