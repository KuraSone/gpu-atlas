import type {GPU} from './data'

const product='https://www.nvidia.com/en-us/products/workstations/'
const bridge=product+'nvlink-bridges/'
const compare='https://gcp-cdnx.nvidia.com/en-gb/geforce/graphics-cards/compare/'
const volta='https://www.nvidia.com/content/dam/en-zz/Solutions/Data-Center/tesla-product-literature/volta-architecture-whitepaper.pdf'
const turing='https://www.nvidia.com/content/dam/en-zz/Solutions/design-visualization/technologies/turing-architecture/NVIDIA-Turing-Architecture-Whitepaper.pdf'
const ampere='https://www.nvidia.com/content/PDF/nvidia-ampere-ga-102-gpu-architecture-whitepaper-v2.pdf'
const ultra='https://developer.nvidia.com/blog/inside-nvidia-blackwell-ultra-the-chip-powering-the-ai-factory-era/'
const mx='https://www.notebookcheck.net/NVIDIA-GeForce-MX570-GPU-Benchmarks-and-Specs.586934.0.html'
const lenovo:Record<string,string>={
 'RTX PRO 6000 Server':'lp2263-thinksystem-nvidia-rtx-pro-6000-blackwell-server-edition-pcie-gen5-gpu',
 'RTX PRO 4500 Server':'lp2391-thinksystem-nvidia-rtx-pro-4500-blackwell-server-edition-pcie-gen5-gpu',
 'RTX PRO 6000 Max-Q Workstation Edition':'lp2364-thinksystem-nvidia-rtx-pro-6000-blackwell-max-q-workstation-edition-gpu',
 'RTX PRO 4500':'lp2443.pdf#page=4'
}
export function lacksTensor(g:Pick<GPU,'arch'|'name'>){
 return ['Maxwell','Pascal'].includes(g.arch)||/^(GTX |MX(?!570)|Quadro T|T[456]00|T1000)/.test(g.name)
}

function noBridge(g:GPU):string|undefined{
 const {name,arch,category,form,codenames:[chip]}=g
 if(lenovo[name])return 'https://lenovopress.lenovo.com/'+lenovo[name]
 if(['A2','A10','A16 ×4','L40','L4'].includes(name))
  return 'https://images.nvidia.com/data-center/technical-brief-gpu-positioning-virtualized-compute-and-graphics-workloads.pdf#page=6'
 if(name==='L40S')return 'https://www.nvidia.com/en-us/data-center/l40s/'
 if(name==='TITAN V')return 'https://www.techpowerup.com/239519/nvidia-titan-v-lacks-sli-or-nvlink-support'
 if(arch==='Ada Lovelace'&&form!=='desktop')return 'https://www.techpowerup.com/299107/jensen-confirms-nvlink-support-in-ada-lovelace-is-gone'
 if(name==='RTX 2000 Ada')return 'https://forums.developer.nvidia.com/t/rtx-a6000-ada-no-more-nv-link-even-on-pro-gpus/230874/2'
 if(form==='PCIe'&&name.startsWith('Tesla V100')&&name!=='Tesla V100 FHHL')return 'https://www.nvidia.com/en-us/data-center/v100./'
 if((arch==='Pascal'&&chip!=='GP100')||(name==='Tesla P100'&&form==='PCIe'))return 'https://developer.nvidia.com/blog/inside-pascal/'
 if(chip==='TU106')return turing
 if(chip==='GA104')return ampere+'#page=46'
 if(category==='workstation'&&form==='desktop'){
  if(arch==='Ada Lovelace'&&name!=='RTX 2000 Ada')return g.evidence.fp8_sparse?.[0]
  if(['Ampere','Turing'].includes(arch))return bridge
 }
 if(category==='workstation'&&form==='laptop'&&['Turing','Ampere'].includes(arch))
  return 'https://www.nvidia.com/content/dam/en-zz/Solutions/design-visualization/rtx/quadro-ampere-linecard-us-nvidia.pdf#page=2'
 if(arch==='Maxwell')return 'https://developer.nvidia.com/blog/inside-pascal/'
 if(category==='consumer'&&form==='desktop'&&['Ada Lovelace','Blackwell','Ampere','Turing'].includes(arch))return compare
}

