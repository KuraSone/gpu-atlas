import type {GPU} from './data'
import {isOfficial} from './officialSpecs'

const processFields=['process','die','transistors']
const throughput=/^(fp32|fp64|tf32|bf16|fp\d+_|int\d+)/

// Which NVIDIA documents were read for this product group.
function checked(g:GPU){
 const {name,arch,form,category}=g
 const laptop=form==='laptop'
 if(/ OEM$/.test(name))return '已查 NVIDIA 同代规格页和对照表，没有这个 OEM 版的独立资料。'
 if(/^RTX [45]090 D/.test(name))return '已查 NVIDIA 中国官网的显卡对照表和产品页。'
 if(/^(A800|H800|H20|L20|L2)( NVL)?$/.test(name))return '已搜索 NVIDIA 官网，这款中国市场型号只出现在 vGPU 和 MIG 文档中，没有公开规格书。'
 if(name.startsWith('MX'))return '已搜索 NVIDIA 官网，MX 系列只剩新闻稿和驱动支持列表，没有规格表。'
 if(name.startsWith('GT 10'))return '已查 GT 1030 规格页，GT 1010 没有官方规格页。'
 if(category==='consumer'){
  if(laptop){
   if(arch==='Maxwell')return '已查 GeForce 800M、900M 的官方页面，规格页已下线，只剩 CUDA 名录和一份列标题不全的产品线表。'
   if(arch==='Pascal')return '已查 GeForce 10 系笔记本活动页和 CUDA 名录，原规格页已下线。'
   if(name.startsWith('GTX 16'))return '已查 NVIDIA 笔记本规格页中的 GTX 16 系列表。'
   if(arch==='Turing')return '已查 GeForce RTX 20 系笔记本页面，规格表已下线，只剩系列介绍。'
   if(name.startsWith('RTX 2050'))return '已查 GeForce 笔记本对照表和 2022 年新闻稿，均未列出 RTX 2050。'
   return '已查 GeForce 笔记本对照表、系列规格页和发布新闻。'
  }
  if(name==='TITAN Xp')return '已查 TITAN Xp 用户指南，原产品页已跳转到其他产品。'
  if(arch==='Volta')return '已查 TITAN V 产品页、发布新闻和 Volta 白皮书。'
  if(arch==='Maxwell')return '已查 GeForce 700、900 系规格页、GTX 750 Ti 白皮书、用户指南和发布新闻。'
  if(arch==='Pascal')return '已查 GeForce 10 系规格页、GTX 1080 白皮书、Turing 白皮书的对比表和发布新闻。'
  if(name.startsWith('GTX 16'))return '已查 GeForce 对照表、GTX 16 系页面和发布新闻。'
  if(arch==='Turing')return '已查 Turing 白皮书、GeForce 对照表、用户指南和发布新闻。'
  if(arch==='Ampere')return '已查 GA102 白皮书、GeForce 对照表、30 系产品页、用户指南和发布新闻。'
  if(arch==='Ada Lovelace')return '已查 Ada 白皮书、GeForce 对照表、40 系产品页和发布新闻。'
  return '已查 RTX Blackwell 白皮书、GeForce 对照表、50 系产品页和发布新闻。'
 }
 if(form==='superchip')return '已查 NVIDIA 产品页、架构博客和系统文档。'
 if(category==='workstation'){
  if(laptop)return ['Maxwell','Pascal'].includes(arch)?'已查 NVIDIA 现存的各版 Quadro 移动产品线表。':'已查 NVIDIA 移动工作站产品线表和笔记本对照表。'
  if(name.startsWith('A800'))return '已查 A800 40GB Active 产品页和规格书。'
  if(['Maxwell','Pascal','Volta'].includes(arch))return '已查 Quadro 规格书、产品线表、桌面卡规格页和功耗指南。'
  if(arch==='Turing')return '已查 Quadro RTX 与 T 系列规格书、Turing 白皮书、产品线表和功耗指南。'
  if(arch==='Ampere')return '已查 RTX A 系列产品页、规格书、GA102 白皮书和产品线表。'
  if(arch==='Ada Lovelace')return '已查 RTX Ada 产品页、可读取的规格书、专业版 Ada 白皮书和功耗指南。'
  return '已查 RTX PRO 产品页、规格书和专业版 Blackwell 白皮书。'
 }
 return '已查 NVIDIA 产品页、规格书、产品简报和架构资料。'
}

