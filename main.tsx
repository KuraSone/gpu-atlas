import {useState,useLayoutEffect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {Moon,Sun,Info,Search,SlidersHorizontal,RotateCcw,Plus,Check,Download,ArrowDownWideNarrow,ArrowUpNarrowWide,X,ExternalLink,ChevronLeft,ChevronRight,ChevronDown} from 'lucide-react'
import {Button} from './components/ui/button'
import {metrics as catalogMetrics,attributes as catalogAttributes,unit,gpus,categories,architectures,type GPU} from './data'
import {initialLanguage,modelName,preference,translate} from './i18n'
import Card from './Card'
import './main.css'
import {inspectField} from './audit.mjs'
// The catalog and CSV retain the full schema. Only the UI uses this list.
const defaultMetric='fp32'
const visibleKeys=[defaultMetric,'tf32','fp16_acc32','bf16_acc32','memory_gb','bandwidth_GBps']
const metrics=Object.fromEntries(visibleKeys.map(k=>[k,catalogMetrics[k]]))
const notes=[
 ['算力','默认按 FP32 单精度峰值排序。TF32 单独列出 Tensor Core 峰值。FP16 和 BF16 按 FP32 累加口径展示。各项均为稠密理论峰值，实际训练和推理速度取决于模型、精度和算子。'],
 ['显存','容量和带宽按对应配置记录。多 GPU 板卡按整板统计，各 GPU 显存独立。'],
 ['来源与标记','* 表示推算或换算，† 表示第三方参考值。天梯只列有值的配置。可在规格库点击型号，查看缺失原因和推算依据。'],
 ['完整数据','导出 CSV 可查看所选配置的全部参数、状态和来源。']
]
const fmt=(g:GPU,k:string)=>g.attrs?.[k]??g.values[k]?.toLocaleString('en-US',{maximumFractionDigits:3})??inspectField(g,k).kind
const names=['算力天梯','规格库','显卡对比']
const titles=['NVIDIA 显卡天梯榜','NVIDIA 显卡规格库','显卡对比']
const groups=['scope','category','arch','memory'] as const
type Group=typeof groups[number]
const headings={scope:'配置类型',category:'产品类型',memory:'显存容量',arch:'GPU 架构'}
const singleForms={desktop:'桌面卡',laptop:'笔记本',PCIe:'PCIe 加速卡',SXM:'SXM 模块',HGX:'HGX 平台',MXM:'MXM 模块'}
const isSingle=(id:string)=>Object.hasOwn(singleForms,id)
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
const options:Record<Group,Record<string,string>>={
 scope:{single:'全部常规单卡',...singleForms,mod:'魔改版',multi:'多 GPU 显卡',superchip:'超级芯片'},
 category:categories,
 memory:Object.fromEntries(capacities.map(x=>[x,x])),arch:Object.fromEntries(architectures.map(x=>[x,x]))
}
function value(g:GPU,group:Group){
 if(group==='scope')return g.modded?'mod':g.form
 if(group!=='memory')return g[group]
 return memoryLabel(g.values.memory_gb)

}
function matchesOption(g:GPU,group:Group,id:string){
 const item=value(g,group)
 return group==='scope'&&id==='single'?isSingle(item):item===id
}
const emptyFilters={category:[],memory:[],arch:[],reported:false,query:''}
const initialScope=new URLSearchParams(location.search).get('scope')
const libraryScope=initialScope && Object.hasOwn(options.scope,initialScope)?[initialScope]:[]
function App(){
const [page,go]=useState(libraryScope.length?1:0),[dark,theme]=useState(false),[key,metric]=useState(defaultMetric),[asc,sort]=useState(false),[picked,set]=useState<GPU[]>([]),[modal,show]=useState<GPU|'info'|null>(null),[open,expand]=useState(false)
const [language,setLanguage]=useState(initialLanguage)
const english=language==='en'
const t=english?translate:(s:string)=>s
const nameOf=(g:GPU)=>english?modelName(g.name):g.name
const title=english&&page===2?'Compare GPUs':t(titles[page])
useLayoutEffect(()=>{
 document.documentElement.lang=language
 document.title='GPU Atlas · '+title
},[language,title])
function switchLanguage(){
 const next=english?'zh-CN':'en'
 setLanguage(next)
 try {localStorage.setItem(preference,next)} catch { /* Storage may be disabled. */ }
}
const app=useRef<HTMLDivElement>(null)
useLayoutEffect(()=>{
 // Finish button transitions before the new theme paints, preserving normal hover effects.
 for(const animation of app.current!.getAnimations({subtree:true})){
  if(animation instanceof CSSTransition && animation.effect instanceof KeyframeEffect &&
     animation.effect.target?.matches('[data-slot="button"]')) animation.finish()
 }
},[dark])
const dialog=useRef<HTMLDialogElement>(null)
useLayoutEffect(()=>{
 if(!modal)return
 const el=dialog.current!
 el.showModal()
 return ()=>el.close()
},[modal])
const [compact,setCompact]=useState(()=>matchMedia('(max-width:760px)').matches)
useLayoutEffect(()=>{
 const screen=matchMedia('(max-width:760px)')
 const sync=()=>{setCompact(screen.matches);expand(false)}
 screen.addEventListener('change',sync)
 return ()=>screen.removeEventListener('change',sync)
},[])
const [shared,update]=useState<Omit<Record<Group,string[]>,'scope'>&{reported:boolean,query:string}>(emptyFilters)
const [rankScope,setRankScope]=useState<string[]>(['single'])
const [specScope,setSpecScope]=useState<string[]>(libraryScope)
const filters={...shared,scope:page===0?rankScope:specScope}
const q=filters.query
const search=(query:string)=>update(prev=>({...prev,query}))
const reset=()=>{update(emptyFilters);if(page===0)setRankScope(['single']);else setSpecScope([])}
const filterCount=groups.reduce((n,k)=>n+filters[k].length,Number(filters.reported)+Number(!!q.trim()))
function select(group:Group,id:string){
 if(group==='scope'){
  const setScope=page===0?setRankScope:setSpecScope
  setScope(prev=>{
   if(prev.includes(id))return prev.filter(x=>x!==id)
   // Selecting a specific form narrows the single-GPU preset without clearing other branches.
   const keep=prev.filter(x=>id==='single'?!isSingle(x):!isSingle(id)||x!=='single')
   return [...keep,id]
  })
  return
 }
 update(prev=>{
  const selected=prev[group]
  return {...prev,[group]:selected.includes(id)?selected.filter(x=>x!==id):[...selected,id]}
 })
}
const normalize=(s:string)=>s.toLowerCase().replace(/\s+/g,'').replace(/^(nvidia)?(geforce)?/,'')
const query=normalize(q)
const candidates=gpus.filter(g=>normalize([g.name,g.detail,...g.codenames,modelName(g.name),translate(g.detail),g.modded?'魔改卡 '+(g.name.includes('改桌面')?'移动版 笔记本改桌面':g.name.includes('SXM2')?'转接卡':'显存扩容'):'' ].join(' ')).includes(query)&&(!filters.reported||g.state[key]!=='derived'))
const matches=(g:GPU,skip?:Group)=>groups.every(k=>k===skip||!filters[k].length||filters[k].some(id=>matchesOption(g,k,id)))
const filtered=candidates.filter(g=>matches(g))
const eligible=candidates.filter(g=>page!==0||g.values[key]!=null)
const rows=eligible.filter(g=>matches(g)).sort((a,b)=>{
 const x=a.values[key],y=b.values[key]
 return x==null?Number(y!=null):y==null?-1:(asc?x-y:y-x)
})
const max=Math.max(...rows.map(g=>g.values[key]||0))
const toggle=(g:GPU)=>set(picked.includes(g)?picked.filter(x=>x!==g):[...picked,g])
const add=(g:GPU)=><Button variant="outline" size="icon" disabled={picked.length>=4&&!picked.includes(g)} title={t(picked.includes(g)?'移出对比':picked.length===4?'最多对比四款':'加入对比')} aria-label={nameOf(g)+' '+t('对比')} aria-pressed={picked.includes(g)} className={'add '+(picked.includes(g)?'active':'')} onClick={()=>toggle(g)}>{picked.includes(g)?<Check/>:<Plus/>}</Button>
const subtitle=(g:GPU)=>t(g.detail).replace(/(\d) GB/g,'$1 GB')
const label=(g:GPU)=><button className="name" onClick={()=>show(g)}><b>{nameOf(g)}</b><small>{subtitle(g)}</small></button>
const number=(g:GPU,k:string)=>g.values[k]==null
 ?<span title={t(inspectField(g,k).reason)}>{t(fmt(g,k))}{modal&&<small className="block">{t(inspectField(g,k).reason)}</small>}</span>
 :<>{t(fmt(g,k))}{g.state[k]==='derived'&&<sup title={t(g.calculations?.[k]??'按规格推算')}>*</sup>}{g.state[k]==='reference'&&<sup title={t('第三方规格表')}>†</sup>}</>
function download(){
const fields=Object.entries({...catalogAttributes,...catalogMetrics})
const data=[
 [...['型号','分类','架构','核心代号','核心代号来源','显存','形态','魔改说明'].map(t),
  ...fields.flatMap(([k,title])=>[k in catalogMetrics?t(title)+' '+t(unit(k)):t(title),...['状态','来源','说明'].map(label=>t(title)+' '+t(label))]),t('来源')],
 ...(page===2?picked:rows).map(g=>[
  nameOf(g),t(categories[g.category]),g.arch,g.codenames.join(' / '),g.evidence.codename.join(' '),t(g.mem),g.form,g.modded?t(g.notes??''):'',
  ...fields.flatMap(([k])=>{
   const {value,kind,reason,urls}=inspectField(g,k)
   const status=value==null?(kind==='不适用'?'not_applicable':'unknown'):g.state[k]??'published'
   return [typeof value==='string'?t(value):value??'',status,urls.join(' '),value==null||status==='derived'?t(reason):'']
  }),g.sources.join(' ')
 ])
]
const link=document.createElement('a')
link.href=URL.createObjectURL(new Blob(['\ufeff'+data.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')],{type:'text/csv'}));link.download='GPU-Atlas.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
const chipName=(g:GPU)=>g.codenames.join(' / ')||'—'
const refs=(g:GPU,k:string)=><>{modal&&g.evidence[k]?.slice().sort((a,b)=>g.sources.indexOf(a)-g.sources.indexOf(b)).map(url=><a className="ref" key={url} href={url} target="_blank" rel="noreferrer" title={url}>[{g.sources.indexOf(url)+1}]</a>)}</>
const specs=Array.from(new Set([key,'memory_gb','bandwidth_GBps',defaultMetric])).slice(0,3)
const specTitle=(k:string)=>t(metrics[k])+' ('+unit(k)+')'
const comparePane=useRef<HTMLDivElement>(null)
const [arrows,edges]=useState({prev:false,next:false})
useLayoutEffect(()=>{
 const pane=comparePane.current
 if(!pane){edges(old=>old.prev||old.next?{prev:false,next:false}:old);return}
 const sync=()=>{
  const prev=pane.scrollLeft>1,next=pane.scrollLeft+pane.clientWidth<pane.scrollWidth-1
  edges(old=>old.prev===prev&&old.next===next?old:{prev,next})
 }
 const observer=new ResizeObserver(sync)
 observer.observe(pane)
 pane.addEventListener('scroll',sync)
 sync()
 return ()=>{observer.disconnect();pane.removeEventListener('scroll',sync)}
},[page,picked,language])
const slide=(direction:number)=>{
 const pane=comparePane.current
 const cell=pane?.querySelector('thead th:nth-child(2)')
 if(pane&&cell)pane.scrollBy({left:direction*cell.getBoundingClientRect().width,behavior:'instant'})
}
const details=(list:GPU[])=>{
 const comparing=list===picked
 return <div ref={comparing?comparePane:null} className="scroll comparison"><table style={{'--cards':list.length} as React.CSSProperties}>
 <thead>{comparing?<><tr><th rowSpan={2}>{t('规格指标')}</th>{list.map(g=>
  <th key={g.id}><div className="compare-name">
   <button className="name" onClick={()=>show(g)}><b>{nameOf(g).replaceAll('Max-Q','Max‑Q')}</b></button>
   <button aria-label={t('移除')+' '+nameOf(g)} onClick={()=>toggle(g)}><X/></button>
  </div></th>)}</tr>
  <tr className="subtitles">{list.map(g=><th key={g.id}><small>{subtitle(g)}</small></th>)}</tr></>:
  <tr><th>{t('规格指标')}</th><th>{t('参数值')}</th></tr>}
 </thead><tbody><tr><td>{t('核心代号')}</td>{list.map(g=><td key={g.id}><b>{chipName(g)}</b>{!comparing&&refs(g,'codename')}</td>)}</tr>{visibleKeys.map(k=><tr key={k}><td>{t(metrics[k])} <small>{unit(k)}</small></td>{list.map(g=><td key={g.id}>{number(g,k)}{!comparing&&refs(g,k)}</td>)}</tr>)}</tbody></table></div>
}
return <div ref={app} className={'app '+(dark?'dark':'')}>
<header><div className="wrap flex items-center"><button className="brand flex items-center" onClick={()=>{window.scrollTo(0,0);go(0);metric(defaultMetric);sort(false);reset();setRankScope(['single'])}}><i/><strong>GPU<span>Atlas</span></strong></button>
<nav>{names.map((name,i)=><button key={i} aria-current={page===i?'page':undefined} className={page===i?'on':''} onClick={()=>{go(i);show(null);window.scrollTo(0,0)}}><span>{t(name)}</span>{i===2&&picked.length>0&&<em className="filled" aria-label={english?picked.length+' of 4 selected':'已选 '+picked.length+' 款，最多 4 款'}>{picked.length}</em>}</button>)}</nav>
<div className="ml-auto flex items-center gap-4">{picked.length>0&&<button className="clear-picked" onClick={()=>set([])}>{t('清空对比')}</button>}<button className="info" aria-label={t('数据说明')} onClick={()=>show('info')}><Info/><span>{t('数据说明')}</span></button><button className="language" lang={english?'zh-CN':'en'} aria-label={english?'切换到中文':'Switch to English'} onClick={switchLanguage}>{english?'中文':'EN'}</button><button className="theme" aria-pressed={dark} aria-label={t('切换主题')} onClick={()=>theme(!dark)}>{dark?<Sun/>:<Moon/>}</button></div></div></header>
<main className="wrap">
<section className="hero"><Card/><h1>{title}</h1><p>{page===2?t('最多选择 4 款显卡，比较算力、显存与互联带宽'):<>{!english&&'收录 '}<b>{gpus.length}</b>{english?' configurations':' 款配置'}<span className="hero-topic">{t('AI 训练与推理性能')}</span></>}</p></section>
<div className={page===2?'':'layout'}>
{page!==2&&<aside className={'panel '+(open?'open':'')}><div className="flex items-center justify-between"><button className="filter" aria-expanded={compact?open:!open} aria-controls="filter-options" onClick={()=>expand(!open)}><SlidersHorizontal/>{t('筛选条件')}{filterCount>0&&<em>{filterCount}</em>}<ChevronDown className="mob"/></button><button className="reset" onClick={reset}><RotateCcw/>{t('重置')}</button></div>
<label className="search"><Search/><input aria-label={t('搜索型号或核心代号')} value={q} placeholder={t('搜索型号或核心代号')} onChange={e=>search(e.target.value)}/>{q&&<button aria-label={t('清空搜索')} onClick={()=>search('')}><X/></button>}</label>
<div className="options" id="filter-options">
<label className="option reported"><input type="checkbox" checked={filters.reported} onChange={()=>update({...filters,reported:!filters.reported})}/>{t('排除本站推算值')}</label>
{groups.map(group=>{
 const pool=eligible.filter(g=>matches(g,group))
 const selected=filters[group]
 const items=Object.entries(options[group]).map(([id,title])=>({
  id,title:t(title),count:pool.filter(g=>matchesOption(g,group,id)).length
 }))
 return <details className="facet" key={group} open>
  <summary>{t(headings[group])}{selected.length>0&&<em>{selected.length}</em>}<ChevronDown/></summary>
  <div className={group==='memory'?'capacity-list':group==='scope'?'scope-list':undefined}>
  {items.map(({id,title,count})=>{
   const checked=selected.includes(id)

   return <label key={id} className={'option '+(checked?'active ':'')+(group==='scope'&&isSingle(id)?'single-form':'')}>
    <input type="checkbox" aria-label={title} checked={checked} onChange={()=>select(group,id)}/>
    {group==='category'&&<i className={'dot '+id}/>}{title}<small>{count}</small>
   </label>
  })}
  </div>
 </details>
})}
</div>
</aside>}
<article className="panel">
<div className="toolbar flex items-center justify-between"><h2>{t(page===0?'性能排行':page===1?'硬件规格':'对比清单')}<em>{page===2?picked.length:rows.length}</em></h2><div className="flex gap-2">
{page===2&&(arrows.prev||arrows.next)&&<div className="stepper">
 <button aria-label={t('上一列')} disabled={!arrows.prev} onClick={()=>slide(-1)}><ChevronLeft/></button>
 <button aria-label={t('下一列')} disabled={!arrows.next} onClick={()=>slide(1)}><ChevronRight/></button>
</div>}
{page!==2&&<Button variant="outline" className="tool" onClick={()=>sort(!asc)}>{asc?<ArrowUpNarrowWide/>:<ArrowDownWideNarrow/>}{t(asc?'从低到高':'从高到低')}</Button>}
<Button variant="outline" className="tool" disabled={!(page===2?picked:rows).length} onClick={download}><Download/>{t('导出')}</Button></div></div>

{page!==2&&<div className="metrics">{Object.entries(metrics).map(([k,v])=><button key={k} aria-pressed={key===k} className={key===k?'active':''} onClick={()=>metric(k)}>{t(v)}</button>)}</div>}
{page===2?picked.length?details(picked):<div className="empty">{t('还没有选择显卡')}<p>{t('点击排行右侧的 ＋ 添加显卡')}</p><Button className="primary" onClick={()=>go(0)}>{t('浏览天梯榜')}</Button></div>:!rows.length?<div className="empty">{t(filtered.length?'所选配置暂无该指标数据，可切换指标或查看规格库':'没有匹配的显卡')}<br/><Button className="primary" onClick={()=>{reset();if(page===0){metric(defaultMetric);sort(false)}}}>{t(page===1?'重置筛选':'恢复默认排行')}</Button></div>:page===1?<div className="specs">
<table><thead><tr><th>{t('显卡型号')}</th><th>{t('核心代号')}</th>{specs.map(k=><th key={k}>{specTitle(k)}</th>)}<th>{t('对比')}</th></tr></thead>
<tbody>{rows.map(g=><tr key={g.id}>
<td>{label(g)}</td><td data-label={t('核心代号')}>{chipName(g)}</td>
{specs.map(k=><td key={k} data-label={specTitle(k)}>{number(g,k)}</td>)}
<td>{add(g)}</td></tr>)}</tbody></table></div>:<>
<div className="row headings"><span>{t('排名')}</span><span>{t('显卡型号')}</span><button onClick={()=>show('info')}>{t(metrics[key])} ({unit(key)}) <Info/></button><span>{t('对比')}</span></div>
{rows.map((g,i)=><div key={g.id} className="row item"><div className="rank">{String(i+1).padStart(2,'0')}</div>{label(g)}<button onClick={()=>show(g)} className="chart" aria-label={nameOf(g)+' '+specTitle(key)+' '+fmt(g,key)}><div className="track"><div className={'bar '+g.category} style={{width:(g.values[key]!/max*100)+'%'}}/></div><strong>{number(g,key)}</strong></button>{add(g)}</div>)}</>}
{(page===2?picked.length>0:rows.length>0)&&<div className="foot">{t('* 本站推算　† 第三方规格表')}　{t(page===0?'仅列出有该指标数据的配置':'— 暂无数据')}</div>}
</article></div></main>

{modal&&<dialog ref={dialog} className="shade" aria-labelledby="dialog-title" onCancel={()=>show(null)} onClick={e=>{if(e.target===e.currentTarget)show(null)}}>
<section className="dialog panel">
<div className="dialog-title">
 <div><h2 id="dialog-title">{modal==='info'?t('数据说明'):nameOf(modal)}</h2>
 {modal!=='info'&&<small>{subtitle(modal)}</small>}</div>
 <button aria-label={t('关闭')} onClick={()=>show(null)}><X/></button>
</div>
<div className="dialog-body">
{modal==='info'?<>{notes.map(([title,text])=><section className="note" key={t(title)}><h3>{t(title)}</h3><p>{t(text)}</p></section>)}</>:<>{details([modal])}
<details className="source-audit" key={'tensor-'+modal.id}>
<summary>{t('AI、Tensor 算力与 NVLink')}</summary>
<p>{t('AI TOPS 的精度和稀疏性因型号而异。2:4 表示结构化稀疏。不同口径不能直接比较。')}</p>
{['ai_tops','vendor_tensor','tensor','nvlink'].map(k=>{
 const {value,kind,reason}=inspectField(modal,k)
 return <div className="audit-row" key={k}>
 <div><strong>{t(catalogAttributes[k]??catalogMetrics[k])}</strong> {value!=null&&<b>{t(fmt(modal,k))} {typeof value==='number'?t(unit(k)):''}</b>} <span>{t(kind)}</span>{refs(modal,k)}</div>
 {kind!=='NVIDIA 来源'&&<div>{t(reason)}</div>}</div>
})}</details>
<details className="source-audit" key={modal.id}>
<summary>{t('逐项来源核对')}</summary>
<p>{t('按现有链接和字段记录分类。NVIDIA 来源表示已关联原厂资料，仍可能存在不同版本。未核实表示当前资料不足。')}</p>
{Object.entries({codename:'核心代号',...metrics}).map(([k,title])=>{
 const {kind,reason,urls}=inspectField(modal,k)
 return <div className="audit-row" key={k}><div><strong>{t(title)}</strong> <span>{t(kind)}</span>{urls.length>0&&refs(modal,k)}</div>
 {kind!=='NVIDIA 来源'&&<div>{t(reason)}</div>}</div>
})}</details>
<details className="source-audit" key={'gaps-'+modal.id}>
 <summary>{t('其他规格缺失原因')}</summary>
 {Object.entries({...catalogAttributes,...catalogMetrics}).map(([k,title])=>{
  if(visibleKeys.includes(k)||['ai_tops','vendor_tensor','tensor','nvlink'].includes(k))return null
  const {value,kind,reason}=inspectField(modal,k)
  if(value!=null||kind==='不适用')return null
  return <div className="audit-row" key={k}><div><strong>{t(title)}</strong> <span>{t(kind)}</span></div><div>{t(reason)}</div></div>
 })}
 <p>{t('不适用的字段及原因见导出的 CSV。')}</p>
</details>
{modal.notes&&<p>{t(modal.notes)}</p>}
<p className="legend">{t('* 本站推算　† 第三方参考　未核实表示缺少同口径资料')}</p>
<h3>{t('参考来源')}</h3>
<div className="source-list">{modal.sources.map((u,i)=><a key={u} href={u} target="_blank" rel="noreferrer"><span>{i+1}</span>{new URL(u).hostname}<ExternalLink/></a>)}</div></>}</div></section></dialog>}
</div>}
createRoot(document.getElementById('root')!).render(<App/>)





