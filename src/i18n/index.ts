import catalog from './catalog.en.json'

export type Language='zh-CN'|'en'
export const preference='gpu-atlas.language'
export function initialLanguage():Language {
 try {return localStorage.getItem(preference)==='en'?'en':'zh-CN'}
 catch {return 'zh-CN'}
}

const english:Record<string,string>={
 '算力天梯':'Rankings','规格库':'Specs','显卡对比':'Compare',
 'NVIDIA 显卡天梯榜':'NVIDIA GPU Rankings','NVIDIA 显卡规格库':'NVIDIA GPU Specs','对比显卡':'Compare GPUs',
 '清空对比':'Clear all','数据说明':'Data guide','切换主题':'Toggle theme',
 '最多选择 4 款显卡，比较算力、显存与互联带宽':'Compare compute, memory and bandwidth for up to 4 GPUs.',
 'AI 训练与推理性能':'AI training and inference','筛选条件':'Filters','重置':'Reset',
 '搜索型号或核心代号':'Model or chip name','清空搜索':'Clear search','排除本站推算值':'Exclude estimates',
 '配置类型':'Configuration','产品类型':'Product type','GPU 架构':'Architecture','显存容量':'Memory',
 '全部常规单卡':'All single GPUs','桌面卡':'Desktop','笔记本':'Laptop','PCIe 加速卡':'PCIe accelerator',
 'SXM 模块':'SXM module','HGX 平台':'HGX platform','MXM 模块':'MXM module','魔改版':'Modified',
 '多 GPU 显卡':'Multi-GPU cards','超级芯片':'Superchip','消费级':'Consumer','工作站':'Workstation','数据中心':'Data center',
 '未收录容量':'Unknown capacity','6 GB 及以下':'Up to 6 GB',
 '性能排行':'Rankings','硬件规格':'Specs','对比清单':'Comparison',
 '从低到高':'Low to high','从高到低':'High to low','导出':'Export','排名':'Rank','显卡型号':'GPU model','对比':'Compare',
 '移出对比':'Remove from comparison','最多对比四款':'Compare up to 4 GPUs','加入对比':'Add to comparison','移除':'Remove',
 '还没有选择显卡':'No GPUs selected','点击排行右侧的 ＋ 添加显卡':'Select + beside a GPU in the rankings to add it here.',
 '浏览天梯榜':'Browse rankings','所选配置暂无该指标数据，可切换指标或查看规格库':'No data for this metric. Try another metric or open Specs.',
 '没有匹配的显卡':'No matching GPUs','重置筛选':'Reset filters','恢复默认排行':'Reset rankings',
 '规格指标':'Specification','参数值':'Value','关闭':'Close','按规格推算':'Estimated from specifications','第三方规格表':'Third-party specifications',
 '用户实测':'User measurement','* 本站推算　† 第三方规格表　‡ 用户实测':'* Estimated · † Third-party data · ‡ User measurement','仅列出有该指标数据的配置':'Only GPUs with data for this metric are shown.','— 暂无数据':'— No data',
 '逐项来源核对':'Sources by field','其他规格缺失原因':'Why other specifications are missing',
 '按现有链接和字段记录分类。NVIDIA 来源表示已关联原厂资料，仍可能存在不同版本。未核实表示当前资料不足。':'Labels reflect the linked records. NVIDIA sources may cover different variants. Unverified fields lack sufficient evidence.',
 '不适用的字段及原因见导出的 CSV。':'The CSV explains each inapplicable field.',
 '* 本站推算　† 第三方参考　‡ 用户实测　未核实表示缺少同口径资料':'* Estimated · † Third-party data · ‡ User measurement · Unverified fields lack comparable data.',
 '参考来源':'References','算力':'Compute',
 '默认按 FP32 单精度峰值排序。TF32 单独列出 Tensor Core 峰值。FP16 和 BF16 按 FP32 累加口径展示。各项均为稠密理论峰值，实际训练和推理速度取决于模型、精度和算子。':'Rankings default to peak FP32 throughput. TF32 shows Tensor Core performance. FP16 and BF16 use FP32 accumulation. All are theoretical dense peaks. Training and inference speeds depend on the model, precision and operators.',
 '容量和带宽按对应配置记录。多 GPU 板卡按整板统计，各 GPU 显存独立。':'Capacity and bandwidth refer to the listed configuration. Multi-GPU totals cover the entire board. Each GPU has its own memory.',
 '来源与标记':'Sources and symbols','* 表示推算或换算，† 表示第三方参考值，‡ 表示用户实测值。天梯只列有值的配置。可在规格库点击型号，查看缺失原因和推算依据。':'* marks estimates or conversions. † marks third-party figures and ‡ marks user measurements. Rankings only include GPUs with data. Select a model in Specs for explanations and calculations.',
 '完整数据':'Full dataset','导出 CSV 可查看所选配置的全部参数、状态和来源。':'Export a CSV for all specifications, statuses and sources for the selected configurations.',
 '型号':'Model','分类':'Category','架构':'Architecture','核心代号':'Chip','核心代号来源':'Chip source','显存':'Memory','形态':'Form factor','魔改说明':'Modification notes',
 '状态':'status','来源':'Source','说明':'notes','显存带宽':'Bandwidth','功耗':'Board power','CUDA 核心':'CUDA cores','显存位宽':'Memory bus width','显存速率':'Memory data rate',
 '基础频率':'Base clock','Boost 频率':'Boost clock','SM 数量':'SM count','Tensor 核心':'Tensor Cores','RT 核心':'RT cores','L2 缓存':'L2 cache','NVLink 带宽':'NVLink bandwidth',
 '核心面积':'Die area','晶体管数':'Transistors','首发建议价':'Launch MSRP','INT8（DP4A）':'INT8 (DP4A)',
 '模组或整机功耗':'Module or system power','显存类型':'Memory type','CUDA 计算能力':'CUDA compute capability','Tensor 核心代数':'Tensor Core generation',
 'PCIe 版本':'PCIe generation','PCIe 通道数':'PCIe lanes','制程':'Process','上市时间':'Release date',
 '个':'count','十亿':'billion','Tensor 峰值 623.8（未注明精度）':'Tensor peak 623.8 (precision unspecified)','450–1000 W（CPU、GPU 和内存）':'450–1000 W (CPU, GPU and memory)','1600 W（整机）':'1600 W (system)',
 '按同频每条 DP4A 计 8 次整数运算、每条 FP32 FMA 计 2 次运算，理论峰值为 FP32 × 4。':'At equal clocks, DP4A counts as eight integer operations and FP32 FMA as two operations, giving an estimated peak of FP32 × 4.',
 '参考 Quadro RTX 6000 的稠密 INT8 与 FP16 峰值比例 2:1，按当前配置估算。':'Estimated using the 2:1 dense INT8 to FP16 peak ratio of the Quadro RTX 6000.',
 '按同版 INT4 结构化稀疏峰值 ÷ 2 估算稠密峰值。':'Estimated as half the structured sparse INT4 peak of this variant.',
 '按同代 RTX 稠密 INT4 与 INT8 峰值比例 2:1 估算。':'Estimated using the 2:1 dense INT4 to INT8 peak ratio of this RTX generation.',
 '按同精度稠密峰值 × 2 估算 2:4 结构化稀疏理论上限，沿用原累加精度。实际性能取决于模型和算子。':'Theoretical 2:4 structured sparse peak estimated at twice the dense peak with the same accumulation precision. Actual performance depends on the model and operators.',
 'Maxwell 早于首批支持 NVLink 的 Pascal GPU。':'Maxwell predates the first Pascal GPUs with NVLink.',
 '该型号没有 NVLink 接口，传统 SLI 带宽不能填入此栏。':'This model has no NVLink interface. Legacy SLI bandwidth does not apply.',
 '来自第三方型号规格表，具体板卡或笔记本配置可能有差异。':'Third-party specifications. Individual boards and laptop configurations may vary.',
 '按 TU102 两条或 TU104 一条 NVLink 链路估算，每条双向 50 GB/s。':'Estimated at 50 GB/s bidirectional per NVLink, with two links on TU102 or one on TU104.',
 '按 NVIDIA HGX 八卡平台的稀疏峰值 ÷ 8 换算单卡，单位从 P 换算至 T。':'Sparse peak per GPU from the NVIDIA HGX eight-GPU total divided by 8 and converted from peta to tera.',
 '按 NVIDIA GB300 NVL72 整柜稀疏峰值 ÷ 36 换算双 GPU 模组，单位从 P 换算至 T。':'Sparse peak per dual-GPU module from the NVIDIA GB300 NVL72 rack total divided by 36 and converted from peta to tera.',
 '按相同核心代号与完整显存位宽的 NVIDIA 参考配置估算 L2，具体型号的缓存裁剪未单独确认。':'Estimated L2 from an NVIDIA reference configuration with the same chip and full memory bus width. Cache cuts for this model are unconfirmed.',
 '按 NVIDIA HGX 八卡底板的八条 PCIe Gen5 x16 链路推算，每颗 GPU 对应一条 x16 链路。':'Estimated at one x16 link per GPU from the eight PCIe Gen5 x16 links on the NVIDIA HGX eight-GPU baseboard.',
 'NVIDIA 在发布 80 GB 版时仅预计当季发货，未给出具体首发日。':'NVIDIA projected shipments within the quarter for the 80 GB version without giving an exact date.',
 'Technical City 的 GDDR6 版带宽为 192 GB/s，NVIDIA 列为 128 GB/s，无法确认时钟配置一致。':'Technical City reports 192 GB/s for the GDDR6 model while NVIDIA lists 128 GB/s. The clock configuration may differ.',
 '现有移动版时钟和位宽资料对应 2 GB、18 W，无法确认此 4 GB、25 W 版本。':'Available clock and bus width figures cover a 2 GB, 18 W model. The 4 GB, 25 W variant is unverified.',
 'HGX B300 参考底板列出 Gen5 x16 链路，未核实本条 Gen6 接口的电气通道数。':'The HGX B300 reference baseboard lists Gen5 x16 links. The lane count for the Gen6 interface remains unverified.',
 'Notebookcheck 移动版规格，笔记本厂商可调整频率与功耗。':'Notebookcheck laptop specifications. Clock and power settings can vary by manufacturer.',
 'NVIDIA 培训材料列出 50 MiB，另有 60 MiB 的实测来自 H200 NVL，尚未核实 SXM 版。':'NVIDIA training material lists 50 MiB. A 60 MiB reading comes from the H200 NVL. The SXM capacity remains unverified.',
 'Technical City 型号规格表，上市时间与价格按该站记录，实际板卡可能有差异。':'Technical City model specifications, including reported sale dates and prices where applicable. Individual boards may vary.',
 '来自 CUDA deviceQuery 设备记录，最高时钟为驱动报告值，缓存按 MiB 换算。':'CUDA deviceQuery record. Maximum clocks are driver-reported and cache sizes are converted to MiB.',
 '来自第三方研究资料中的 GPU 缓存规格。':'GPU cache size reported in third-party research.',
 '厂商标称 Tensor 算力（TFLOPS）':'Vendor Tensor rating (TFLOPS)',
 'AI、Tensor 算力与 NVLink':'AI, Tensor performance and NVLink',
 'AI TOPS 的精度和稀疏性因型号而异。2:4 表示结构化稀疏。不同口径不能直接比较。':'AI TOPS varies by precision and sparsity. 2:4 means structured sparsity. Compare only matching formats.',
 '按 GA102 四条链路的双向合计上限估算，型号支持情况见 GeForce 对照表。':'Estimated from the combined bidirectional limit of four GA102 links. See the GeForce comparison for model support.',
 '双 GPU 模组按每颗 1.8 TB/s × 2 合计，不含 CPU 的 NVLink-C2C。':'Two GPUs at 1.8 TB/s each, excluding CPU NVLink-C2C.',
 '联想列出 FP4 AI 峰值 4 PFLOPS，换算为 4000 TOPS，未区分稀疏性。':'Lenovo lists 4 PFLOPS of peak FP4 AI throughput, equivalent to 4000 TOPS. Sparsity is unspecified.',
 '沿用同代专业 RTX 的稀疏 FP8 口径，以本型号 FP8 标称峰值换算，非单列 AI TOPS。':'Estimated from the rated sparse FP8 peak using the same generation of professional RTX as a reference. No separate AI TOPS rating.',
 '以本配置稠密 INT8 Tensor 峰值估算 AI TOPS，不含稀疏加速，非厂商单列值。':'Estimated from dense INT8 Tensor throughput without sparsity. No separate vendor AI TOPS rating.',
 '以本配置的稀疏 INT8 Tensor 峰值估算 AI TOPS，非厂商单列值。':'Estimated from sparse INT8 Tensor throughput. No separate vendor AI TOPS rating.',
 '本栏统计 Tensor Core 的 AI 峰值，此型号没有 Tensor Core。普通 CUDA 或 DP4A 运算另计。':'This model has no Tensor Cores for this AI peak metric. CUDA and DP4A throughput are separate.',
 '此配置不提供 GPU 间 NVLink，PCIe、SLI 和 CPU 互联不计入带宽。':'No GPU-to-GPU NVLink on this configuration. PCIe, SLI and CPU links are excluded.',
 'Notebookcheck 提到 2 GB 版理论上具备相关核心，尚未核实该配置启用的单元数和吞吐。':'Notebookcheck mentions possible support on the 2 GB model. Enabled units and throughput remain unverified for this configuration.',
 'NVIDIA 产品页列出 427.6 TFLOPS，规格表列出 327.6 TFLOPS，暂不换算。':'The NVIDIA product page lists 427.6 TFLOPS and the datasheet lists 327.6 TFLOPS. No conversion was made.',
 '按 GH200 NVL32 的 Hopper GPU 间 NVLink 单卡上限估算，不计 CPU 互联。':'Estimated from the per-GPU Hopper NVLink limit on GH200 NVL32, excluding CPU links.',
 '按本配置稀疏 FP8 Tensor 峰值换算，非单列 AI TOPS，不代表实测推理速度。':'Converted from the sparse FP8 Tensor peak. This is neither a separate AI TOPS rating nor measured inference performance.',
 '按本配置稀疏 FP4 Tensor 峰值换算，双 GPU 模组按两颗合计，非单列 AI TOPS。':'Estimated from sparse FP4 Tensor throughput, summed across both GPUs for dual-GPU modules. No separate AI TOPS rating.',
 '按服务器版 FP4 Tensor 峰值 1.6 PFLOPS 换算，稀疏性未注明。':'Converted from the server FP4 Tensor peak of 1.6 PFLOPS. Sparsity is unspecified.',
 'Volta 的 Tensor 规格采用 FP16，未找到单列 AI TOPS，保留原 TFLOPS 口径。':'Volta Tensor ratings use FP16. Only TFLOPS is retained because no separate AI TOPS rating was verified.',
 ...catalog
}

