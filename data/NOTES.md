# 数据口径

只写数据和代码里看不出来的取舍。

## 通用

- 没有可靠来源就留空并写明原因。推算值写公式，第三方值不能标成官方。
- 产品改名时 ID 不变。
- 改单个配置：[specs](./sources/specs/) 里对应架构文件的 `overrides`。改一个系列：[boardRules.json](./catalog/boardRules.json)。
- 实测频率要两处以上来源吻合，才写进 [measured-specs.json](./sources/measured-specs.json)。
- 完整核心的规格写进 [chip-configs.json](./sources/chip-configs.json)。厂商没写时，取全部单元启用的显卡，不用裁剪过的代替。
- 多 GPU 板卡的显存容量和带宽按整板合计。
- CPU 和 GPU 共用内存的超级芯片（DGX Spark）显存记共用内存，功耗记整颗芯片。
- 同名显卡只有核心代号不同时合为一条，核心、显存或频率不同就分开。

## 算力

- 记稠密理论峰值，只公布稀疏峰值的按一半换算。输入、累加类型、计算单元和编码写在 [formats.json](./catalog/formats.json)，文档没写的留空并写明原因。
- `ai_tops` 优先用型号单列的值，没有才换算。
- `vendor_tensor` 只收厂商标称值。没注明累加精度的，不能当作 FP32 累加。
- `nvlink` 是 GPU 间双向带宽（GB/s），双 GPU 超级芯片按模组合计。
- 各家的运算单元用自己的名称，单独成列，不互相换算。

## 解锁版

- 只收同一张卡解锁前后都有成绩、并且确实提速的型号。有一次报告没有提速就不收，例如 RTX 4090 笔记本。
- 实测只作依据，不当作峰值。页面不标“推算”，这是有意的。
- 打开出厂屏蔽单元的写在 [unlocked-cores.json](./sources/unlocked-cores.json)，一种芯片一条，峰值按原卡加速频率和打开后的核心数算。只有单元数变化，或提速只有 1%–2% 的不收，例如 RTX 4090、RTX 4070 和 RTX 2080 Ti。

## 渲染和视频输出

- “支持游戏渲染”指有兼容的图形驱动，不保证具体游戏能跑。只有资料明确排除图形负载的才标“不支持”。
- 视频输出记出厂设置。L40S、L40、A40、L20 和 RTX PRO 6000 Server 的显示接口出厂默认关闭，仍归计算加速卡。

## 游戏成绩

- 一个来源一个文件，命名 `game-scores-年-月-来源.json`。同一型号以日期新的为准，功耗不同的分开排名。
- 优先用 B 站天梯图。Speed Way 桌面卡主要取 ComputerBase，笔记本取 Notebookcheck 中位数，不标功耗。Fire Strike 新卡取 LanOC 和超能网，老卡取 technical.city。
- Wild Life Extreme 只收 Unlimited 成绩，它和普通模式不能混排。苹果电脑芯片取 Notebookcheck 中位数，用 [UL 成绩库](https://benchmarks.ul.com/compare/best-smartphones)核对。M3 9 核只有散热受限的 iPad Air 成绩，不收。
- 和同级显卡比明显不合理的不收。Fire Strike 与 Time Spy 的比例，同时偏离同架构和性能相近的显卡约 15% 以上就剔除。
- 显存容量依次取：原图标注、关联的产品规格、[显存对照表](./gaming/memory.json)、候选产品的容量。分不清版本时列出全部可能，只计一次。
- 手机 GPU 分组依据：[Arm](https://developer.arm.com/Tools%20and%20Software/Mali%20Offline%20Compiler)、[Xclipse](https://semiconductor.samsung.com/processor/mobile-processor/exynos-2200/)、[Adreno](https://docs.mesa3d.org/drivers/freedreno.html)、[Apple](https://developer.apple.com/metal/Metal-Feature-Set-Tables.pdf)。

## 各厂商

- **NVIDIA（Maxwell 之前）**：不收核显、工程样品、整机柜系统和合作厂商自行设计的型号。Tesla 和 Fermi 的着色器频率单独记，“基础频率”记核心频率。Tesla 的 FP32 沿用官方口径，每周期算 3 次运算，比后来的架构多算一次乘法。
- **AMD**：AI 精度各栏记 AI 加速器或矩阵核心的峰值，流处理器的 FP16 记在“FP16（向量）”。核显只随 PC 掌机收录，例外是共用内存达到 128 GB 的 APU（Ryzen AI Max），显存和功耗记处理器支持的上限。AMD 没列的加速频率，可以用第三方数值和 AMD 的 FP32 互相核对；基础频率要两家以上第三方一致。
- **Intel**：不收嵌入式 E 系列和未正式发布的型号，核显只随 PC 掌机收录。Arc 的 FP32 按图形频率换算，Arc Pro 有几款的官方值按最高频率算，两者不能直接比较。Gaudi 的 PCIe 卡没有单列算力，留空。
- **摩尔线程**：官网没列的算力取媒体报道，互相矛盾的留空。
- **华为昇腾**：昇腾 950 的 FP32 取 Vector 单元，TF32 和 AI 精度取 Cube 单元，不用产品页的合计算力。
- **寒武纪、昆仑芯、海光、壁仞、沐曦**：只收官网或发布资料能对上的型号，算力说法互相矛盾的留空。沐曦 C500 的 240 TFLOPS 属于 PCIe 版，280 属于 OAM 版。海光 K100 没有矩阵单元，它的 FP16 和 INT8 是向量峰值，不列入。
- **PC 掌机**：只收 x86。按处理器配置分条，内存和硬盘容量不同不另列。显存记共用内存，功耗先取掌机厂商的可设上限。价格是整机价，不收众筹价和预售价，预计发货时间不算上市时间。
