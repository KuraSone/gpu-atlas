import { catalogPlugin } from './scripts/catalog.mjs'
import { messagesPlugin } from './scripts/messages.mjs'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  base: './',
  plugins: [messagesPlugin(), catalogPlugin(), tailwindcss()],
  resolve: { alias: { '@': import.meta.dirname + '/src' } },
  server: { watch: { ignored: ['**/work/**'] } },
})
