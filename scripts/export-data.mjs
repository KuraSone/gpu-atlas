import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {createServer} from 'vite'

const server=await createServer({configFile:false,optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,watch:null},appType:'custom'})
try {
 const {gpus,metrics,attributes}=await server.ssrLoadModule('/src/catalog/data.ts')
 const {inspectField}=await server.ssrLoadModule('/src/catalog/audit.ts')
 const fields=Object.entries({...metrics,...attributes})
 const ids=new Set()
 const rows=[['型号','形态','显存','架构','核心代号','配置ID','字段名','指标','状态','缺失原因','来源']]
 const summary={}
 for(const g of gpus){
  assert(g.id&&!ids.has(g.id),g.id)
  ids.add(g.id)
  for(const [key,label] of fields){
   const {kind,reason,value,urls}=inspectField(g,key)
   if(!g.modded&&['ai_tops','vendor_tensor','nvlink'].includes(key)){
    if(value!=null||g.state[key]==='not_applicable'){
     assert(urls.length&&urls.every(u=>g.sources.includes(u)&&/^https?:\/\//.test(u)),g.id+' '+key)
     assert.equal(value==null,g.state[key]==='not_applicable',g.id+' '+key)
    }
    if(key==='vendor_tensor'&&value!=null)assert.notEqual(g.state[key],'derived',g.id)
   }
   if(value!=null){
    if(key in metrics)assert(Number.isFinite(value),g.id+' '+key)
    if(g.calculations?.[key])assert(urls.length&&kind==='推算'&&typeof reason==='string'&&reason.trim()&&reason===g.calculations[key],g.id+' '+key)
    continue
   }
   assert(reason.trim()&&!/undefined|null/.test(reason),g.id+' '+key)
   summary[kind]=(summary[kind]??0)+1
   rows.push([g.name,g.form,g.mem,g.arch,g.codenames.join('/'),g.id,key,label,kind,reason,urls.join(' ')])
  }
 }
 const csv=rows.map(row=>row.map(x=>'"'+x.replaceAll('"','""')+'"').join(',')).join('\r\n')
 await writeFile('outputs/gpu-gaps.csv','\ufeff'+csv+'\r\n')
 await writeFile('outputs/gpu-atlas.json',JSON.stringify(gpus,null,2)+'\n')
 console.log(gpus.length,'款配置',fields.length,'个字段',summary)
} finally {
 await server.close()
}
