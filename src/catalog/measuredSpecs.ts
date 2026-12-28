import type {GPU} from './data'
import source from '../../data/sources/measured-specs.json'
import {valueIsOfficial} from './officialSpecs'

// Readings that users posted from their own devices. Every record keeps its tool, its reading and its link.
type Entry={value:number|string,tools:string[],count:number,reading?:string,urls:string[]}
const {specs:measured,gaps}=source as unknown as {specs:Record<string,Record<string,Entry>>,gaps:Record<string,Record<string,string>>}

// Runs last. NVIDIA listings always win, and modified cards need readings of their own.
export function measuredSpecs(g:GPU){
 if(g.modded)return g
 for(const [k,entry] of Object.entries(measured[g.id]??{})){
  if(valueIsOfficial(g,k)&&g.state[k]==='published')continue
  if(k==='codename'){
   if(g.codenames.join(' / ')!==entry.value)throw Error('实测代号不一致 '+g.id)
  }else if(k==='lanes')(g.attrs??={}).lanes=String(entry.value)
  else {
   // FP32 computed from the old boost clock follows the measured clock, and FP64 follows FP32.
   const old=g.values[k]
   if(k==='boost_mhz'&&old&&old!==entry.value&&g.state.fp32==='derived')for(const m of ['fp32','fp64'])
    if(g.state[m]==='derived'&&g.values[m]!=null){
     g.values[m]=Number((g.values[m]!*Number(entry.value)/old).toPrecision(5))
     g.evidence[m]=[...new Set([...g.evidence[m],...entry.urls])]
    }
   g.values[k]=Number(entry.value)
  }
  if(g.calculations)delete g.calculations[k]
  g.state[k]='measured'
  g.evidence[k]=entry.urls
 }
 g.sources=[...new Set(Object.values(g.evidence).flat())]
 return g
}
export function measuredReason(g:GPU,k:string){
 const entry=measured[g.id]?.[k]
 return entry?'用户实测，由 '+entry.tools.join('、')+' 读出，共 '+entry.count+' 份公开记录。'+(entry.reading??''):''
}
// Say what the search for user readings turned up when it could not settle a field.
export const measuredGap=(g:GPU,k:string)=>g.modded||g.state[k]==='derived'?'':gaps[g.id]?.[k]??''
