import {metrics as catalogMetrics,attributes as catalogAttributes,unit,categories,type GPU} from './data'
import {inspectField} from './audit'

export function downloadCsv(rows: GPU[], t: (text: string) => string, nameOf: (gpu: GPU) => string) {
  const fields=Object.entries({...catalogAttributes,...catalogMetrics})
  const data=[
   [...['型号','分类','架构','核心代号','核心代号来源','显存','形态','魔改说明'].map(t),
    ...fields.flatMap(([k,title])=>[k in catalogMetrics?t(title)+' '+t(unit(k)):t(title),...['状态','来源','说明'].map(label=>t(title)+' '+t(label))]),t('来源')],
   ...rows.map(g=>[
    nameOf(g),t(categories[g.category]),g.arch,g.codenames.join(' / '),g.evidence.codename.join(' '),t(g.mem),g.form,g.modded?t(g.notes??''):'',
    ...fields.flatMap(([k])=>{
     const {value,kind,reason,urls}=inspectField(g,k)
     const status=value==null?(kind==='不适用'?'not_applicable':'unknown'):g.state[k]??'published'
     return [typeof value==='string'?t(value):value??'',status,urls.join(' '),value==null||status==='derived'||status==='measured'?t(reason):'']
    }),g.sources.join(' ')
   ])
  ]
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob(['\ufeff'+data.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')],{type:'text/csv'}));link.download='GPU-Atlas.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
