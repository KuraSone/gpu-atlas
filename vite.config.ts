import { catalogPlugin } from './scripts/catalog.mts'
import { hoverNeedsMouse } from './scripts/hover.mts'
import { messagesPlugin } from './scripts/messages.mts'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  base: './',
  plugins: [messagesPlugin(), catalogPlugin(), tailwindcss()],
  resolve: { alias: { '@': import.meta.dirname + '/src' } },
  css: { postcss: { plugins: [hoverNeedsMouse] } },
  server: { watch: { ignored: ['**/work/**'] } },
})
