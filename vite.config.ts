import {defineConfig} from 'vite'
import tailwindcss from '@tailwindcss/vite'
export default defineConfig({base:'./',plugins:[tailwindcss()],resolve:{alias:{'@':process.cwd()}},server:{watch:{ignored:['**/work/**']}}})
