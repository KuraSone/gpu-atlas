import assert from 'node:assert/strict'
import {createServer} from 'vite'

// Exercise the same generated reasons and model variants used in the UI and CSV.
const server=await createServer({
 configFile:false,optimizeDeps:{noDiscovery:true},
 server:{middlewareMode:true,hmr:false,watch:null},appType:'custom'
})
try {
 const {gpus,attributes,metrics,categories,unit}=await server.ssrLoadModule('/src/catalog/data.ts')
 const {inspectField}=await server.ssrLoadModule('/src/catalog/audit.ts')
 const {translate,modelName}=await server.ssrLoadModule('/src/i18n/index.ts')
 const fields={...attributes,...metrics,codename:'核心代号'}
 const check=text=>assert.doesNotMatch(text,/[\p{Script=Han}，。]/u)
 for(const label of [...Object.values(fields),...Object.values(categories),...Object.keys(metrics).map(unit)]){
  check(translate(label))
 }
 for(const gpu of gpus){
  check(modelName(gpu.name))
  check(translate(gpu.detail))
  check(translate(gpu.notes??''))
  for(const key of Object.keys(fields)){
   const {kind,value,reason}=inspectField(gpu,key)
   check(translate(kind))
   check(translate(reason))
   if(typeof value==='string')check(translate(value))
  }
 }
 console.log('Checked English catalog translations for',gpus.length,'configurations.')
} finally {
 await server.close()
}
