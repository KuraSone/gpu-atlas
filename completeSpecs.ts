import type {GPU} from './data'
import {referenceSpecs} from './referenceSpecs'

const blackwell='https://www.nvidia.com/content/dam/en-zz/Solutions/design-visualization/quadro-product-literature/pdf/NVIDIA-RTX-Blackwell-PRO-GPU-Architecture-v1_1.pdf#page=46'
const ada='https://images.nvidia.com/aem-dam/en-zz/Solutions/technologies/NVIDIA-ADA-GPU-PROVIZ-Architecture-Whitepaper_1.1.pdf#page=29'
const volta='https://www.nvidia.com/content/dam/en-zz/Solutions/Data-Center/tesla-product-literature/volta-architecture-whitepaper.pdf'
const cuda='https://docs.nvidia.com/cuda/archive/12.9.2/cuda-c-programming-guide/index.html#arithmetic-instructions'
const smTable='https://github.com/NVIDIA/cuda-samples/blob/master/Common/helper_cuda.h#L616-L635'
const sunway='https://www.sunwaytech.co.jp/img/PDF/data-center_s.pdf#page=1'
const t1000='https://www.nvidia.com/content/dam/en-zz/Solutions/design-visualization/productspage/quadro/quadro-desktop/nvidia-t1000-datasheet-1987414-r4.pdf'
const turing='https://docs.nvidia.com/cuda/pdf/Turing_Tuning_Guide.pdf#page=13'
const tuPaper='https://www.nvidia.com/content/dam/en-zz/Solutions/design-visualization/technologies/turing-architecture/NVIDIA-Turing-Architecture-Whitepaper.pdf'
const gaPaper='https://www.nvidia.com/content/dam/en-zz/Solutions/geforce/ampere/pdf/NVIDIA-ampere-GA102-GPU-Architecture-Whitepaper-V1.pdf'
const ampere='https://developer.nvidia.com/blog/nvidia-ampere-architecture-in-depth/'
const dc='https://www.nvidia.com/content/dam/en-zz/Solutions/Data-Center/'
const boards:Record<string,[string,string,number?]>={
 'Tesla M4':['https://images.nvidia.com/content/tesla/pdf/NVIDIATesla-Print-M4-Datasheet_LR.PDF','3.0'],
 'Tesla V100':['https://images.nvidia.com/content/tesla/pdf/Tesla-V100-PCIe-Product-Brief.pdf#page=8','3.0',16],
 A10:['https://lenovopress.lenovo.com/lp1816-thinksystem-nvidia-a10-24gb-pcie-gen4-passive-gpu','4.0',16],
 A30:['https://www.nvidia.com/content/dam/en-zz/Solutions/data-center/products/a30-gpu/pdf/a30-product-brief.pdf#page=7','4.0',16],
 A40:['https://www.nvidia.com/content/dam/en-zz/Solutions/design-visualization/quadro-product-literature/nvidia-a40-product-brief.pdf#page=7','4.0',16],
 'H100 NVL':[dc+'h100/PB-11773-001_v01.pdf#page=7','5.0',16],
 H100:['https://www.nvidia.com/content/dam/en-zz/Solutions/gtcs22/data-center/h100/PB-11133-001_v01.pdf#page=7','5.0',16],
 L40:[dc+'datasheets/L-40/product-brief-L40.pdf#page=7','4.0',16],
 'RTX PRO 6000 Server':['https://www.nvidia.com/en-us/products/workstations/professional-desktop-gpus/rtx-pro-6000-family/','5.0',16],
 'RTX PRO 4500 Server':['https://www.nvidia.com/en-us/data-center/rtx-pro-4500-blackwell-server-edition/','5.0'],
 T4:[dc+'tesla-product-literature/T4%20Product%20Brief.pdf#page=7','3.0',16],
 'Tesla P100':[dc+'tesla-product-literature/NV-tesla-p100-pcie-PB-08248-001-v01.pdf#page=6','3.0',16],
 'Tesla P4':['https://images.nvidia.com/content/pdf/tesla/Tesla-P4-Product-Brief.pdf#page=6','3.0',16]
}
// Process, die area (mm²) and transistor count (billions) describe the silicon, not the board.
const chips:Record<string,[string,string,number?,number?]>={
 GB207:['50','TSMC 4N',149,16.9],GB206:['50','TSMC 4N',181,21.9],GB205:['50','TSMC 4N'],
 AD107:['40','TSMC 4N',146,18.9],AD106:['40','TSMC 4N',190,22.9],
 AD103:['40','TSMC 4N'],AD102:['40','TSMC 4N'],
 GA107:['30','Samsung 8N',200,8.7],GA106:['30','Samsung 8N',276,13.25],
 GA104:['30','Samsung 8N'],GA103:['30','Samsung 8N',496,22],
 TU117:['16','TSMC 12 nm',200,4.7],TU116:['16','TSMC 12 nm',284,6.6],
 TU106:['20','TSMC 12 nm'],TU104:['20','TSMC 12 nm'],TU102:['20','TSMC 12 nm'],
 GP108:['10','Samsung 14 nm',74,1.8],GP107:['10','Samsung 14 nm',132,3.3],
 GP106:['10','TSMC 16 nm',200,4.4],GM108:['900','TSMC 28 nm']
}
function matchChip(g:GPU){
 if(!g.attrs||!g.codenames.length||g.name==='RTX 3060 OEM')return
 const rows=g.codenames.map(code=>chips[code])
 if(rows.some(row=>!row))return
 const [,process,die,transistors]=rows[0]
 const urls=[...new Set(rows.map(([series])=>'https://en.wikipedia.org/wiki/GeForce_'+series+'_series'))]
 function cite(k:string){
  g.state[k]='reference'
  g.evidence[k]=[...new Set([...urls,...g.evidence.codename])]
 }
 if(!g.attrs.process&&rows.every(row=>row[1]===process)){
  g.attrs.process=process
  cite('process')
 }
 if(rows.length!==1)return
 for(const [k,n] of Object.entries({die,transistors})){
  if(n!=null&&g.values[k]==null){g.values[k]=n;cite(k)}
 }
}

