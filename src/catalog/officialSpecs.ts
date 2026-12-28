import type {GPU} from './data'

const root='https://www.nvidia.com/'
const blackwell=root+'content/dam/en-zz/Solutions/design-visualization/quadro-product-literature/pdf/NVIDIA-RTX-Blackwell-PRO-GPU-Architecture-v1_1.pdf'
const ada='https://images.nvidia.com/aem-dam/en-zz/Solutions/technologies/NVIDIA-ADA-GPU-PROVIZ-Architecture-Whitepaper_1.1.pdf'
const ampere=root+'content/PDF/nvidia-ampere-ga-102-gpu-architecture-whitepaper-v2.pdf'
const turing='https://images.nvidia.com/aem-dam/en-zz/Solutions/design-visualization/technologies/turing-architecture/NVIDIA-Turing-Architecture-Whitepaper.pdf'
const volta=root+'content/dam/en-zz/Solutions/Data-Center/tesla-product-literature/volta-architecture-whitepaper.pdf'
const cuda='https://docs.nvidia.com/cuda/archive/12.9.2/cuda-c-programming-guide/index.html#arithmetic-instructions'

// Forum posts live on nvidia.com subdomains but are written by users.
export const isOfficial=(url:string)=>/^https?:\/\/(?:[\w-]+\.)*nvidia\.(?:com|cn)\//i.test(url)&&!/^https?:\/\/(?:forums\.|devtalk\.|[^/]+\/en-us\/geforce\/forums)/i.test(url)

// Units per SM and throughput ratios, keyed by CUDA compute capability.
type Family={cores:number,fp64?:number,tensor?:number,generation?:string,paper:string}
const families:Record<string,Family>={
 '5.0':{cores:128,fp64:32,paper:cuda},'5.2':{cores:128,fp64:32,paper:cuda},
 '6.0':{cores:64,fp64:2,paper:cuda},'6.1':{cores:128,fp64:32,paper:cuda},
 '7.0':{cores:64,fp64:2,tensor:8,generation:'1',paper:volta},
 '7.5':{cores:64,fp64:32,tensor:8,generation:'2',paper:turing},
 '8.0':{cores:64,fp64:2,tensor:4,generation:'3',paper:'https://developer.nvidia.com/blog/nvidia-ampere-architecture-in-depth/'},
 '8.6':{cores:128,fp64:64,tensor:4,generation:'3',paper:ampere},
 '8.9':{cores:128,fp64:64,tensor:4,generation:'4',paper:ada},
 '9.0':{cores:128,fp64:2,tensor:4,generation:'4',paper:'https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/'},
 '12.0':{cores:128,fp64:64,tensor:4,generation:'5',paper:blackwell}
}
// Silicon facts published for the chip itself. They hold for every board built on that chip.
const inference='https://developer.nvidia.com/blog/new-pascal-gpus-accelerate-inference-in-the-data-center/'
const blackwellGeForce='https://images.nvidia.cn/aem-dam/Solutions/geforce/blackwell/nvidia-rtx-blackwell-gpu-architecture.pdf'
const adaGeForce='https://images.nvidia.com/aem-dam/Solutions/geforce/ada/nvidia-ada-gpu-architecture.pdf'
const processes:Record<string,[string,string]>={
 GM107:['28 nm','https://developer.nvidia.com/blog/5-things-you-should-know-about-new-maxwell-gpu-architecture/'],
 GM200:['28 nm',inference],GM206:['28 nm',inference],GM204:['28 nm','https://developer.nvidia.com/blog/maxwell-most-advanced-cuda-gpu-ever-made/'],
 GP100:['16 nm','https://developer.nvidia.com/blog/inside-pascal/'],GP104:['16 nm',inference],
 GV100:['TSMC 12 nm FFN','https://images.nvidia.com/aem-dam/en-zz/Solutions/data-center/nvidia-ampere-architecture-whitepaper.pdf#page=36'],
 TU102:['12 nm FFN',turing+'#page=8'],TU104:['12 nm FFN',turing+'#page=58'],TU106:['12 nm FFN',turing+'#page=63'],
 GA102:['Samsung 8N',blackwellGeForce+'#page=48'],GA104:['Samsung 8N',blackwellGeForce+'#page=56']
}
const precision=['tf32','fp16_acc32','bf16_acc32','int8','fp8_acc32','int4','fp4_acc32']

export function valueIsOfficial(g:GPU,k:string){
 const value=k==='codename'?g.codenames[0]:g.attrs?.[k]??g.values[k]
 const urls=g.evidence[k]??[]
 return value!=null&&['published','derived'].includes(g.state[k])&&urls.length>0&&urls.every(isOfficial)
}

