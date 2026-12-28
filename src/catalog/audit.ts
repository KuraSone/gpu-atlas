import type { GPU } from './data'
import {lacksTensor} from './tensorSpecs'
import {officialGap} from './officialGaps'
import {measuredGap,measuredReason} from './measuredSpecs'

const nv = (u:string) => /^https?:\/\/(?:[\w-]+\.)*nvidia\.(?:com|cn)\//i.test(u)
const partner = (u:string) => /^https?:\/\/(?:lenovopress\.lenovo\.com|psref\.lenovo\.com|www\.pny\.com)\//i.test(u)
const coreFields = ['process','transistors','die']
const scope:Record<string,string> = {
 fp32:'需要该版本的单精度峰值，核心数和时钟只能用于计算理论值。',
 fp64:'需要常规双精度峰值，不能用 FP64 Tensor Core 吞吐量替代。',
 memory_type:'容量不能确定显存颗粒类型。', memory_gb:'不能用整系列的最大显存代表当前配置。',
 bandwidth_GBps:'需要该显存版本的带宽，位宽与速率相乘是换算值。',
 cuda_cores:'需要该配置实际启用的 CUDA 核心数，完整芯片规格可能更高。',
 bus_bits:'需要该版本启用的显存总线位宽，不能由容量确定。',
 mem_rate:'需要每引脚有效速率，显存时钟或总带宽均不是该指标。',
 base_mhz:'需要默认基础频率，不能使用 Boost 上限。',boost_mhz:'需要该功耗档的 Boost 频率，不能用基础频率代替。',
 power_w:'需要对应版型的显卡功耗，整机电源建议值不可代用。',
 sm:'需要实际启用的 SM 数，未按 CUDA 核心数反推。',tensor:'需要启用的 Tensor 核心数，不能用 AI TOPS 代表数量。',
 rt:'需要启用的 RT 核心数，不能用光追算力代替。',
 l2:'需要实际启用的 L2 容量，完整芯片与裁剪型号可能不同。',
 nvlink:'需确认该卡支持 NVLink 并给出双向带宽，PCIe 和 CPU 互连带宽不可代替。',
 msrp:'需要该配置的美元首发建议价，零售价和整机售价不适用。',release:'需要实际上市日期，发布会日期和驱动发布日期不等于开售日期。',
 cc:'需在 CUDA 名录中匹配该版本，架构名称不能单独证明计算能力。',
 pcie:'需要对应板卡的 PCIe 代际，主机插槽规格不能代替。',lanes:'需要电气通道数，物理插槽长度不能证明实际通道数。',
 ai_tops:'未匹配到该版本单列的 AI TOPS，不用任意精度峰值补填。',
 tensor_gen:'需要该型号的 Tensor Core 代际，CUDA 计算能力不等于核心代数。',
 vendor_tensor:'暂未找到该配置可直接引用的 Tensor 标称值，不用推算结果代替。',
 system_power:'需要整个模组或系统的功耗，单 GPU 功耗不能直接代用。',
 int8_dp4a:'只记录明确列出的 DP4A 整数吞吐量，与 Tensor INT8 分开。'
}
function irrelevant(g:GPU,k:string){
 const old=['Maxwell','Pascal'].includes(g.arch)
 const noTC=lacksTensor(g)
 if(k==='ai_tops'&&noTC)return '本栏统计 Tensor Core 的 AI 峰值，此型号没有 Tensor Core。普通 CUDA 或 DP4A 运算另计。'
 if(k==='nvlink'&&g.state[k]==='not_applicable')return '此配置不提供 GPU 间 NVLink，PCIe、SLI 和 CPU 互联不计入带宽。'
 const early=old||['Volta','Turing'].includes(g.arch)
 if((k==='int4'||k==='int4_sparse')&&['Hopper','Blackwell','Blackwell Ultra'].includes(g.arch))return 'CUDA 计算能力表 36 未列出该代 Tensor Core 的 INT4 输入支持。FP4 是浮点格式。'
 if(k==='nvlink'&&g.category==='consumer'&&['Ada Lovelace','Blackwell'].includes(g.arch))return '该代 GeForce 未提供 NVLink 显卡互连。'
 if(k==='nvlink'&&g.arch==='Maxwell')return 'Maxwell 早于首批支持 NVLink 的 Pascal GPU。'
 if(k==='nvlink'&&g.category==='consumer'&&!g.modded&&(
  g.arch==='Pascal'||/^GTX 16/.test(g.name)||
  (g.form==='desktop'&&/^(RTX 30(50|60|70|80)|RTX 2060|RTX 2070$)/.test(g.name))
 ))return '该型号没有 NVLink 接口，传统 SLI 带宽不能填入此栏。'
 if(k==='system_power'&&g.form!=='superchip')return '当前条目按显卡或加速卡统计，模组和整机功耗另列。'
 if(k==='power_w'&&g.form==='superchip')return '该条目是 CPU 与 GPU 组合，不能把'+(g.attrs?.system_power??'整模组功耗')+'填成单 GPU 功耗。'
 if(k==='int8_dp4a'&&g.arch!=='Pascal')return '本库将这一列限定为 Pascal 的 DP4A 指标。'
 if(k==='msrp'&&g.form==='laptop')return '本项只比较独立显卡首发价，笔记本整机价格不适用。'
 if(g.arch==='Pascal'&&g.codenames[0]==='GP100'&&k==='int8_dp4a')return 'GP100 的计算能力为 6.0，DP4A 需要 6.1 或更高。'
 if(k==='rt'&&(noTC||g.arch==='Volta'||/^(GA100|GH100|GB100|GB110)$/.test(g.codenames[0])))return '该系列没有独立 RT 核心。'
 if(noTC&&/^(tf32|fp\d+_|int[48]$|int[48]_sparse|bf16|tensor|vendor_tensor)/.test(k))return g.arch+' 的该系列没有 Tensor Core。普通指令吞吐量不计入此项。'
 if(early&&(k.endsWith('_sparse')||k==='tf32'||k==='bf16_acc32'))return '该代不支持此项所需的 Ampere 或更新一代 Tensor Core 功能。'
 if((early||g.arch==='Ampere')&&k.startsWith('fp8'))return '该代早于 FP8 Tensor Core。'
 if(!g.arch.startsWith('Blackwell')&&/^fp[46]_/.test(k))return '此架构没有对应的 FP4 或 FP6 Tensor Core 路径。'
 if(g.arch==='Volta'&&/^int[48]$/.test(k))return 'Volta Tensor Core 不提供此整数精度。'
 if(g.state[k]==='not_applicable')return '此配置在源数据中标为不适用，不以零参与排名。'
 return ''
}
function requirement(g:GPU,k:string){
 if(g.arch==='Volta'&&k==='ai_tops'&&!g.modded)return 'Volta 的 Tensor 规格采用 FP16，未找到单列 AI TOPS，保留原 TFLOPS 口径。'
 if(g.name.startsWith('MX570')&&g.evidence[k]?.[0]?.includes('MX570-GPU'))return 'Notebookcheck 提到 2 GB 版理论上具备相关核心，尚未核实该配置启用的单元数和吞吐。'
 if(g.name==='RTX 4000 Ada'&&['vendor_tensor','ai_tops'].includes(k))return 'NVIDIA 产品页列出 427.6 TFLOPS，规格表列出 327.6 TFLOPS，暂不换算。'
 if(g.name==='A100'&&g.form==='SXM'&&g.values.memory_gb===80&&k==='release')return 'NVIDIA 在发布 80 GB 版时仅预计当季发货，未给出具体首发日。'
 if(g.name==='Quadro T1000 笔记本'&&['base_mhz','boost_mhz'].includes(k))return 'Technical City 的 GDDR6 版带宽为 192 GB/s，NVIDIA 列为 128 GB/s，无法确认时钟配置一致。'
 if(g.name==='H200'&&k==='l2')return 'NVIDIA 培训材料列出 50 MiB，另有 60 MiB 的实测来自 H200 NVL，尚未核实 SXM 版。'
 if(g.name==='Quadro P520 笔记本'&&g.values.memory_gb===4&&['bus_bits','mem_rate','base_mhz','boost_mhz'].includes(k))return '现有移动版时钟和位宽资料对应 2 GB、18 W，无法确认此 4 GB、25 W 版本。'
 if(g.name==='B300'&&k==='lanes')return 'HGX B300 参考底板列出 Gen5 x16 链路，未核实本条 Gen6 接口的电气通道数。'
 if(g.name==='GTX 950 OEM'&&['power_w','pcie','lanes','release'].includes(k))return '匹配到 937 / 1203 MHz 的 OEM 记录为 4 GB，本条是 2 GB。零售版仅有 768 个核心，也不能代用。'
 if(g.name==='GTX 960 OEM'&&k==='power_w')return g.values.memory_gb===4?'匹配 GM206、4 GB 和 1201 MHz 的资料只给出建议电源功率，不能作为显卡功耗。':'GM204、3 GB、192 位 OEM 版的功耗栏为空，不能套用 GM206 零售版的 120 W。'
 if(g.codenames[0]==='GM108'&&['die','transistors'].includes(k))return 'GM108 的第三方表格存在相互矛盾的面积和晶体管数，缺少对应裸片的原厂资料。'
 if(k==='die'&&['GB100','GB110'].includes(g.codenames[0]))return '该 GPU 使用多裸片封装，现有记录未区分单片面积、裸片合计与封装面积。'
 if(g.name==='RTX 3060 OEM'&&k==='process')return 'GA106 与 GA104 的型号映射存在冲突，尚未核实该 OEM 板卡的芯片资料。'
 if(g.name==='H800 NVL'&&/^(cuda_cores|sm$|tensor$|fp|tf|bf|int)/.test(k))return '联想 LP1814 的 94 GB NVL 列将核心数和主要算力标为 TBD，不能套用 80 GB PCIe 版。'
 if(/^(tf32|bf16|fp\d+_|int[48])/.test(k)){
  if(g.name==='RTX PRO 5500')return '该版的 2376 AI TOPS 是稀疏 FP4 峰值，无法据此确定其他精度或累加方式下的吞吐。'
  if(/^RTX PRO .* Server$/.test(g.name))return '服务器版规格页列出 '+g.attrs?.vendor_tensor+'，未明确区分稠密与稀疏口径，不能沿用工作站版的比例。'
  if(/^RTX (4090|5090) D/.test(g.name))return 'D 系列的 AI 吞吐限制与标准版不同，现有资料不足以确认该精度的独立峰值。'
  if(g.name.endsWith(' OEM'))return '该 OEM 版的启用核心或频率与零售版不同，缺少对应配置的 Tensor 分项规格。'
 }
 if(k==='fp64'&&['B200','B300','GB300','GB300 DGX Station'].includes(g.name))return '现有平台资料合并列出 FP64 与 FP64 Tensor Core，无法确认该配置的常规 FP64 峰值。'
 if(k==='mem_rate'&&!g.values.bus_bits)return '缺少该版每引脚有效速率及显存位宽，不能从总带宽单独确定。'
 if(k==='mem_rate'&&g.state.bandwidth_GBps==='derived')return '带宽本身是推算值，不能作为独立证据反推显存速率。'
 if(k==='sm'&&!g.values.cuda_cores)return '该配置缺少启用的 CUDA 核心总数及 SM 数量，不能使用完整芯片的上限。'
 if(g.name==='RTX 3060 OEM'&&['codename','die','transistors'].includes(k))return '该条目标为 GA106，面积及晶体管数却与 GA104 资料相同。现有记录相互冲突，不能确认为该 OEM 版参数。'
 if(k==='codename')return g.codenames.length>1?'同名型号有多种芯片记录，缺少逐个版本对应的官方说明。':'现有芯片映射来自设备记录或第三方表，缺少该型号与代号的 NVIDIA 直接对应。'
 if(coreFields.includes(k))return g.codenames.length>1?'存在多个核心代号，无法为所有版本指定同一裸片参数。':'需要 '+g.codenames.join('/')+' 的芯片资料，不能套用同架构另一颗裸片的数据。'
 if(k==='power_w'&&g.name.includes('OEM'))return '未匹配到 '+g.codenames.join('/')+'、'+g.mem+'、'+g.values.cuda_cores+' 核心 OEM 板卡的功耗表，零售版功耗不可代用。'
 if(g.form==='superchip'&&k==='cuda_cores')return '未核实 '+g.mem+' 版本的启用核心总数，不能从单颗完整芯片或整柜配置推定。'
 if(k.endsWith('_sparse'))return '需要明确注明结构化稀疏的峰值，不把稠密值直接乘二。'
 if(k.endsWith('_acc32'))return '需要稠密峰值及 FP32 累加口径。未区分累加精度的 Tensor 峰值和稀疏峰值不能直接采用。'
 if(/^(tf32|int4|int8)$/.test(k))return '需要该精度的稠密 Tensor 峰值，厂商综合 AI TOPS 和稀疏峰值不可直接代替。'
 return scope[k]??'缺少与当前配置一一对应的公开规格。'
}
function calculation(g:GPU,k:string){
 if(g.calculations?.[k])return g.calculations[k]
 if(g.modded){
  if(k==='power_w')return g.name.includes('SXM2')?'原 SXM2 模组额定上限，不含转接板和风扇。':'移动版 GPU 额定功耗上限，改装卡功率限制未核实。'
  if(k==='bandwidth_GBps')return g.name.includes('SXM2')?'沿用 SXM2 模组的 HBM2 标称带宽。':g.name.includes('A2000')?'参考研华 60 W、8 GB 模组，实际颗粒速率待核。':'沿用移动版的显存带宽，改装版颗粒速率待核。'
  if(k.endsWith('_sparse'))return '参考原型的结构化稀疏峰值，缺少直接列值时按稠密峰值的两倍估算。'
  return g.notes??'参考原卡峰值，改装卡未实测。'
 }
 if(g.form==='multi')return '由单颗 GPU 的规格合计，厂商没有在所引资料中直接列出此整板值。'
 if(g.name==='GB300')return '按 NVL72 机柜规格换算成双 GPU 模组，未找到相同口径的直接列值。'
 if(['B200','B300'].includes(g.name))return '使用 HGX 八卡总量折算单卡'+(k==='fp4_acc32'?'。':'，并将稀疏峰值换算成稠密值。')
 if(k==='fp32')return '由 CUDA 核心数和频率计算，时钟档位会影响结果。'
 if(k==='bandwidth_GBps')return '由显存速率和位宽换算，缺少对应版本直接列出的带宽。'
 if(g.category==='consumer')return '按同架构吞吐比例或标称峰值换算，引用的规格只能支持输入参数。'
 if(['RTX A4000','RTX A5000'].includes(g.name))return '由稀疏峰值及同代 Tensor 吞吐比例换算，未取得独立分项列值。'
 return '由厂商峰值换算，未确认同一配置、精度和稠密口径的直接列值。'
}
const unofficial=new Set(['未核实','第三方参考','设备厂商','外站资料','来源冲突'])
// Say which NVIDIA documents were read whenever the value is missing or comes from elsewhere.
export function inspectField(g:GPU,k:string){
 const result=classifyField(g,k)
 return unofficial.has(result.kind)?{...result,reason:result.reason+officialGap(g,k)+measuredGap(g,k)}:result
}
function classifyField(g:GPU,k:string){
 const urls=g.evidence[k]??[]
 const value=k==='codename'?g.codenames.join(' / '):g.attrs?.[k]??g.values[k]
 const result=(kind:string,reason:string)=>({kind,reason,value,urls})
 if(value==null||value===''){
  const skip=irrelevant(g,k)
  if(skip)return result('不适用',skip)
  if(g.modded)return result('改装未核实','改装版不是 NVIDIA 出厂配置，需该样卡的实测或改装记录。'+requirement(g,k))
  return result('未核实',requirement(g,k))
 }
 if(g.name==='RTX 3060 OEM'&&['codename','die','transistors'].includes(k))return result('来源冲突',requirement(g,k))
 if(g.state[k]==='measured')return result('用户实测',measuredReason(g,k))
 if(g.state[k]==='derived')return result('推算',calculation(g,k))
 if(g.state[k]==='reference'){
  const url=urls[0]??''
  if(url.includes('technical.city/'))return result('第三方参考','Technical City 型号规格表，上市时间与价格按该站记录，实际板卡可能有差异。')
  if(/wiki\.gacrc\.uga\.edu|l2cache-size-of-a800|pytorch\/issues\/105872/.test(url))
   return result('第三方参考','来自 CUDA deviceQuery 设备记录，最高时钟为驱动报告值，缓存按 MiB 换算。')
  if(/nesc\.cn|knom\.or\.kr/.test(url))return result('第三方参考','来自第三方研究资料中的 GPU 缓存规格。')
 }
 if(g.state[k]==='reference'&&urls[0]?.includes('notebookcheck.net')&&['base_mhz','boost_mhz','bus_bits'].includes(k))return result('第三方参考','Notebookcheck 移动版规格，笔记本厂商可调整频率与功耗。')
 if(g.state[k]==='reference'&&['pcie','lanes'].includes(k)&&/axiomgaming|GeForce_\d+_series/.test(urls[0]??''))return result('第三方参考','来自第三方规格表的 PCIe 版本与通道数。')
 if(g.state[k]==='reference'&&['base_mhz','boost_mhz','l2'].includes(k)&&urls[0]?.includes('/wiki/GeForce_'))return result('第三方参考','来自第三方型号规格表，具体板卡或笔记本配置可能有差异。')
 if(coreFields.includes(k)&&g.state[k]==='reference'&&urls[0]?.includes('/wiki/GeForce_'))return result('第三方参考','根据 '+g.codenames.join('/')+' 匹配第三方芯片表，仅用于核对裸片参数。')
 if(urls[0]?.includes('sunwaytech.co.jp'))return result('第三方参考','采用 Sunway 的 A800 40GB Active 列，稠密和稀疏值分别记录。')
 if(g.modded&&(k==='codename'||(k==='cuda_cores'&&urls.length>1)))return result('原卡参考','沿用原型的芯片记录，改装卡实际核心仍需核实。')
 if(g.modded)return result('改装记录','非 NVIDIA 出厂配置，原卡规格不能证明改装后的数据。')
 if(urls.some(nv)&&g.state[k]==='published'){
  if(coreFields.includes(k))return result('NVIDIA 芯片资料','按 '+g.codenames.join('/')+' 匹配芯片参数。'+(g.state.codename==='published'?'':'型号与芯片的对应关系仍需核实。'))
  if(k==='memory_type'&&!g.explicitMemoryType&&urls[0]===g.evidence.memory_gb?.[0])return result('随容量引用','沿用显存容量出处，显存类型仍需单独核对。')
  if(urls.length>1)return result('多来源待核','原记录关联多份资料，尚未定位到唯一的官方列值。')
  if((k==='fp32'&&g.name==='Quadro P6000')||(k==='bandwidth_GBps'&&g.name==='Quadro P4000'))return result('官方资料有差异',g.notes??'')
  if(k.endsWith('_acc32')&&g.category!=='consumer')return result('NVIDIA 峰值待核','已有厂商峰值来源，仍需逐项确认是否明确指定 FP32 累加。')
  return result('NVIDIA 来源','现有字段引用 NVIDIA 资料，可按链接核对具体规格。')
 }
 if(urls.some(partner))return result('设备厂商','有设备厂商记录，尚未对应到 NVIDIA 的同版规格。')
 if(g.state[k]==='published')return result('外站资料','资料由外站托管，尚未核验 NVIDIA 原始链接。')
 const context=g.form==='laptop'&&['base_mhz','boost_mhz','power_w','fp32'].includes(k)?'移动版的时钟与功耗因整机散热配置而异。':''
 return result('第三方参考',context+requirement(g,k))
}