// Apply after all source overrides. Never replace an existing measurement or an explicit exclusion.
export function completeSpecs(g:GPU){
 if(g.modded)return g
 matchChip(g)
 const {values:v,state,evidence,name,form}=g
 const cc=g.attrs?.cc??''
 function put(k:string,n:number,url:string,formula?:string,inputs:string[]=[]){
  if(v[k]!=null||state[k]==='not_applicable'||!Number.isFinite(n)||n<=0)return
  v[k]=+n.toFixed(6)
  state[k]=formula?'derived':url===sunway||url.startsWith('https://en.wikipedia.org/')||url.startsWith('https://www.notebookcheck.net/')?'reference':'published'
  evidence[k]=[...new Set([url,...inputs.flatMap(i=>evidence[i]??[])].filter(Boolean))]
  if(formula)(g.calculations??={})[k]=formula
 }
 function listed(url:string,fields:Record<string,number>){
  for(const [k,n] of Object.entries(fields))put(k,n,url)
 }
 function reference(url:string,fields:Record<string,number>,bus?:[string,number?]){
  for(const [k,n] of Object.entries(fields)){
   if(v[k]!=null)continue
   put(k,n,url)
   if(v[k]!=null)state[k]='reference'
  }
  if(bus)link(url,bus[0],bus[1],undefined,true)
 }
 function link(url:string,pcie:string,lanes?:number,note?:string,thirdParty=false){
  if(!g.attrs)return
  for(const [key,value] of Object.entries({pcie,lanes})){
   if(value&&!g.attrs[key]&&state[key]!=='not_applicable'){
    g.attrs[key]=String(value)
    state[key]=note?'derived':thirdParty?'reference':'published'
    if(note)(g.calculations??={})[key]=note
    evidence[key]=[url]
   }
  }
 }
 if(name==='A800'&&v.memory_gb===80)
  link('https://lenovopress.lenovo.com/lp1813-thinksystem-nvidia-a800-pcie-gpu','4.0',16)
 if(name==='T1000'&&v.memory_gb===8)
  listed('https://lenovopress.lenovo.com/lp1924.pdf#page=2',{base_mhz:1065,boost_mhz:1395})
 // CUDA deviceQuery reports per-device cache sizes in bytes and the maximum GPU clock.
 const uga='https://wiki.gacrc.uga.edu/wiki/GPU_Hardware'
 if(name==='H100'&&form==='SXM'&&v.memory_gb===80)reference(uga,{boost_mhz:1980})
 if(name==='L40S')reference(uga,{l2:96})
 if(name==='Tesla V100S')reference(uga,{l2:6,bus_bits:4096,boost_mhz:1597})
 if(name==='A800'&&form==='PCIe'&&v.memory_gb===80)
  reference('https://forums.developer.nvidia.com/t/l2cache-size-of-a800-80gb/289934',{l2:40,bus_bits:5120,boost_mhz:1410})
 if(name==='A10')reference('https://github.com/pytorch/pytorch/issues/105872',{l2:6})
 if(name==='A30')reference('https://www.knom.or.kr/knom-review/v25n2/all.pdf#page=35',{l2:24})
 const chinaCache:Record<string,number>={H20:60,L20:96,L2:36}
 if(chinaCache[name])reference('https://www.nesc.cn/timerfiles/upload/report/2023/11/12/15813284.pdf#page=4',{l2:chinaCache[name]})
 if(form==='PCIe'&&boards[name]){
  const [url,pcie,lanes]=boards[name]
  link(url,pcie,lanes)
  if(name==='H100 NVL'&&v.memory_gb===94)listed(url,{base_mhz:1080,boost_mhz:1785,bus_bits:6016})
  if(name==='H100'&&v.memory_gb===80){
   put('boost_mhz',1755,url)
   // The older board brief quotes the SXM rate. Use the PCIe-specific platform table.
   listed('https://lenovopress.lenovo.com/lp1732-thinksystem-nvidia-h100-pcie-gen5-gpu',{
    nvlink:600,tf32_sparse:756,fp16_sparse:1513,bf16_sparse:1513,fp8_sparse:3026,int8_sparse:3026
   })
  }
 }
 if(form==='PCIe'){
  if(name==='Tesla M40'&&v.memory_gb===12)link('https://images.nvidia.com/content/tesla/pdf/nvidia-teslam40-datasheet.pdf','3.0',16)
  if(name==='H200 NVL')link('https://docs.nvidia.com/certification-technology/certified-systems/configuration-guide/','5.0',16)
  if(name==='Tesla M40'&&v.memory_gb===24)link('https://images.nvidia.com/content/tesla/pdf/78071_Tesla_M40_24GB_Print_Datasheet_LR.PDF','3.0',16)
  if(name==='A100')link(v.memory_gb===40?dc+'a100/pdf/A100-PCIE-Prduct-Brief.pdf#page=7':'https://lenovopress.lenovo.com/lp1734-thinksystem-nvidia-a100-pcie-40-gpu','4.0',16)
 }
 if(form==='SXM'&&name==='H100')link('https://lenovopress.lenovo.com/lp1732-thinksystem-nvidia-h100-pcie-gen5-gpu','5.0',16)
 if(form==='SXM'&&name==='A100'){
  link('https://lenovopress.lenovo.com/lp1734-thinksystem-nvidia-a100-pcie-40-gpu','4.0',16)
  if(v.memory_gb===40&&g.attrs&&!g.attrs.release&&state.release!=='not_applicable'){
   g.attrs.release='2020-05-14'
   state.release='published'
   evidence.release=['https://nvidianews.nvidia.com/news/nvidia-ships-worlds-most-advanced-ai-system-nvidia-dgx-a100-to-fight-covid-19-third-generation-dgx-packs-record-5-petaflops-of-ai-performance']
  }
 }
 if((form==='SXM'&&name==='H200')||(form==='HGX'&&name==='B200')){
  link('https://docs.nvidia.com/reference-architectures/hgx-ai-factory-h100-h200-b200/components','5.0',16,
   '按 NVIDIA HGX 八卡底板的八条 PCIe Gen5 x16 链路推算，每颗 GPU 对应一条 x16 链路。')
 }
 if(name==='GB300 DGX Station'&&v.memory_gb===252)
  listed('https://www.nvidia.com/content/dam/en-zz/nvidiaweb/dgx-station/nvidia-dgx-station-for-windows-datasheet-5726433.pdf#page=3',{tf32_sparse:2500,bf16_sparse:5000})
 if(form==='HGX'&&(name==='B200'||name==='B300')){
  const totals:Record<string,number>={tf32_sparse:18,bf16_sparse:36,int8_sparse:name==='B300'?3:72}
  for(const [key,total] of Object.entries(totals))
   put(key,total*1000/8,'https://www.nvidia.com/en-us/data-center/hgx/','按 NVIDIA HGX 八卡平台的稀疏峰值 ÷ 8 换算单卡，单位从 P 换算至 T。')
 }
 if(form==='superchip'&&name==='GB300'){
  const rack={tf32_sparse:180,bf16_sparse:360,fp16_sparse:360,fp8_sparse:720,fp4_sparse:1440,int8_sparse:24}
  for(const [key,total] of Object.entries(rack))
   put(key,total*1000/36,'https://www.nvidia.com/en-us/data-center/gb300-nvl72/','按 NVIDIA GB300 NVL72 整柜稀疏峰值 ÷ 36 换算双 GPU 模组，单位从 P 换算至 T。')
 }
 const record=referenceSpecs[g.id]
 if(record){
  const [slug,fields,bus,date]=record
  const url='https://technical.city/en/gpu/'+slug
  reference(url,fields,bus)
  if(date&&g.attrs&&!g.attrs.release&&state.release!=='not_applicable'){
   g.attrs.release=date
   state.release='reference'
   evidence.release=[url]
  }
 }
 if(name==='Tesla V100'&&form==='PCIe'&&v.bus_bits===4096)put('l2',6,volta)
 if(!v.l2&&g.codenames.length===1&&v.bus_bits){
  const cache:Record<string,[number,number,string]>={
   GM204:[256,2,'https://developer.nvidia.com/blog/maxwell-most-advanced-cuda-gpu-ever-made/'],
   GP104:[256,2,'https://www.nvidia.com/en-us/geforce/news/geforce-gtx-1080-gaming-perfected/'],
   GP106:[192,1.5,'https://www.nvidia.com/en-us/geforce/news/nvidia-geforce-gtx-1060/']
  }
  const entry=cache[g.codenames[0]]
  if(entry&&v.bus_bits===entry[0])put('l2',entry[1],entry[2],'按相同核心代号与完整显存位宽的 NVIDIA 参考配置估算 L2，具体型号的缓存裁剪未单独确认。',['codename','bus_bits'])
 }
 if(form==='desktop'){
  if(name==='T1000')link(t1000,'3.0',16)
  if(name==='TITAN RTX')link('https://www.nvidia.com/content/geforce-gtx/NVIDIA_TITAN_RTX_User_Guide.pdf','3.0',16)
  if(name==='Quadro M6000'&&v.memory_gb===24)link('https://www.nvidia.com/en-us/products/workstations/previous-quadro-desktop-gpus/','3.0',16)
  if(name==='Quadro RTX 8000')put('nvlink',100,'https://www.nvidia.com/en-us/products/workstations/nvlink-bridges/')
  if(name==='RTX 6000 Ada')put('ai_tops',1457,'https://www.nvidia.com/en-us/products/workstations/rtx-6000/')
  if(name==='RTX A400')put('ai_tops',43.3,'https://www.nvidia.com/en-us/products/workstations/rtx-a400/')
  const compare='https://www.nvidia.com/en-gb/geforce/graphics-cards/compare/'
  if(name==='GTX 1650'&&v.boost_mhz===1665)put('base_mhz',1485,compare)
  if(name==='GTX 1650'&&v.boost_mhz===1590)put('base_mhz',1410,compare)
  if(name==='RTX 2060'&&v.memory_gb===12)put('base_mhz',1470,compare)
  if(name==='RTX 2060'&&v.memory_gb===6)put('base_mhz',1365,'https://en.wikipedia.org/wiki/GeForce_20_series')
  if(/^GTX 16/.test(name)&&g.codenames.length===1)
   put('l2',name.startsWith('GTX 1660')?1.5:1,'https://en.wikipedia.org/wiki/GeForce_16_series')
  if(name==='TITAN V'&&v.memory_gb===12)listed('https://www.nvidia.com/content/nvidiaGDC/zz/en_ZZ/titan/titan-v.html',{base_mhz:1200,boost_mhz:1455})
  if(name==='TITAN RTX')listed('https://www.nvidia.com/en-us/titan/titan-rtx/',{base_mhz:1350,nvlink:100})
  if(name==='RTX 3090')put('nvlink',112.5,gaPaper)
  if(['RTX 2080 Ti FE','RTX 2080','RTX 2080 Super','RTX 2070 Super'].includes(name))
   put('nvlink',g.codenames[0]==='TU102'?100:50,tuPaper,'按 TU102 两条或 TU104 一条 NVLink 链路估算，每条双向 50 GB/s。',['codename'])
 }
 if(form==='laptop'){
  const nb='https://www.notebookcheck.net/NVIDIA-'
  if(name==='GTX 860M 笔记本'&&v.base_mhz===1029&&v.cuda_cores===640)
   put('boost_mhz',1097,'https://www.notebookcheck.net/Nvidia-GeForce-GTX-960M-Review.137893.0.html')
  if(name==='930M 笔记本'&&v.cuda_cores===384)listed(nb+'GeForce-930M.139035.0.html',{base_mhz:928,boost_mhz:941})
  if(name==='940M 笔记本'&&v.cuda_cores===384)listed(nb+'GeForce-940M.138027.0.html',{base_mhz:1072,boost_mhz:1176})
  if(name==='Quadro RTX 3000 笔记本'&&v.power_w===80&&v.cuda_cores===1920)
   listed(nb+'Quadro-RTX-3000-Laptop-Graphics-Card.423876.0.html',{bus_bits:192,base_mhz:945,boost_mhz:1380})
  if(name==='RTX A2000 笔记本'&&v.cuda_cores===2560)
   put('bus_bits',128,nb+'RTX-A2000-Laptop-GPU-GPU-Benchmarks-and-Specs.532536.0.html')
  if(name==='MX350 笔记本'&&v.power_w===25&&v.cuda_cores===640)
   listed(nb+'GeForce-MX350-Laptop-Graphics-Card.448881.0.html',{base_mhz:1354,boost_mhz:1468})
  if(name==='920MX 笔记本'&&v.cuda_cores===256)
   listed(nb+'GeForce-920MX.156034.0.html',{bus_bits:64,base_mhz:965,boost_mhz:993})
  if(name==='930MX 笔记本'&&v.cuda_cores===384)put('bus_bits',64,nb+'GeForce-930MX.156035.0.html')
  if(name==='Quadro K620M 笔记本'&&v.power_w===30&&v.cuda_cores===384)
   listed(nb+'Quadro-K620M.137424.0.html',{bus_bits:64,base_mhz:1029,boost_mhz:1124})
 }
 if(form==='laptop'&&g.arch==='Maxwell'){
  const m800='https://en.wikipedia.org/wiki/GeForce_800M_series'
  const m900='https://en.wikipedia.org/wiki/GeForce_900_series'
  if(name==='840M 笔记本')put('base_mhz',1029,m800)
  if(name==='GTX 850M 笔记本')put('base_mhz',g.attrs?.memory_type==='DDR3'?936:876,m800)
  if(name==='GTX 860M 笔记本'&&v.cuda_cores===640)put('base_mhz',1029,m800)
  if(name==='930MX 笔记本')listed(m900,{base_mhz:952,boost_mhz:1020})
  if(name==='GTX 950M 笔记本'&&v.power_w===75)listed(m900,{base_mhz:914,boost_mhz:1085})
  if(name==='GTX 960M 笔记本')put('base_mhz',1029,m900)
  if(name==='GTX 965M 笔记本'&&g.codenames[0]==='GM204')put('base_mhz',924,m900)
  if(name==='GTX 970M 笔记本')listed(m900,{base_mhz:924,boost_mhz:993})
  if(name==='GTX 980M 笔记本')listed(m900,{base_mhz:1038,boost_mhz:1127})
 }
 if(name==='T1000'&&form==='desktop')put('bus_bits',128,t1000)
 if(name==='TITAN V'&&v.memory_gb===12)put('bus_bits',3072,'https://www.nvidia.com/content/nvidiaGDC/zz/en_ZZ/titan/titan-v.html')
 const generations:Record<string,[string,string]>={
  '7.0':['1','https://docs.nvidia.com/ai-enterprise/release-7/latest/reference/glossary.html'],
  '8.9':['4',ada],
  '9.0':['4','https://docs.nvidia.com/ai-enterprise/release-9/latest/infra-software/vgpu/reference/hopper.html'],
  '10.0':['5',blackwell],
  '10.3':['5','https://docs.nvidia.com/dgx/dgx-station-development-guide/latest/overview.html']
 }
 if(g.attrs&&!g.attrs.tensor_gen&&generations[cc]){
  const [gen,source]=generations[cc]
  g.attrs.tensor_gen=gen
  state.tensor_gen='derived'
  evidence.tensor_gen=[...new Set([source,...(evidence.cc??[])])]
  ;(g.calculations??={}).tensor_gen='按 '+g.arch+' 架构与计算能力 '+cc+' 匹配 Tensor Core 代数。'
 }
 const oem960=name==='GTX 960 OEM'&&v.memory_gb===4&&v.cuda_cores===1024&&v.boost_mhz===1201
 const gtx16=cc==='7.5'&&form==='desktop'&&/^GTX 16/.test(name)
 const mx930=name==='930MX 笔记本'
 if(oem960||gtx16||mx930||(cc==='7.5'&&form==='desktop'&&/^RTX 20/.test(name))){
  for(const [k,n] of Object.entries({pcie:'3.0',lanes:mx930?'8':'16'})){
   if(g.attrs&&!g.attrs[k]){
    g.attrs[k]=n
    state[k]='reference'
    evidence[k]=[oem960?'https://gpus.axiomgaming.net/gpu/geforce-gtx-960-oem':'https://en.wikipedia.org/wiki/GeForce_'+(gtx16?'16':mx930?'900':'20')+'_series']
   }
  }
 }
 if(name==='RTX PRO 6000 Server')put('bus_bits',512,'https://www.nvidia.com/en-us/data-center/rtx-pro-6000-blackwell-server-edition/')
 if(name==='RTX PRO 4500 Server')put('bus_bits',256,'https://www.nvidia.com/en-us/data-center/rtx-pro-4500-blackwell-server-edition/')
 if(name==='RTX 6000 Ada')listed(ada,{
  tf32:182.1,fp16_acc32:364.2,bf16_acc32:364.2,fp8_acc32:728.5,int8:728.5,int4:1457,
  tf32_sparse:364.2,fp16_sparse:728.4,bf16_sparse:728.4,fp8_sparse:1457,int8_sparse:1457,int4_sparse:2914
 })
 if(name==='RTX PRO 6000'||name==='RTX PRO 6000 Max-Q Workstation Edition'){
  const maxQ=name.includes('Max-Q')
  listed(blackwell,{
   boost_mhz:maxQ?2280:2617,mem_rate:28,tf32:maxQ?219.5:251.9,tf32_sparse:maxQ?438.9:503.8,
   fp16_acc32:maxQ?438.9:503.8,bf16_acc32:maxQ?438.9:503.8,fp16_sparse:maxQ?877.9:1007.6,bf16_sparse:maxQ?877.9:1007.6,
   fp8_acc32:maxQ?877.9:1007.6,int8:maxQ?877.9:1007.6,fp8_sparse:maxQ?1755.7:2015.2,int8_sparse:maxQ?1755.7:2015.2,
   fp4_acc32:maxQ?1755.7:2015.2,fp4_sparse:maxQ?3511.4:4030.4
  })
 }
 if(name==='A800 40GB Active'){
  listed(sunway,{tf32_sparse:311.8,bf16_sparse:624,fp16_sparse:624,bf16_acc32:312,int4_sparse:2496})
  put('tf32',155.9,sunway,'同版稀疏 TF32 峰值 311.8 ÷ 2。',['tf32_sparse'])
  put('fp16_acc32',312,sunway,'同版稠密 FP16 列值为 312，按 GA100 的 FP32 累加吞吐估算，表中未单列累加精度。',['cc'])
  put('int8',623.5,sunway,'按 NVIDIA 标称稀疏 INT8 峰值 1247 ÷ 2。',['int8_sparse'])
 }
 if(v.bus_bits&&v.bandwidth_GBps&&state.bandwidth_GBps!=='derived'&&!['superchip','multi'].includes(form)){
  put('mem_rate',v.bandwidth_GBps*8/v.bus_bits,'','由带宽（GB/s）× 8 ÷ 位宽（bit）估算每引脚有效速率，标称带宽可能已取整。',['bandwidth_GBps','bus_bits'])
 }
 const width:Record<string,number>={'5.0':128,'5.2':128,'6.0':64,'6.1':128,'7.0':64,'7.5':64,'8.0':64,'8.6':128,'8.9':128,'9.0':128,'10.0':128,'10.3':128,'12.0':128}
 if(v.cuda_cores&&width[cc]&&v.cuda_cores%width[cc]===0)
  put('sm',v.cuda_cores/width[cc],smTable,'按 CUDA 核心总数 ÷ 每个 SM 的 '+width[cc]+' 个核心换算（计算能力 '+cc+'）。',['cuda_cores','cc'])
 if(v.sm&&v.sm*width[cc]===v.cuda_cores){
  if(['7.0','8.0','8.9','9.0','12.0'].includes(cc)){
   const count=cc==='7.0'?8:4
   put('tensor',v.sm*count,cc==='7.0'?volta:cc==='12.0'?blackwell:cc==='8.9'?ada:cuda,'按每个 SM 配置 '+count+' 个 Tensor 核心换算。',['sm','cc'])
  }
  if(['8.6','8.9','12.0'].includes(cc)&&(/^(RTX |L20$|L2$)/.test(name)))
   put('rt',v.sm,blackwell,'按该系列每个 SM 配置 1 个 RT 核心换算。',['sm','cc'])
 }
 if(!v.fp32){g.sources=[...new Set(Object.values(evidence).flat())];return g}
 const ratio=(k:string,r:number,url:string)=>put(k,v.fp32!*r,url,'按同系列峰值比例 FP32 × '+r+' 估算，沿用该配置的频率与功耗档，实际吞吐可能受限。',['fp32','cc'])
 const divisor:Record<string,number>={'5.0':32,'5.2':32,'6.1':32,'7.0':2,'7.5':32,'8.6':64,'8.9':64,'12.0':64}
 if(divisor[cc])put('fp64',v.fp32/divisor[cc],cc==='7.5'?turing:cuda,'根据计算能力 '+cc+' 的常规浮点吞吐比例，以 FP32 ÷ '+divisor[cc]+' 估算，不含 Tensor Core。',['fp32','cc'])
 if(cc==='7.0'&&v.tensor)ratio('fp16_acc32',8,volta)
 if(cc==='7.5'&&name.startsWith('Quadro RTX'))ratio('fp16_acc32',8,ada)
 // Professional RTX ratios differ from GeForce. Avoid restricted, OEM and server SKUs.
 if(g.category==='workstation'&&['desktop','laptop'].includes(form)&&name.startsWith('RTX ')&&
    ['8.6','8.9','12.0'].includes(cc)&&v.tensor&&v.tensor*32===v.cuda_cores&&name!=='RTX PRO 5500'){
  const paper=cc==='12.0'?blackwell:ada
  ratio('fp16_acc32',4,paper)
  if(v.fp16_acc32){
   for(const [k,r] of Object.entries({tf32:0.5,bf16_acc32:1,int8:2}))
    put(k,v.fp16_acc32*r,paper,'按专业 RTX 同代稠密 FP16（FP32 累加）× '+r+' 推算，非该型号独立列值。',['fp16_acc32'])
  }
  if(cc!=='8.6')ratio('fp8_acc32',8,paper)
  if(cc==='12.0')ratio('fp4_acc32',16,paper)
 }
 if(name==='A16 ×4'&&v.fp16_acc32)put('bf16_acc32',v.fp16_acc32,ada,'按 Ampere 同累加精度下 BF16 与 FP16 等吞吐推算，四颗 GPU 合计。',['fp16_acc32'])
 if(cc==='6.1'&&g.arch==='Pascal')
  put('int8_dp4a',4*v.fp32,'https://developer.nvidia.com/blog/?p=7311','按同频每条 DP4A 计 8 次整数运算、每条 FP32 FMA 计 2 次运算，理论峰值为 FP32 × 4。',['fp32','cc'])
 if(cc==='8.6'&&['RTX 3050 OEM','RTX 3060 OEM'].includes(name)&&v.tensor&&v.tensor*32===v.cuda_cores){
  for(const [key,r] of Object.entries({tf32:1,fp16_acc32:2,bf16_acc32:2,int8:8}))ratio(key,r,gaPaper)
 }
 if(cc==='7.5'&&name.startsWith('Quadro RTX')&&v.fp16_acc32)
  put('int8',2*v.fp16_acc32,ada,'参考 Quadro RTX 6000 的稠密 INT8 与 FP16 峰值比例 2:1，按当前配置估算。',['fp16_acc32'])
 if(v.int4_sparse&&cc==='8.0')put('int4',v.int4_sparse/2,ampere,'按同版 INT4 结构化稀疏峰值 ÷ 2 估算稠密峰值。',['int4_sparse'])
 if(v.int8&&['7.5','8.6','8.9'].includes(cc)&&/^(Quadro RTX |RTX |TITAN RTX)/.test(name))
  put('int4',2*v.int8,ada,'按同代 RTX 稠密 INT4 与 INT8 峰值比例 2:1 估算。',['int8'])
 // Only infer 2:4 peaks for families with matching dense/sparse throughput tables.
 const sparsePaper:Record<string,string>={'8.0':ampere,'8.6':gaPaper,'8.9':ada,'9.0':'https://developer.nvidia.com/blog/?p=67288','12.0':blackwell}
 if(sparsePaper[cc]&&v.tensor&&!/ D( |$)| Server$/.test(name)&&name!=='RTX PRO 5500'){
  const pairs:Record<string,string>={tf32:'tf32',fp16:'fp16_acc32',bf16:'bf16_acc32',int8:'int8'}
  if(['8.0','8.6','8.9'].includes(cc))pairs.int4='int4'
  if(['8.9','9.0','12.0'].includes(cc))pairs.fp8='fp8_acc32'
  if(cc==='12.0')pairs.fp4='fp4_acc32'
  for(const [precision,key] of Object.entries(pairs)){
   const dense=v[key]
   if(dense)put(precision+'_sparse',2*dense,sparsePaper[cc],'按同精度稠密峰值 × 2 估算 2:4 结构化稀疏理论上限，沿用原累加精度。实际性能取决于模型和算子。',[key,'cc'])
  }
 }
 g.sources=[...new Set(Object.values(evidence).flat())]
 return g
}