export function tensorSpecs(g:GPU){
 if(g.modded)return g
 const {values:v,state,evidence,name,arch,form,category}=g
 function rate(k:string,n:number,url:string,why?:string,refs:string[]=[]){
  if(v[k]!=null||!(n>0)||!url)return
  v[k]=n
  state[k]=why?'derived':'published'
  evidence[k]=[...new Set([url,...refs])]
  if(why)(g.calculations??={})[k]=why
 }
 function na(k:string,url:string){
  if(v[k]!=null||g.attrs?.[k]!=null)return
  state[k]='not_applicable'
  evidence[k]=[url]
 }
 if(name==='Quadro GP100')rate('nvlink',160,'https://www.nvidia.com/content/apac/gtc/ja/pdf/2018/2040.pdf#page=27')
 if(name==='RTX 3090 Ti')rate('nvlink',112.5,ampere+'#page=7','按 GA102 四条链路的双向合计上限估算，型号支持情况见 GeForce 对照表。',[compare])
 if(name==='GH200'&&v.memory_gb===96)rate('nvlink',900,'https://developer.nvidia.com/blog/announcing-nvidia-dgx-gh200-first-100-terabyte-gpu-memory-system/')
 if(name==='GB300')rate('nvlink',3600,ultra,'双 GPU 模组按每颗 1.8 TB/s × 2 合计，不含 CPU 的 NVLink-C2C。')
 if(v.nvlink==null){
  const url=noBridge(g)
  if(url)na('nvlink',url)
 }
 if(lacksTensor(g)){
  const source=['Maxwell','Pascal'].includes(arch)?volta:category==='consumer'?compare:'https://www.nvidia.com/content/dam/en-zz/Solutions/design-visualization/rtx/quadro-ampere-linecard-us-nvidia.pdf#page=2'
  for(const k of ['ai_tops','tensor','vendor_tensor'])na(k,source)
 }
 if(name.startsWith('MX570')){
  for(const k of ['tensor','rt','vendor_tensor','ai_tops','tf32','bf16_acc32','fp16_acc32','int8','int4','tf32_sparse','bf16_sparse','fp16_sparse','int8_sparse','int4_sparse'])evidence[k]=[mx,...(evidence.cuda_cores??[])]
 }
 // Separate the model-specific headline rating from comparable per-format figures.
 if(name==='RTX 4000 SFF Ada')rate('ai_tops',307,product+'rtx-4000-sff/')
 if(name==='RTX PRO 6000 Server')rate('ai_tops',4000,'https://lenovopress.lenovo.com/'+lenovo[name],'联想列出 FP4 AI 峰值 4 PFLOPS，换算为 4000 TOPS，未区分稀疏性。')
 if(category==='workstation'&&arch==='Ada Lovelace'&&form==='desktop'&&v.fp8_sparse&&name!=='RTX 4000 Ada')
  rate('ai_tops',v.fp8_sparse,product+'rtx-6000/','沿用同代专业 RTX 的稀疏 FP8 口径，以本型号 FP8 标称峰值换算，非单列 AI TOPS。',evidence.fp8_sparse)
 if(name==='RTX 4000 Ada')evidence.vendor_tensor=evidence.ai_tops=[product+'rtx-4000/',...evidence.fp8_sparse]
 if(name==='GH200'&&v.memory_gb===144)rate('nvlink',900,'https://www.nvidia.com/en-us/data-center/nvlink/','按 GH200 NVL32 的 Hopper GPU 间 NVLink 单卡上限估算，不计 CPU 互联。',['https://developer.nvidia.com/blog/one-giant-superchip-for-llms-recommenders-and-gnns-introducing-nvidia-gh200-nvl32/'])
 if((/^(RTX |Quadro RTX |TITAN RTX)/.test(name)||category==='datacenter')&&v.tensor){
  if(arch==='Turing'&&v.int8)rate('ai_tops',v.int8,turing,'以本配置稠密 INT8 Tensor 峰值估算 AI TOPS，不含稀疏加速，非厂商单列值。',evidence.int8)
  if(arch==='Ampere'&&v.int8_sparse)rate('ai_tops',v.int8_sparse,product+'rtx-a400/','以本配置的稀疏 INT8 Tensor 峰值估算 AI TOPS，非厂商单列值。',evidence.int8_sparse)
 }
 if(category==='datacenter'&&['Ada Lovelace','Hopper'].includes(arch)&&v.fp8_sparse)
  rate('ai_tops',v.fp8_sparse,evidence.fp8_sparse[0],'按本配置稀疏 FP8 Tensor 峰值换算，非单列 AI TOPS，不代表实测推理速度。',evidence.fp8_sparse)
 if((category==='datacenter'||form==='superchip')&&arch.startsWith('Blackwell')&&v.fp4_sparse)
  rate('ai_tops',v.fp4_sparse,evidence.fp4_sparse[0],'按本配置稀疏 FP4 Tensor 峰值换算，双 GPU 模组按两颗合计，非单列 AI TOPS。',evidence.fp4_sparse)
 if(name==='RTX PRO 4500 Server')rate('ai_tops',1600,evidence.vendor_tensor[0],'按服务器版 FP4 Tensor 峰值 1.6 PFLOPS 换算，稀疏性未注明。')
 function headline(value:string,urls:string[]){
  if(g.attrs?.vendor_tensor||!urls?.length)return
  ;(g.attrs??={}).vendor_tensor=value
  state.vendor_tensor='published'
  evidence.vendor_tensor=urls.slice()
 }
 if(name==='RTX 3090 Ti')headline('320 TFLOPS',['https://www.nvidia.com/en-us/geforce/news/geforce-rtx-3090-ti-out-now/'])
 if(name==='RTX 3060'&&v.memory_gb===12)headline('101 TFLOPS',['https://nvidianews.nvidia.com/news/nvidia-introduces-geforce-rtx-3060-next-generation-of-the-worlds-most-popular-gpu/'])
 if(name==='RTX 3080'&&v.memory_gb===10)headline('FP16 (FP16 accumulate, 2:4) 238 TFLOPS',[ampere+'#page=25'])
 if(name==='RTX 2080 Ti FE')headline('113.8 TFLOPS',[turing])
 if(name==='RTX 2060 Super')headline('57 TFLOPS',['https://www.nvidia.com/en-us/geforce/news/geforce-rtx-20-series-super-gpus/'])
 if(name==='TITAN V')headline('110 TFLOPS',['https://nvidianews.nvidia.com/news/nvidia-titan-v-transforms-the-pc-into-ai-supercomputer'])
 if(name==='GB300')headline('FP4 30000 / FP4 (2:4) 40000 TFLOPS',[ultra])
 // Retain only directly published, sourced Tensor ratings. Never promote a derived peak.
 if(name!=='RTX 4000 Ada'){
  for(const [k,label] of [['fp4_sparse','FP4 (2:4)'],['fp8_sparse','FP8 (2:4)'],['fp16_sparse','FP16 (2:4)'],['fp16_acc32','FP16']]){
   if(v[k]&&state[k]==='published'&&evidence[k]?.some(u=>/\.nvidia\.(com|cn)\//.test(u))){
    const detail=category==='consumer'&&k!=='fp4_sparse'?' (FP32 accumulate)':''
    headline(label+detail+' '+v[k]+' TFLOPS',evidence[k])
    break
   }
  }
 }
 g.sources=[...new Set(Object.values(evidence).flat())]
 return g
}