// Replace third-party values with figures computed from NVIDIA inputs. Never touch an NVIDIA listing.
export function preferOfficial(g:GPU){
 if(g.modded||g.form==='superchip')return g
 const {values:v,state,evidence,arch,form,name}=g
 const known=(k:string)=>valueIsOfficial(g,k)
 function derive(k:string,n:number,formula:string,inputs:string[],paper?:string,digits=3){
  if(known(k)||state[k]==='not_applicable'||!Number.isFinite(n)||n<=0||!inputs.every(known))return
  if(k in g.values)v[k]=+n.toFixed(digits)
  state[k]='derived'
  evidence[k]=[...new Set([...(paper?[paper]:[]),...inputs.flatMap(i=>evidence[i])])]
  ;(g.calculations??={})[k]=formula
 }
 const chip=g.codenames.length===1?g.codenames[0]:''
 if(processes[chip]&&g.attrs&&!known('process')){
  g.attrs.process=processes[chip][0]
  state.process='published'
  evidence.process=[processes[chip][1]]
 }
 if(chip==='GP106'&&!known('transistors')){
  v.transistors=4.4
  state.transistors='published'
  evidence.transistors=['https://www.nvidia.com/en-us/geforce/news/nvidia-geforce-gtx-1060/']
 }
 if(form==='multi')return g
 const old=v.fp32
 const stale=new Set((evidence.fp32??[]).filter(u=>!isOfficial(u)))
 derive('fp32',v.cuda_cores!*v.boost_mhz!*2/1e6,'按官方 CUDA 核心数 × 官方 Boost 频率 × 2 换算。',['cuda_cores','boost_mhz'])
 if(known('fp32')&&old&&stale.size)for(const k of precision){
  if(state[k]!=='derived'||v[k]==null||!evidence[k]?.some(u=>stale.has(u)))continue
  const ratio=Math.round(v[k]!/old*2)/2
  v[k]=+(v.fp32!*ratio).toFixed(1)
  evidence[k]=[...new Set([...evidence[k].filter(u=>!stale.has(u)),...evidence.fp32])]
  ;(g.calculations??={})[k]='按 NVIDIA 架构白皮书的同代吞吐比例，以 FP32 × '+ratio+' 换算，该型号没有单列此精度。'
 }
 // NVIDIA rates AI TOPS as sparse FP4 on Blackwell, sparse FP8 on professional Ada and sparse INT8 on GeForce Ada.
 // GeForce runs FP32-accumulating formats at half the professional rate, so the divisors differ.
 const geforce=g.category==='consumer'
 const top=arch==='Blackwell'?'fp4_sparse':arch==='Ada Lovelace'?(geforce?'int8_sparse':'fp8_sparse'):''
 if(top&&!/ D( |$)/.test(name)&&['desktop','laptop'].includes(form)&&known(top)&&v.ai_tops===v[top]){
  const steps:Record<string,number>=arch==='Blackwell'
   ?geforce
    ?{fp4_acc32:2,int8_sparse:2,int8:4,fp8_sparse:4,fp8_acc32:8,fp16_sparse:8,bf16_sparse:8,fp16_acc32:16,bf16_acc32:16,tf32_sparse:16,tf32:32}
    :{fp4_acc32:2,fp8_sparse:2,int8_sparse:2,fp8_acc32:4,int8:4,fp16_sparse:4,bf16_sparse:4,fp16_acc32:8,bf16_acc32:8,tf32_sparse:8,tf32:16}
   :geforce
    ?{int4_sparse:0.5,int4:1,int8:2,fp8_sparse:2,fp8_acc32:4,fp16_sparse:4,bf16_sparse:4,fp16_acc32:8,bf16_acc32:8,tf32_sparse:8,tf32:16}
    :{int4_sparse:0.5,int4:1,int8_sparse:1,fp8_acc32:2,int8:2,fp16_sparse:2,bf16_sparse:2,fp16_acc32:4,bf16_acc32:4,tf32_sparse:4,tf32:8}
  const label=top.startsWith('fp4')?'FP4':top.startsWith('fp8')?'FP8':'INT8'
  const paper=arch==='Blackwell'?(geforce?blackwellGeForce+'#page=47':blackwell+'#page=46'):geforce?adaGeForce+'#page=29':ada+'#page=29'
  for(const [k,step] of Object.entries(steps)){
   if(state[k]==='published'&&known(k))continue
   const operation=step<1?' × '+1/step+' 换算':step===1?'直接取用同一数值':' ÷ '+step+' 换算'
   // An earlier estimate may already cite only NVIDIA pages, so clear it before recomputing.
   v[k]=null
   delete state[k]
   derive(k,v[top]!/step,'由官方 AI TOPS（'+label+' 稀疏峰值）'+operation+'，比例取自 NVIDIA 架构白皮书。',[top],paper,1)
  }
 }
 derive('bandwidth_GBps',v.mem_rate!*v.bus_bits!/8,'按官方每引脚速率（Gbps）× 官方位宽（bit）÷ 8 换算。',['mem_rate','bus_bits'],undefined,1)
 derive('mem_rate',v.bandwidth_GBps!*8/v.bus_bits!,'由官方带宽（GB/s）× 8 ÷ 官方位宽（bit）换算每引脚有效速率。',['bandwidth_GBps','bus_bits'])
 const family=families[g.attrs?.cc??'']
 if(!family)return g
 const {cores,fp64,tensor,generation,paper}=family
 if(v.cuda_cores&&v.cuda_cores%cores===0)
  derive('sm',v.cuda_cores/cores,'按官方 CUDA 核心数 ÷ 每个 SM 的 '+cores+' 个核心换算。',['cuda_cores','cc'],paper)
 if(tensor&&state.tensor!=='not_applicable'&&!/^(GTX |MX|Quadro T|T\d+00)/.test(name)){
  derive('tensor',v.sm!*tensor,'按每个 SM 配置 '+tensor+' 个 Tensor 核心换算，SM 数由官方资料确定。',['sm'],paper)
  if(generation&&g.attrs&&!known('tensor_gen')&&known('cc')){
   g.attrs.tensor_gen=generation
   derive('tensor_gen',1,'按官方计算能力 '+g.attrs.cc+' 对应的架构确定 Tensor Core 代数。',['cc'],paper)
  }
  if(['7.5','8.6','8.9','12.0'].includes(g.attrs!.cc))
   derive('rt',v.sm!,'该代每个 SM 配置 1 个 RT 核心，SM 数由官方资料确定。',['sm'],paper)
 }
 if(fp64)derive('fp64',v.fp32!/fp64,'按架构资料的常规双精度比例，以官方 FP32 ÷ '+fp64+' 换算，不含 Tensor Core。',['fp32','cc'],paper,4)
 return g
}
