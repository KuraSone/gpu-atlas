import {gpus,categories,architectures,type GPU} from './data'

export const groups=['scope','category','arch','memory'] as const
export type Group=typeof groups[number]
export const headings={scope:'配置类型',category:'产品类型',memory:'显存容量',arch:'GPU 架构'}
const singleForms={desktop:'桌面卡',laptop:'笔记本',PCIe:'PCIe 加速卡',SXM:'SXM 模块',HGX:'HGX 平台',MXM:'MXM 模块'}
export const isSingle=(id:string)=>Object.hasOwn(singleForms,id)
// 常用容量独立筛选，其余相邻容量按区间统计。
const memoryRanges=[[10,11],[64,72],[80,84],[94,96],[141,144]]
const memoryLabel=(n:number|null)=>{
 if(n==null)return '未收录容量'
 if(n<=6)return '6 GB 及以下'
 const range=memoryRanges.find(([lo,hi])=>n>=lo&&n<=hi)
 return (range?range.join('–'):n)+' GB'
}
const capacities=[...new Set(gpus.map(g=>g.values.memory_gb))]
 .sort((a,b)=>(a??Infinity)-(b??Infinity)).map(memoryLabel)
export const options:Record<Group,Record<string,string>>={
 scope:{single:'全部常规单卡',...singleForms,mod:'魔改版',multi:'多 GPU 显卡',superchip:'超级芯片'},
 category:categories,
 memory:Object.fromEntries(capacities.map(x=>[x,x])),arch:Object.fromEntries(architectures.map(x=>[x,x]))
}
function value(g:GPU,group:Group){
 if(group==='scope')return g.modded?'mod':g.form
 if(group!=='memory')return g[group]
 return memoryLabel(g.values.memory_gb)

}
export function matchesOption(g:GPU,group:Group,id:string){
 const item=value(g,group)
 return group==='scope'&&id==='single'?isSingle(item):item===id
}
export const emptyFilters={category:[],memory:[],arch:[],reported:false,query:''}