// Findings that apply to one configuration and field.
function finding(g:GPU,k:string){
 const {name,form,arch}=g
 const memory=g.values.memory_gb
 if(k==='release'){
  const dates:Record<string,string>={
   'RTX 5070':'官方新闻稿只写 2025 年 2 月上市，与现有日期不一致，后来的开售新闻页拒绝读取。',
   'RTX 5050':'官方新闻只写 2025 年 7 月下半月上市，与现有日期不一致。',
   'RTX 3060':memory===12?'官方新闻只写 2021 年 2 月下旬上市，与现有日期相符但没有具体日。':'',
   'RTX 2070':form==='desktop'?'官方新闻稿只写 2018 年 10 月上市，与现有日期相符但没有具体日。':'',
   'RTX 4060 Ti':memory===16?'官方新闻只写 2023 年 7 月上市，与现有日期相符但没有具体日。':'',
   'TITAN RTX':'官方新闻稿只写 2018 年 12 月下旬上市，与现有日期相符但没有具体日。',
   'RTX 4500 Ada':'官方新闻稿写 2023 年秋季上市，现有日期接近发布会日期，不是开售日期。',
   'RTX 4000 Ada':'官方新闻稿写 2023 年秋季上市，现有日期接近发布会日期，不是开售日期。',
   'RTX PRO 5000':'官方新闻稿写 2025 年夏季上市，现有日期是发布会日期，不是开售日期。',
   'RTX PRO 4500':'官方新闻稿写 2025 年夏季上市，现有日期是发布会日期，不是开售日期。',
   'RTX PRO 4000':'官方新闻稿写 2025 年夏季上市，现有日期是发布会日期，不是开售日期。',
   'RTX PRO 4000 SFF Edition':'官方博客写 2025 年晚些时候上市，现有日期是发布会日期，不是开售日期。',
   'RTX PRO 2000':'官方博客写 2025 年晚些时候上市，现有日期是发布会日期，不是开售日期。',
   H200:'官方新闻稿写 2024 年第二季度起供货，现有日期是 H200 NVL 的发布日期，不能视为 SXM 版的上市日期。',
   'H100 NVL':'官方新闻稿只写 2023 年下半年供货。','L40':'官方新闻稿只写 2023 年 3 月已有系统供货，没有首发日期。',
   'Tesla M40':'官方新闻稿只写 2015 年内供货，现有日期是发布日期。','Tesla M4':'官方新闻稿写 2016 年第一季度供货，现有日期是发布日期。',
   'Tesla P100':form==='PCIe'?'官方新闻稿写 2016 年第四季度起供货，现有日期是发布日期。':'',
   'RTX 3050 Ti 笔记本':'官方新闻稿只写 2021 年夏季上市。','RTX 3050 笔记本':memory===4?'官方新闻稿只写 2021 年夏季上市。':'',
   'GTX 1050 笔记本':'官方新闻只写 2017 年第一季度出货。','GTX 1050 Ti 笔记本':'官方新闻只写 2017 年第一季度出货。',
   'RTX 5070 笔记本':memory===12?'官方新闻稿的 2025 年 4 月对应 8 GB 版，没有 12 GB 版的日期。':'',
   'GTX 980 Ti':'官方博客只写新品到来，没有写开售日期和价格。'
  }
  if(name.startsWith('MX150'))return '官方新闻只写 2017 年 6 月起出货，没有区分功耗版本和容量。'
  if(arch==='Ampere'&&g.category==='workstation'&&form==='laptop'&&/A(500|1000|4500|5500)|A3000|A2000/.test(name)&&(memory===12||memory===8||/A(500|1000|4500|5500)/.test(name)))return '官方博客只写 2022 年春季起随整机上市。'
  if(arch==='Ada Lovelace'&&g.category==='workstation'&&form==='laptop'&&/RTX (5000|4000|3500|3000|2000)/.test(name))return '官方新闻稿只写 2023 年 3 月起随整机上市，没有逐个型号的日期。'
  if(arch==='Blackwell'&&g.category==='workstation'&&form==='laptop')return '官方新闻稿只写 2025 年晚些时候随整机上市。'
  return dates[name]||'这些资料没有写明该配置的开售日期。'
 }
 if(k==='msrp'){
  if(name==='GTX 1650 Super')return '官方新闻稿写明价格稍后公布，之后没有找到官方价格。'
  if(g.category==='datacenter'||form==='superchip')return 'NVIDIA 没有公布该产品的建议价，由合作厂商报价。'
  if(g.category==='workstation')return '新闻稿和产品页没有列出该型号的预估价。'
  return '这些资料没有列出该配置的美元建议价。'
 }
 if(k==='cc'){
  if(/^Quadro M[345]000M/.test(name))return 'NVIDIA 旧版名录列为 5.0，但该型号采用的 GM204 属于 5.2，两处资料矛盾，保留现值。'
  if(name.startsWith('Quadro M620'))return 'NVIDIA 旧版名录列为 5.2，但现有芯片记录 GM107 属于 5.0，两处资料矛盾，保留现值。'
  if(name.startsWith('Quadro K2200M'))return 'NVIDIA 旧版名录列为 3.0，与 GM107 芯片不符，保留现值。'
  return 'NVIDIA 现行和旧版 CUDA 名录都没有单独列出该型号。'
 }
 if(k==='codename')return g.codenames.length>1?'官方资料最多写明其中一种核心，其余变体只见于设备记录。':'这些资料没有写明该型号使用的核心代号。'
 if(processFields.includes(k)){
  if(g.codenames.some(c=>['GB100','GB110'].includes(c))&&k==='die')return '官方只写双裸片和晶体管总数，没有公布裸片面积。'
  const covered='官方白皮书和博客只公布部分核心的裸片参数，这一项缺少的核心是 '
  return covered+(g.codenames.join('/')||'该核心')+'。'
 }
 if(k==='l2'){
  if(form==='desktop'&&/^RTX (40|50|30)/.test(name))return '白皮书只列出部分型号的 L2，对照表没有这一项。'
  return '规格表和产品简报没有列出 L2 容量。'
 }
 if(k==='lanes'||k==='pcie'){
  if(k==='lanes'&&g.category==='consumer'&&form==='desktop')return '规格表只写 PCIe 代际。快速指南只要求装入 x16 插槽，RTX 4060 Ti 也这样写，因此不能证明显卡的通道数。'
  return k==='lanes'?'这些资料没有写明电气通道数。':'这些资料没有写明该型号的 PCIe 代际。'
 }
 if(k==='base_mhz'||k==='boost_mhz'){
  if(form==='laptop'&&/^RTX 50/.test(name)&&k==='base_mhz')return '官方只给出加速频率范围，没有列出基础频率。'
  if(g.category==='workstation')return 'NVIDIA 专业卡规格表通常不公布时钟频率，这些资料中也没有。'
  return '这些资料没有列出该配置的时钟频率。'
 }
 if(k==='bandwidth_GBps'||k==='mem_rate'){
  if(name==='RTX 4060 Ti')return '官方显存说明只在通用示例中提到 288 GB/s，没有写明属于该型号，对照表也没有带宽和速率。'
  if(g.category==='consumer'&&['Ada Lovelace','Ampere'].includes(arch))return '该代对照表和产品页只列显存容量与位宽，没有带宽和速率。'
  return '这些资料没有列出该配置的显存带宽和速率。'
 }
 if(k==='nvlink')return '这些资料没有说明该型号是否提供 GPU 间 NVLink，或没有给出带宽。'
 if(k==='fp6_acc32')return 'GeForce 与 RTX PRO 白皮书的规格表没有 FP6 一行。'
 if(k==='power_w')return '这些资料没有列出该配置的显卡功耗。'
 if(k==='system_power')return '这些资料没有给出单个模组的功耗上限。'
 if(k==='vendor_tensor')return '这些资料没有以 TFLOPS 单列 Tensor 峰值。'
 if(k==='ai_tops')return '这些资料没有单列 AI TOPS。'
 if(['cuda_cores','sm','tensor','rt','tensor_gen','bus_bits','memory_gb','memory_type'].includes(k))return '这些资料没有列出该配置的这项参数。'
 if(throughput.test(k))return '这些资料没有列出该配置在此精度下的峰值。'
 return '这些资料没有列出这一项。'
}

// Explain why a field is not an NVIDIA listing. Empty when it is one, or when the field does not apply.
export function officialGap(g:GPU,k:string){
 if(g.modded)return ''
 const listed=g.state[k]==='published'&&(g.evidence[k]??[]).slice(0,1).some(isOfficial)
 if(listed||g.state[k]==='derived')return ''
 return checked(g)+finding(g,k)
}
