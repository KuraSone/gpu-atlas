# 数据口径

只写代码和数据里看不出来的判断规则。收录了哪些产品、来源、换算公式，以数据文件为准，不在这里重复。

## 通用

- 产品改名时 ID 不变。
- 没有可靠来源就留空并写明原因。推算值写公式，第三方值不能标成官方。
- 改单个配置：[specs](./sources/specs/) 里对应架构文件的 `overrides`。改一个系列：[boardRules.json](./catalog/boardRules.json)。
- 新厂商登记在 [vendors.json](./catalog/vendors.json)，新架构登记在 [architectures.json](./catalog/architectures.json)。
- 实测频率要两处以上来源吻合，才写进 [measured-specs.json](./sources/measured-specs.json)。
- 完整核心的规格写进 [chip-configs.json](./sources/chip-configs.json)，不用裁剪过的显卡代替。厂商没写时，取全部单元启用的显卡。
- 多 GPU 板卡的显存容量和带宽按整板合计。
- CPU 和 GPU 共用内存的超级芯片（DGX Spark）显存记共用内存，功耗记整颗芯片。
- 参数全同、只有核心代号不同的同名显卡合为一条。核心、显存或频率不同就分开。
- [archive](./archive/) 只留档，不参与构建。

## 算力

- 记稠密理论峰值。每种算力的输入、累加类型、稀疏与否、计算单元，以及 FP8 和 FP4 的 W8A8 这类输入组合和编码，都写在 [formats.json](./catalog/formats.json)，文档没写累加类型的留空并写明原因。
- 只公布稀疏峰值的，按一半换算成稠密值。
- `ai_tops` 优先用型号单列值，否则换算：Turing 用稠密 INT8，Ampere 用稀疏 INT8，Ada 和 Hopper 用稀疏 FP8，Blackwell 用稀疏 FP4。
- 部分 RTX 50 系和 RTX 4090 笔记本的 AI TOPS 用了高于官方 Boost 的频率，它们的其他精度改按加速频率的 FP32 换算。
- `vendor_tensor` 只收厂商标称值，不用估算值代填。没注明累加精度的，不能当作 FP32 累加。
- `nvlink` 是 GPU 间双向带宽（GB/s）。双 GPU 超级芯片按模组合计，不含 CPU 与 GPU 之间的 NVLink-C2C。

## 解锁版

- 只收同一张卡有解锁前后成绩、并且确实提速的型号。有一次报告没有提速的不收，例如 RTX 4090 笔记本。
- FP16、BF16、TF32 和 FP8 按原卡峰值的两倍推算，状态记 `derived`，公式写进 `calculations`。实测只作依据，不当作峰值。
- 页面不标“推算”，这是有意的。
- 打开出厂屏蔽单元的写在 [unlocked-cores.json](./sources/unlocked-cores.json)，一种芯片一条，取同一张卡前后都有算力实测、提速超过波动的结果。峰值按原卡加速频率和打开后的核心数算。只有单元数变化、只有解锁后成绩、或提速只有 1%–2% 的不收，例如 RTX 4090、RTX 4070 和 RTX 2080 Ti。

## 渲染和视频输出

- “支持游戏渲染”指有兼容的图形驱动，按系列归类，不保证具体游戏能跑。只有资料明确排除图形负载的才标“不支持”。
- L40S、L40、A40、L20 和 RTX PRO 6000 Server 有显示接口，但出厂默认关闭，仍归计算加速卡。
- 视频输出记的是出厂设置。`overrides` 优先于 `rules`，`rules` 按顺序匹配。

## 游戏成绩

