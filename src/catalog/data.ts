import {completeSpecs} from './completeSpecs'
import {tensorSpecs} from './tensorSpecs'
import {preferOfficial} from './officialSpecs'
import {measuredSpecs} from './measuredSpecs'
import official from '../../data/sources/official-specs.json'
import mods from '../../data/sources/modded-gpus.json'
import catalog from '../../data/sources/spec-evidence.json'
import additionalEvidence from '../../data/sources/spec-evidence-2.json'
import thirdEvidence from '../../data/sources/spec-evidence-3.json'
import fourthEvidence from '../../data/sources/spec-evidence-4.json'
import specs from '../../data/sources/nvidia-gpus.json'
import expanded from '../../data/sources/expanded-gpus.json'
import chips from '../../data/sources/gpu-codenames.json'
import verified from '../../data/sources/verified-metrics.json'
const records:Record<string,Record<string,{value:number,source:string,status:string}>>=verified
import dense from '../../data/sources/gpu-dense.json'
export const categories:Record<string,string>={consumer:'消费级',workstation:'工作站',datacenter:'数据中心'}
export const metrics:Record<string,string>={fp32:'FP32',tf32:'TF32',fp16_acc32:'FP16',bf16_acc32:'BF16',int8:'INT8',fp8_acc32:'FP8',fp6_acc32:'FP6',int4:'INT4',fp4_acc32:'FP4',bandwidth_GBps:'显存带宽',memory_gb:'显存容量',power_w:'功耗',cuda_cores:'CUDA 核心'}
export const extraMetrics:Record<string,string>={
 fp64:'FP64',ai_tops:'AI TOPS',bus_bits:'显存位宽',mem_rate:'显存速率',base_mhz:'基础频率',boost_mhz:'Boost 频率',
 sm:'SM 数量',tensor:'Tensor 核心',rt:'RT 核心',l2:'L2 缓存',nvlink:'NVLink 带宽',
 die:'核心面积',transistors:'晶体管数',msrp:'首发建议价',
 tf32_sparse:'稀疏 TF32',bf16_sparse:'稀疏 BF16',fp16_sparse:'稀疏 FP16',fp8_sparse:'稀疏 FP8',fp4_sparse:'稀疏 FP4',int8_sparse:'稀疏 INT8',int4_sparse:'稀疏 INT4',int8_dp4a:'INT8（DP4A）'
}
export const attributes:Record<string,string>={system_power:'模组或整机功耗',memory_type:'显存类型',cc:'CUDA 计算能力',tensor_gen:'Tensor 核心代数',pcie:'PCIe 版本',lanes:'PCIe 通道数',process:'制程',release:'上市时间',vendor_tensor:'厂商标称 Tensor 算力（TFLOPS）'}
Object.assign(metrics,extraMetrics)
export const unit=(k:string)=>({bandwidth_GBps:'GB/s',memory_gb:'GB',power_w:'W',cuda_cores:'个',bus_bits:'bit',mem_rate:'Gbps',base_mhz:'MHz',boost_mhz:'MHz',sm:'个',rt:'个',tensor:'个',l2:'MiB',nvlink:'GB/s',die:'mm²',transistors:'十亿',msrp:'USD',ai_tops:'TOPS'} as Record<string,string>)[k]??(k.startsWith('int')?'TOPS':'TFLOPS')
type Spec=typeof specs[number]
type Peak=typeof dense.rows[number]
function combine(s?:Spec,p?:Peak,i=0){
const name=p?.name??s!.model.replace('GeForce ','').replace(' Laptop GPU',' 笔记本').replace(' Blackwell Workstation Edition','').replace(' Blackwell Server Edition',' Server').replace(' Ada Generation',' Ada').replace(' Blackwell','')
const arch=s?.architecture??(i===1?'Turing':i<13?'Maxwell':'Pascal')
const form=s?.form_factor||'desktop'
const category=s?.category||'consumer'
const values:Record<string,number|null>={},state:Record<string,string>={...p?.status}
const all:Record<string,unknown>={...s,fp32:s?.fp32_tflops,...p}
for(const k in metrics)values[k]=typeof all[k]==='number'?all[k]:null
if(!values.fp32&&s?.cuda_cores&&s.boost_mhz&&category==='consumer'){
values.fp32=+(s.cuda_cores*s.boost_mhz*2/1e6).toFixed(2)
state.fp32='derived'
}
const id=s?.id||name
const evidence:Record<string,string[]>={}
for(const k in metrics){
 const hit=records[id]?.[k]
 if(hit){
   values[k]=hit.value
   state[k]=hit.status
   evidence[k]=[hit.source]
 }else if(values[k]!=null){
   const refs=p?.status[k as keyof Peak['status']]?p.sources:[s?.source_url,s?.additional_source_url]
   evidence[k]=refs.filter((x):x is string=>!!x)
   if(evidence[k].some(url=>url.includes('wikipedia.org'))&&state[k]!=='derived')state[k]='reference'
   else state[k]??='published'
 }
}
const mem=values.memory_gb?values.memory_gb+' GB'+(s?' '+s.memory_type:''):''
const chip=chips[id as keyof typeof chips]
const codenames=chip?.codes??[]
evidence.codename=chip?.sources??[]
const sources=[...new Set(Object.values(evidence).flat())]
return {name,arch,codenames,category,form,values,state,mem,id,evidence,detail:[arch,mem,category==='datacenter'?form:''].filter(Boolean).join(' · '),notes:s?.notes,sources}
}
const match=(s:Spec)=>dense.rows.find(p=>s.model==='GeForce '+p.name.replace(/ FE$/,'')&&s.form_factor==='desktop')
export type GPU=ReturnType<typeof combine> & {modded?:boolean,explicitMemoryType?:boolean,attrs?:Record<string,string>,calculations?:Record<string,string>}
function expand(row:typeof expanded[number]):GPU {
 const {id,name,arch,form,category,code,url,chipurl,typ}=row
 const values:GPU['values']={},state:GPU['state']={},evidence:GPU['evidence']={codename:[chipurl]}
 const refs:Record<string,string|undefined>=row.refs??{}
 const derived:string[]=row.derived
 const input:Record<string,number|undefined>=row.values
 for(const k in metrics){
  values[k]=input[k]??null
  if(values[k]==null){
   if((['Maxwell','Pascal'].includes(arch)||/^(GTX|MX(?!570)|Quadro T)/.test(name))&&['tf32','fp16_acc32','bf16_acc32','int8','fp8_acc32','fp6_acc32','int4','fp4_acc32'].includes(k))state[k]='not_applicable'
   continue
  }
  const source=refs[k]??url
  evidence[k]=[source]
  state[k]=derived.includes(k)?'derived':new URL(source).hostname.endsWith('.nvidia.com')?'published':'reference'
  if(derived.includes(k)&&source!==url)evidence[k].push(url)
 }
 const mem=[values.memory_gb+' GB',typ].filter(Boolean).join(' ')
 const scope=form==='multi'?'整板合计':form==='superchip'?'超级芯片':category==='datacenter'?form:''
 const notes=form==='multi'?'按整板合计，各 GPU 的显存独立。':form==='superchip'?
  (name==='GB300'?'双 GPU，算力和带宽按 NVL72 机架值除以 36 估算。':name==='GB200'?'双 GPU 合计，不含 CPU 内存。':'单 GPU，不含 CPU 内存。'):
  name==='H20'||name==='L20'||name==='L2'?'依据早期公开规格，零售版本可能有差异。':undefined
 return {id,name,arch,form,category,codenames:[code],values,state,evidence,mem,notes,
  detail:[arch,mem,scope].filter(Boolean).join(' · '),sources:[...new Set(Object.values(evidence).flat())]}
}
const lineCard='https://www.nvidia.com/content/dam/en-zz/Solutions/design-visualization/productspage/quadro/quadro-desktop/v2/NVIDIA%20Professional%20Graphics%20Line%20Card.pdf'
const adaPaper='https://images.nvidia.com/aem-dam/Solutions/geforce/ada/nvidia-ada-gpu-architecture.pdf?ncid=no-ncid'
const dc='https://www.nvidia.com/en-us/data-center/'
const quadroTensor:Record<string,number>={
 'Quadro GV100':118.5,'Quadro RTX 4000':57,'Quadro RTX 5000':89.2,'Quadro RTX 6000':130.5,'Quadro RTX 8000':130.5,
 'Quadro RTX 3000 笔记本':42.9,'Quadro RTX 4000 笔记本':63.9,'Quadro RTX 5000 笔记本':75.2,'Quadro RTX 6000 笔记本':119.4
}
function supplement(g:GPU){
 const {name,values,state,evidence,arch}=g
 function add(source:string,fields:Record<string,number>,derived=false,inputs:string[]=[]){
  for(const [k,v] of Object.entries(fields)){
   if(values[k]!=null&&state[k]!=='derived')continue
   values[k]=v
   state[k]=derived?'derived':'published'
   evidence[k]=[...new Set([source,...inputs])]
  }
 }
 if(quadroTensor[name])add(lineCard+(g.form==='laptop'?'#page=1':'#page=2'),{fp16_acc32:quadroTensor[name]})
 if(name==='RTX A5000'||name==='RTX A4000'){
  const peak=(name==='RTX A5000'?222.2:153.4)/2
  add(lineCard+'#page=2',{fp16_acc32:peak,bf16_acc32:peak,tf32:peak/2,int8:peak*2},true,
   ['https://images.nvidia.com/aem-dam/en-zz/Solutions/geforce/ampere/pdf/NVIDIA-ampere-GA102-GPU-Architecture-Whitepaper-V1.pdf#page=15'])
 }
 if(name==='A2')add(dc+'products/a2/',{fp16_acc32:18})
 if(name==='A10')add(dc+'products/a10-gpu/',{fp16_acc32:125})
 if(name==='A30')add(dc+'products/a30-gpu/',{fp16_acc32:165})
 if(name==='L4')add(adaPaper+'#page=40',{tf32:60,fp16_acc32:121,bf16_acc32:121,fp8_acc32:242,int8:242,int4:484})
 if(name==='L40')add(adaPaper+'#page=37',{fp16_acc32:181,fp8_acc32:362})
 if(name==='L40S')add(dc+'l40s/',{fp16_acc32:362.05,fp8_acc32:733})
 if(['H200','H200 NVL','H100 NVL'].includes(name)){
  const nvl=name.endsWith('NVL')
  add(dc+name.slice(0,4).toLowerCase()+'/',{fp16_acc32:(nvl?1671:1979)/2,fp8_acc32:(nvl?3341:3958)/2},true)
 }
 if(name==='B200'||name==='B300'){
  const dense=1000/8/2
  add(dc+'hgx/',{fp16_acc32:36*dense,bf16_acc32:36*dense,fp8_acc32:72*dense,fp6_acc32:72*dense,
   int8:(name==='B300'?3:72)*dense,fp4_acc32:(name==='B300'?108:72)*1000/8},true)
 }
 // Use the GeForce throughput ratios only for unrestricted consumer SKUs.
 if(g.category==='consumer'&&/^RTX [2-5]\d{3}/.test(name)&&!/( OEM| D\b)/.test(name)&&values.fp32){
  const paper='https://images.nvidia.cn/aem-dam/Solutions/geforce/blackwell/nvidia-rtx-blackwell-gpu-architecture.pdf#page=47'
  const peak=values.fp32
  const ratios:Record<string,number>=arch==='Turing'?{fp16_acc32:4,int8:16,int4:32}:{tf32:1,fp16_acc32:2,bf16_acc32:2,int8:8}
  if(arch==='Ada Lovelace'||arch==='Blackwell')ratios.fp8_acc32=4
  if(arch==='Blackwell')ratios.fp4_acc32=16
  if(arch==='Ampere'||arch==='Ada Lovelace')ratios.int4=16
  for(const [k,r] of Object.entries(ratios)){
   if(values[k]!=null)continue
   const ref=arch==='Turing'?'https://www.nvidia.com/content/dam/en-zz/Solutions/design-visualization/technologies/turing-architecture/NVIDIA-Turing-Architecture-Whitepaper.pdf#page=15':
    k==='int4'?adaPaper+'#page=30':paper
   add(ref,{[k]:+(peak*r).toFixed(1)},true,evidence.fp32)
  }
 }
 g.sources=[...new Set(Object.values(evidence).flat())]
 return g
}
const standard:GPU[]=[...specs.map(s=>combine(s,match(s))),...dense.rows.flatMap((p,i)=>specs.some(s=>match(s)===p)?[]:[combine(undefined,p,i)]),...expanded.map(expand)].map(supplement)
const computeMetrics=new Set(['fp32','fp64','tf32','fp16_acc32','bf16_acc32','int8','fp8_acc32','fp6_acc32','int4','fp4_acc32','int8_dp4a'])
function modifiedCard(m:typeof mods[number]):GPU {
 const origin=m.origin??'desktop'
 const base=standard.find(g=>g.name===m.base&&g.form===origin&&g.values.memory_gb===m.from)
 if(!base)throw Error('缺少原卡规格 '+m.base)
 const name=(m.label??m.base.replace(/ FE$/,''))+' '+m.to+'GB 魔改版'
 const mem=[m.to+' GB',m.type].filter(Boolean).join(' ')
 const values:GPU['values']={},state:GPU['state']={},evidence:GPU['evidence']={codename:base.evidence.codename}
 for(const k in metrics){
  values[k]=null
  if(k==='memory_gb'||k==='bandwidth_GBps'){
   values[k]=k==='memory_gb'?m.to:m.bandwidth??null
   if(values[k]!=null){state[k]='reference';evidence[k]=[m.source]}
  }else if((computeMetrics.has(k)||k.endsWith('_sparse'))&&base.values[k]!=null){
   const scale=m.referenceFP32?m.referenceFP32/base.values.fp32!:1
   values[k]=scale===1?base.values[k]:Number((base.values[k]*scale).toFixed(3))
   state[k]='derived'
   evidence[k]=[...new Set([m.source,...(m.referenceSource?[m.referenceSource]:[]),...(m.clockSource?[m.clockSource]:[]),...base.evidence[k]])]
  }else if(k==='cuda_cores'&&base.values[k]!=null){
   values[k]=base.values[k]
   state[k]='reference'
   evidence[k]=[m.source,...base.evidence[k]]
  }
 }
 for(const [source,fields] of [[m.source,m.fields],[m.specSource,m.specs]] as const){
  if(!fields)continue
  for(const [k,v] of Object.entries(fields)){
   if(!source||typeof v!=='number'||!(k in metrics))throw Error('无效改装规格 '+k)
   values[k]=v
   state[k]='reference'
   evidence[k]=[source]
  }
 }
 function estimate(k:string,v:number,refs:string[]){
  values[k]=Number(v.toFixed(3))
  state[k]='derived'
  evidence[k]=[...new Set([...refs,m.source])]
 }
 // Board ratings take precedence over module or laptop reference limits.
 if(origin!=='desktop'){
  for(const k of ['bandwidth_GBps','power_w']){
   if(values[k]!=null||base.values[k]==null)continue
   estimate(k,base.values[k],k==='bandwidth_GBps'&&m.referenceSource?[m.referenceSource]:base.evidence[k])
  }
 }
 const ampere='https://images.nvidia.com/aem-dam/en-zz/Solutions/geforce/ampere/pdf/NVIDIA-ampere-GA102-GPU-Architecture-Whitepaper-V1.pdf'
 const paper=base.arch==='Ampere'?ampere+'#page='+(base.category==='workstation'?15:14):adaPaper+'#page=29'
 if(m.base==='RTX 4090 D'){
  // Use the actual core count and Boost clock, not the rounded 74 TFLOPS.
  const peak=values.cuda_cores!*values.boost_mhz!*2/1e6
  const refs=[...evidence.cuda_cores,...evidence.boost_mhz,'https://www.nvidia.cn/geforce/graphics-cards/40-series/rtx-4090-d/']
  estimate('fp32',peak,refs)
  for(const [k,r] of Object.entries({tf32:1,fp16_acc32:2,bf16_acc32:2,fp8_acc32:4,int8:8,int4:16}))
   estimate(k,peak*r,[paper,...refs])
 }
 if(m.base==='RTX A2000 笔记本'){
  for(const [k,r] of Object.entries({tf32:2,fp16_acc32:4,bf16_acc32:4,int8:8,int4:16}))
   estimate(k,values.fp32!*r,[paper,...evidence.fp32])
  estimate('fp16_sparse',values.fp16_acc32!*2,evidence.fp16_acc32)
 }
 if(values.fp64==null&&values.fp32!=null&&['Turing','Ampere','Ada Lovelace'].includes(base.arch)){
  estimate('fp64',values.fp32/(base.arch==='Turing'?32:64),['https://docs.nvidia.com/cuda/cuda-programming-guide/05-appendices/compute-capabilities.html',...evidence.fp32])
 }
 if(['Ampere','Ada Lovelace'].includes(base.arch)){
  for(const [k,dense] of Object.entries({tf32_sparse:'tf32',fp16_sparse:'fp16_acc32',bf16_sparse:'bf16_acc32',fp8_sparse:'fp8_acc32',int8_sparse:'int8',int4_sparse:'int4'})){
   if(values[k]==null&&values[dense]!=null)estimate(k,2*values[dense],[paper,...evidence[dense]])
  }
 }
 const conversion=origin==='SXM'?'SXM2 模组转 PCIe 加速卡。':origin==='laptop'?'移动版 GPU 改为桌面卡。':'非官方扩容，'+m.from+' GB → '+m.to+' GB。'
 return {...base,calculations:undefined,form:origin==='SXM'?'PCIe':'desktop',id:base.id+'-mod-'+m.to,modded:true,name,mem,values,state,evidence,
  detail:base.arch+' · '+mem, sources:[...new Set([m.source,...Object.values(evidence).flat()])],
  notes:conversion+m.note+' 星号算力为参考峰值，未经改装卡实测。实际频率和功耗随改装方案变化。'}
}
const additions:Record<string,Record<string,(string|number)[]>>=catalog
const updates:typeof additions=additionalEvidence
const thirdUpdates:typeof additions=thirdEvidence
const fourthUpdates:typeof additions=fourthEvidence
// NVIDIA listings checked against the source document. These win over every earlier record.
const officialUpdates=official as unknown as typeof additions
function enrich(g:GPU){
 const attrs:Record<string,string>={}
 const type=g.mem.split(' GB ')[1]
 if(type){
  attrs.memory_type=type
  g.evidence.memory_type=g.evidence.memory_gb
  g.state.memory_type=g.state.memory_gb
 }
 for(const [k,[v,status,url,formula]] of Object.entries({...additions[g.id],...updates[g.id],...thirdUpdates[g.id],...fourthUpdates[g.id],...officialUpdates[g.id]})){
  if(k==='codename'){
   if(g.codenames.length!==1||g.codenames[0]!==v)throw Error('核心代号不一致 '+g.id)
  }else if(k in attributes){
   attrs[k]=k==='cc'||k==='pcie'?Number(v).toFixed(1):k==='process'&&/^\d+$/.test(String(v))?v+' nm':String(v)
  }else if(k in metrics && typeof v==='number')g.values[k]=v
  else throw Error('未知规格 '+k)
  g.state[k]=String(status)
  g.evidence[k]=[String(url)]
  if(formula)(g.calculations??={})[k]=String(formula)
 }
 if(!type&&attrs.memory_type){
  g.detail=g.detail.replace(g.mem,g.mem+' '+attrs.memory_type)
  g.mem+=' '+attrs.memory_type
 }
 g.attrs=attrs
 const typeSource=officialUpdates[g.id]?.memory_type??fourthUpdates[g.id]?.memory_type??thirdUpdates[g.id]?.memory_type??updates[g.id]?.memory_type??additions[g.id]?.memory_type
 if(typeSource)Object.assign(g,{explicitMemoryType:true})
 preferOfficial(g)
 if(g.name==='Quadro P6000')g.notes='FP32 采用 NVIDIA 桌面工作站规格页的 12 TFLOPS。旧版产品表列为 12.6 TFLOPS。'
 if(g.name==='Quadro P4000')g.notes='带宽采用 NVIDIA 桌面卡对照表的 243 GB/s。旧版产品表列为 256 GB/s。'
 if(g.name==='Tesla M6')g.notes='频率采用 100 W 档。75 W 档的基础频率为 722 MHz，加速频率为 886 MHz。'
 if(g.name==='B300')g.notes='显存容量按 NVIDIA DGX B300 用户手册。不同版本的规格表存在差异，功耗采用第三方上限。'
 if(g.name==='RTX A500 笔记本')g.notes='峰值随整机配置变化，按 NVIDIA 移动工作站规格表取值。'
 if(g.name==='Quadro RTX 3000 Max-Q 笔记本')g.notes='核心规格参照 NVIDIA 移动工作站表，Max-Q 的 1920 个 CUDA 核心和 1215 MHz 加速频率由 LaptopMedia 核对，FP32 按该频率换算。'
 if(g.name==='NVS 810 ×2')g.notes='FP32 按两颗 GPU 各 1058 GFLOPS 合计，显存独立。'
 g.sources=[...new Set(Object.values(g.evidence).flat())]
 return g
}
export const gpus:GPU[]=[...standard.map(enrich),...mods.map(modifiedCard).map(enrich)].map(completeSpecs).map(tensorSpecs).map(measuredSpecs)
export const architectures=['Blackwell Ultra','Blackwell','Hopper','Ada Lovelace','Ampere','Turing','Volta','Pascal','Maxwell']
export const notes=['FP32、FP64 为常规浮点峰值。未标稀疏的低精度算力按稠密 Tensor Core 峰值收录。AI TOPS 沿用厂商标称口径，不同架构的精度和稀疏性可能不同。',
'稀疏指标独立展示。明确使用结构化稀疏加速的部分指标按一半换算为稠密值，并标星。部分数据中心规格表没有单列累加精度，具体以逐项来源为准。',
'显存速率按每引脚有效速率记录。上市时间与建议价按对应版本记录，部分资料只列出月份。制程沿用来源的工艺名称。',
'— 表示暂无可核实的同口径数据。已标注不适用的项目不参与排名。Pascal 的 INT8（DP4A）单独列出，不计入 Tensor Core INT8 排名。FE 指 Founders Edition。',
'天梯默认选择「单 GPU」。「魔改版」收录有公开市场流通记录的显存扩容卡、移动版改桌面卡和 SXM2 转 PCIe 成品。按原型归类，形态按改装后的接口记录。多 GPU 显卡按整板统计，各 GPU 的显存独立。缺少当前指标的配置可在规格库查看。',
'移动版功耗按对应配置或范围上限记录，实际频率与功耗取决于整机。旧款部分 FP32 为参考表列出的标称频率值。没有可靠数据的字段留空。',
'制程、晶体管数和芯片面积按核心代号匹配芯片资料。多 GPU 配置的这些参数按单颗 GPU 记录。',
'核心代号指 GPU 芯片系列，不含步进和批次后缀。斜线分隔同型号的已知变体，部分来自 PCI 设备记录，具体版本以实卡为准。',
'* 表示本站换算或推算。† 表示第三方规格表列值，可能也是理论计算结果。‡ 表示用户实测，来自公开的设备读数。点击型号可逐项核对来源。',
'B200、B300 的稠密 Tensor 峰值按 HGX 八卡总量除以 8，FP4 采用稠密列，其余稀疏指标再除以 2。H200、H100 NVL 和 H800 的稀疏峰值也按一半换算。',
'† 标记的规格包括第三方汇总的理论值，可能采用不同的频率或功耗版本。早期产品资料没有单列累加精度时，不能据此断言所有工作负载都能达到该峰值。',
'计算能力优先采用 NVIDIA 名录，部分型号依据第三方芯片对照表匹配。模组及整机功耗只在详情中列出。A16 按四颗 GPU 汇总。',
'部分 GeForce RTX 的星号值按同架构消费卡的稠密吞吐比和已收录的 FP32 峰值估算，受频率及取整影响。RTX A4000、A5000 按官方稀疏 Tensor 峰值减半，再按 RTX A6000 的吞吐比换算其他精度。',
'GTX 970 的显存带宽分为 196.3 和 28.0 GB/s 两段。RTX 3090 的 INT4 采用 GA102 白皮书数值。',dense.notes[4]]

