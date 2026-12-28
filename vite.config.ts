import {defineConfig} from 'vite'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  base: './',
  plugins: [tailwindcss()],
  resolve: {alias: {'@': import.meta.dirname + '/src'}},
  server: {watch: {ignored: ['**/work/**']}},
})