- 一个来源一个文件，命名 `game-scores-年-月-来源.json`。同一型号以日期新的为准。
- 优先用 2025 年 11 月的 B 站天梯图，缺的沿用 2023 年 10 月的。Speed Way 桌面卡主要取 ComputerBase，笔记本取 Notebookcheck 中位数，不标功耗。Fire Strike 新卡取 LanOC 和超能网，老卡取 technical.city。
- Wild Life Extreme 收的是 Unlimited 成绩，它和普通模式不能混排。苹果电脑芯片取 Notebookcheck 中位数，用 [UL 成绩库](https://benchmarks.ul.com/compare/best-smartphones)核对。M3 9 核只有散热受限的 iPad Air 成绩，比 8 核还低，不收。
- 异常分数先和同级显卡比，明显不合理的不收。
- Fire Strike 与 Time Spy 的比例，如果同时偏离同架构和性能相近的显卡约 15% 以上，就剔除。没有 Time Spy 成绩的老卡无法这样核对。
- 功耗不同的分开排名。原图里同名的多条成绩都保留。
- 显存容量依次取：原图标注、关联的产品规格、[显存对照表](./gaming/memory.json)、候选产品的容量。分不清版本时列出全部可能，只计一次。
- 同名跨架构或依据不足的，标“架构未核实”。
- 手机 GPU 分组依据：[Arm](https://developer.arm.com/Tools%20and%20Software/Mali%20Offline%20Compiler)、[Xclipse](https://semiconductor.samsung.com/processor/mobile-processor/exynos-2200/)、[Adreno](https://docs.mesa3d.org/drivers/freedreno.html)、[Apple](https://developer.apple.com/metal/Metal-Feature-Set-Tables.pdf)。

## 各厂商

各家的运算单元用自己的名称，单独成列，不互相换算。

**NVIDIA（Maxwell 之前）**

- 不收核显、工程样品、整机柜系统和合作厂商自行设计的型号。
- Tesla 和 Fermi 的着色器频率单独记，“基础频率”记核心频率。
- Tesla 的 FP32 沿用 NVIDIA 标称口径，每周期算 3 次运算，比后来的架构多算一次乘法。

**AMD**

- AI 精度各栏记 AI 加速器或矩阵核心的峰值，流处理器的 FP16 记在“FP16（向量）”。
- 核显只随 PC 掌机收录，共用内存达到 128 GB 的 APU（Ryzen AI Max）例外，按处理器型号收录，显存记处理器支持的上限，功耗记可设上限。
- RDNA 3 起的 FP32 沿用 AMD 的数值，已计入双发射。
- AMD 没列的频率：加速频率可以用第三方数值和 AMD 的 FP32 互相核对，基础频率要两家以上第三方一致。

**Intel**

- 不收嵌入式 E 系列和未正式发布的型号。核显只随 PC 掌机收录。
- Intel 没列 FP32 时，Arc 按图形频率换算，低于最高频率下的峰值。Arc Pro 有几款的官方 FP32 按最高频率算，两者不能直接比较。

**摩尔线程**

- 官网没列的算力取媒体报道。估算互相矛盾的留空。

**华为昇腾**

- 昇腾 950 的 FP32 取 Vector 单元，TF32 和 AI 精度取 Cube 单元，不用产品页的合计算力。
- 更早的昇腾没有单列 Cube 单元的 FP32 和 BF16，留空，所以不进 TF32 排名。

**PC 掌机**

- 只收 x86 掌机。按处理器配置分条，内存和硬盘容量不同不另列。
- 显存记共用内存，功耗记处理器的可设上限，先取掌机厂商的数值。
- 价格是整机价。众筹价和预售价不收，预计发货时间不算上市时间。

**寒武纪、昆仑芯、海光、壁仞、沐曦**

- 只收官网或发布资料能对上的型号。官网只写形态和功耗、算力说法互相矛盾的，算力留空。
- 寒武纪旧型号按 1 TOPS = 1024 GOPS 标注，换算成十进制。
- 沐曦 C500 的 240 TFLOPS 属于 PCIe 版，280 属于 OAM 版。海光 K100 没有矩阵单元，它的 FP16 和 INT8 是向量峰值，不列入。
- 壁仞的 FP32 没写由哪种单元计算，TF32+ 是它自己的格式，都不收。

**Intel Gaudi**

- FP32 取 TPC 的向量峰值，AI 精度取 MME。PCIe 卡没有单列算力，留空。