// Calculation notes include architecture-specific rates and divisors.
const calculations:[RegExp,string][]=[
 [/^TU104 提供一条 x8 NVLink，双向 50 GB\/s。NVIDIA 对照表注明本型号支持 NVLink，未单列带宽。$/,'TU104 has one x8 NVLink with 50 GB/s bidirectional. The NVIDIA comparison confirms NVLink on this model without listing bandwidth.'],
 [/^取本型号的官方 AI TOPS。Ada 白皮书中 GeForce 的 AI TOPS 与 INT8 稀疏峰值同值（RTX (.+) 均为 (.+)）。$/,'Official AI TOPS of this model. The Ada whitepaper gives the same figure for GeForce AI TOPS and sparse INT8 (RTX $1, both $2).'],
 [/^官方产品简报按每颗 GPU (.+) GB\/s 列出，× (.+) 颗合计。$/,'The NVIDIA product brief lists $1 GB/s per GPU, multiplied by $2 GPUs.'],
 [/^官方规格书按“4x 单颗值”列出，本条为四颗合计。$/,'The NVIDIA datasheet lists four times the per-GPU figure. This is the four-GPU total.'],
 [/^官方规格表只列稀疏峰值，稠密值按官方稀疏峰值 ÷ 2 换算。$/,'The NVIDIA table lists only the sparse peak. Dense is half of it.'],
 [/^按 NVIDIA HGX (B[23]00) 八卡平台的官方总量 ÷ 8 换算单卡。$/,'Official NVIDIA HGX $1 eight-GPU total ÷ 8.'],
 [/^按 NVIDIA HGX (B[23]00) 八卡平台的官方稀疏峰值 ÷ 8 换算单卡，单位从 P 换算至 T。$/,'Official sparse peak of the NVIDIA HGX $1 eight-GPU platform ÷ 8, converted from peta to tera.'],
 [/^按 NVIDIA 架构白皮书的同代吞吐比例，以 FP32 × (.+) 换算，该型号没有单列此精度。$/,'FP32 × $1 using the ratio in the NVIDIA architecture whitepaper. This precision is not listed for the model.'],
 [/^按官方 CUDA 核心数 × 官方 Boost 频率 × 2 换算。$/,'Official CUDA core count × official boost clock × 2.'],
 [/^按官方 CUDA 核心数 ÷ 每个 SM 的 (.+) 个核心换算。$/,'Official CUDA core count ÷ $1 cores per SM.'],
 [/^按官方每引脚速率（Gbps）× 官方位宽（bit）÷ 8 换算。$/,'Official data rate per pin (Gbps) × official bus width (bits) ÷ 8.'],
 [/^按官方计算能力 (.+) 对应的架构确定 Tensor Core 代数。$/,'Tensor Core generation based on the architecture of official compute capability $1.'],
 [/^按架构资料的常规双精度比例，以官方 FP32 ÷ (.+) 换算，不含 Tensor Core。$/,'Official FP32 ÷ $1 using the standard double precision ratio of the architecture, excluding Tensor Cores.'],
 [/^按每个 SM 配置 (.+) 个 Tensor 核心换算，SM 数由官方资料确定。$/,'$1 Tensor Cores per SM, with the SM count from NVIDIA data.'],
 [/^由官方 AI TOPS（(.+) 稀疏峰值） ([×÷]) (.+) 换算，比例取自 NVIDIA 架构白皮书。$/,'Official AI TOPS (sparse $1 peak) $2 $3, using the ratio in the NVIDIA architecture whitepaper.'],
 [/^由官方 AI TOPS（(.+) 稀疏峰值）直接取用同一数值，比例取自 NVIDIA 架构白皮书。$/,'Same figure as official AI TOPS (sparse $1 peak), per the NVIDIA architecture whitepaper.'],
 [/^由官方列出的 (.+) 个 RT 核心确定 (.+) 个 SM，每个 SM 含 (.+) 个 (CUDA|Tensor) 核心。$/,'$1 official RT cores correspond to $2 SMs, each with $3 $4 cores.'],
 [/^由官方带宽（GB\/s）× 8 ÷ 官方位宽（bit）换算每引脚有效速率。$/,'Per-pin data rate from official bandwidth (GB/s) × 8 ÷ official bus width (bits).'],
 [/^该代每个 SM 配置 1 个 RT 核心，SM 数由官方资料确定。$/,'One RT core per SM in this generation, with the SM count from NVIDIA data.'],
 [/^该代每个 SM 配置 1 个 RT 核心，由官方列出的 (.+) 个 RT 核心确定 SM 数。$/,'One RT core per SM in this generation. The SM count follows from $1 official RT cores.'],
 [/^按 (.+) 架构与计算能力 (.+) 匹配 Tensor Core 代数。$/,'Tensor Core generation based on $1 and compute capability $2.'],
 [/^同版稀疏 TF32 峰值 311.8 ÷ 2。$/,'Sparse TF32 peak for this variant, 311.8 ÷ 2.'],
 [/^同版稠密 FP16 列值为 312，按 GA100 的 FP32 累加吞吐估算，表中未单列累加精度。$/,'Based on dense FP16 of 312 and GA100 FP32 accumulation throughput. The table omits accumulation precision.'],
 [/^按 NVIDIA 标称稀疏 INT8 峰值 1247 ÷ 2。$/,'NVIDIA sparse INT8 peak of 1247 ÷ 2.'],
 [/^由带宽（GB\/s）× 8 ÷ 位宽（bit）估算每引脚有效速率，标称带宽可能已取整。$/,'Per-pin rate from bandwidth (GB/s) × 8 ÷ bus width (bits). Rated bandwidth may be rounded.'],
 [/^按 CUDA 核心总数 ÷ 每个 SM 的 (.+) 个核心换算（计算能力 (.+)）。$/,'Total CUDA cores ÷ $1 cores per SM (compute capability $2).'],
 [/^按每个 SM 配置 (.+) 个 Tensor 核心换算。$/,'Based on $1 Tensor Cores per SM.'],
 [/^按该系列每个 SM 配置 1 个 RT 核心换算。$/,'Based on one RT core per SM for this series.'],
 [/^按同系列峰值比例 FP32 × (.+) 估算，沿用该配置的频率与功耗档，实际吞吐可能受限。$/,'Estimated as FP32 × $1 using the series ratio at this clock and power profile. Actual throughput may be limited.'],
 [/^根据计算能力 (.+) 的常规浮点吞吐比例，以 FP32 ÷ (.+) 估算，不含 Tensor Core。$/,'FP32 ÷ $2 using the standard floating-point ratio for compute capability $1, excluding Tensor Cores.'],
 [/^按专业 RTX 同代稠密 FP16（FP32 累加）× (.+) 推算，非该型号独立列值。$/,'Estimated from dense FP16 with FP32 accumulation × $1 for this professional RTX generation. No separate figure for this model.'],
 [/^按 Ampere 同累加精度下 BF16 与 FP16 等吞吐推算，四颗 GPU 合计。$/,'Four-GPU total assuming equal BF16 and FP16 throughput on Ampere at the same accumulation precision.']
]
// Notes on user readings, one sentence each. They can follow other sentences.
const readings:[RegExp,string][]=[
 [/用户实测，由 ([^。]+?) 读出，共 (\d+) 份公开记录。/g,'User measurement, read with $1. Public records: $2. '],
 [/读数对应核心 ([^。]+)。/g,'The readings identify chip $1. '],
 [/其中 lspci 和 inxi 按设备 ID 查出核心名称。/g,'lspci and inxi look up the chip name from the device ID. '],
 [/卡本身支持的最大宽度为 x(\d+)，不是当时协商出的宽度。/g,'The card itself supports up to x$1. This is not the negotiated width. '],
 [/读数为 ([\d.]+) MB。/g,'The reading is $1 MB. '],
 [/驱动报告的额定加速频率为 (\d+) MHz。/g,'The driver reports a rated boost clock of $1 MHz. '],
 [/nvidia-smi 的默认应用频率为 (\d+) MHz，同代专业卡的这项读数与官方基础频率一致。/g,'nvidia-smi shows a default application clock of $1 MHz. On professional cards of this generation it equals the official base clock. '],
 [/已搜索公开的 GitHub 问题帖和 Linux 论坛，没有找到该型号这项数据的设备读数。/g,'Public GitHub issues and Linux forums were searched. No device reading of this field was found for the model. '],
 [/公开的用户实测记录通常只显示通用型号名，无法区分这个特殊版本。/g,'Public user readings usually show only the general model name and cannot identify this special version. '],
 [/用户实测只见到 ([^。]+?)，其余变体没有实测佐证。/g,'User readings show only $1. The other variants have no reading. '],
 [/同名的桌面版与笔记本版共用一个型号名，记录中的 L2 读数无法确认属于哪一版。/g,'The desktop and laptop versions share one name, so the recorded L2 size cannot be tied to this one. '],
 [/同名的桌面版与笔记本版共用一个型号名，记录中的通道数读数无法确认属于哪一版。/g,'The desktop and laptop versions share one name, so the recorded lane count cannot be tied to this one. '],
 [/同名型号的用户实测显示为 ([^。]+?)，对应的是另一个版本。/g,'User readings under the same name show $1, which belongs to another version. '],
 [/只有一处用户实测，CUDA deviceQuery 读数为 ([\d.、]+) MB，与现值不同，还需第二处记录确认。/g,'One user source only. CUDA deviceQuery reads $1 MB, which differs from the current value and needs a second record. '],
 [/用户实测的最大宽度读数为 (x[x\d、]+)，记录不足以确认该型号的通道数。/g,'User readings show a maximum width of $1. The records are too few to confirm the lane count. '],
 [/用户实测里显卡报告的最大宽度为 x16，实际运行宽度却都是 x8，两种读数不一致，不能确定布线的通道数。/g,'User readings show the card reporting a maximum of x16 while always running at x8. The two disagree, so the wired lane count is unsettled. '],
 [/用户实测只有当时协商出的宽度 (x[x\d、]+)，不能证明卡本身支持的最大宽度。/g,'User readings show only the negotiated width $1, which does not prove the maximum the card supports. '],
 [/用户实测读数为 ([\d、]+)( 等)? MHz，记录没有写明显存类型，无法对应到具体版本。/g,'User readings give $1 MHz. The records omit the memory type and cannot be matched to one version. '],
 [/用户实测读数为 ([\d、]+)( 等)? MHz，桌面版与笔记本版或不同容量同名，无法对应到该版本。/g,'User readings give $1 MHz. Several versions share this name, so the readings cannot be matched to this one. '],
 [/只有一处用户实测，读数为 ([\d、]+)( 等)? MHz，需要两处以上互相吻合才采用。/g,'One user source only, reading $1 MHz. At least two agreeing sources are required. '],
 [/用户实测读数不一致，有 ([\d、]+)( 等)? MHz，可能来自出厂超频或不同功耗档，不能确定默认值。/g,'User readings disagree, including $1 MHz. Factory overclocks or power levels may explain this, so no default can be set. '],
 [/只有一处用户实测，nvidia-smi 的默认应用频率为 ([\d、]+) MHz，需要两处以上互相吻合才采用。/g,'One user source only. nvidia-smi shows a default application clock of $1 MHz. At least two agreeing sources are required. '],
 [/GPU-Z 验证记录显示默认基础频率随整机功耗档变化，读到 ([\d、]+) MHz，没有统一的默认值。/g,'GPU-Z validations show that the default base clock changes with the laptop power level, including $1 MHz. There is no single default. '],
 [/该代笔记本的默认基础频率由整机厂商按功耗档写入，没有统一值。/g,'Laptop makers set the default base clock of this generation by power level, so there is no single value. '],
 [/公开记录常用的 nvidia-smi 和 CUDA 工具也不显示这一项。/g,'The nvidia-smi and CUDA tools common in public records do not show it either. '],
 [/只有一处用户实测，GPU-Z 读数为 (\d+) MHz，需要两处以上互相吻合才采用。/g,'One user source only. GPU-Z reads $1 MHz. At least two agreeing sources are required. '],
 [/公开记录常用的 nvidia-smi 和 CUDA 工具不显示这款卡的基础频率，也没有找到两份吻合的 GPU-Z 记录。/g,'The nvidia-smi and CUDA tools common in public records do not show the base clock of this card. Two agreeing GPU-Z records were not found. '],
 [/TensorFlow 日志/g,'TensorFlow logs'],
 [/Xorg 驱动日志/g,'Xorg driver logs']
]
const han=/[一-龥]/
export function translate(text:string):string {
 if(!han.test(text))return text
 if(Object.hasOwn(english,text))return english[text]
 if(text.startsWith('稀疏 '))return text.replace('稀疏 ','Sparse ')
 if(text.includes(' · '))return text.replace('整板合计','Board total').replace('超级芯片','Superchip')
 for(const [pattern,replacement] of calculations)if(pattern.test(text))return text.replace(pattern,replacement)
 for(const [pattern,replacement] of readings)text=text.replace(pattern,replacement)
 // Audit reasons can combine a qualifier, a model identifier and a field requirement.
 for(const part of fragments)if(text.includes(part))text=text.replaceAll(part,part.endsWith('。')?english[part].trimEnd()+' ':english[part])
 return text.replaceAll('、',', ').replaceAll('。','.').replace(/\.([A-Z])/g,'. $1').replace(/ {2,}/g,' ').trim()
}
const fragments=[...Object.keys(english).filter(text=>text.endsWith('。')||Object.hasOwn(catalog,text)),'450–1000 W（CPU、GPU 和内存）','1600 W（整机）'].sort((a,b)=>b.length-a.length)
export function modelName(text:string){
 return text.replace('笔记本','Laptop').replace('移动版改桌面','Laptop to Desktop').replace('改桌面','Desktop Conversion').replace(' 转 ',' to ').replace('魔改版','Modified')
}
