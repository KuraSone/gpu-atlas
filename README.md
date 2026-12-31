# GPU Atlas · 显卡算力天梯

[在线使用 GPU Atlas](https://kurasone.github.io/gpu-atlas/)

GPU Atlas 是一个支持中英文的 GPU 规格查询与对比工具，收录 NVIDIA、AMD 和 Intel 的消费级、工作站和数据中心产品，以及华为昇腾加速卡和摩尔线程显卡。算力天梯默认按 TF32 排名，没有这项数据的显卡可切换到 FP16、BF16 等指标查看，也可以在规格库里互相对比。你可以按算力或显存指标排序，查看每项规格的来源，也可以生成带本站水印的 PNG 图片。

首次访问默认使用简体中文。点击右上角的 **EN** 或 **中文** 切换语言，浏览器会记住选择。切换时保留当前筛选、排序和对比清单。

算力天梯、游戏天梯和规格库上方的“选卡”可以勾选显卡，再选“只看选中”或“隐藏选中”。全屏和分享图片都只用当前显示的显卡。游戏天梯切换测试时会保留选择。选卡结果和对比清单保存在浏览器里，刷新或下次打开都还在。

深色和浅色主题默认跟随系统设置，系统切换时页面会一起变。点击右上角的太阳或月亮图标可以改用另一种，浏览器会记住；再点回与系统相同的主题，就恢复跟随。

## 查找和对比显卡

1. 在 **算力天梯** 中搜索型号或核心代号。默认按 TF32 从高到低排列，也可以切换到 FP32、FP16、BF16、显存容量或显存带宽。
2. 点击型号，展开 **逐项来源核对**，查看数据依据。如果某款显卡没有出现在当前榜单中，可以到 **规格库** 搜索。天梯只显示当前指标有数值的配置。
3. 点击行末的 **＋**，最多可选择四款配置。在 **显卡对比** 中按每项指标查看排名。
4. 点击 **分享** 预览图片。在预览中点击 **选择显卡**，可从当前结果中搜索和多选型号。榜单保留原排名，对比页按所选显卡重新排名。图片底部显示 GPU Atlas 和当前访问的域名（含非默认端口）。二维码在浏览器本地生成，扫码打开当前站点首页，保留部署子目录，省略查询参数和页面片段。来源信息留在网页中。榜单和规格库按当前筛选和排序分页，每张可选 5、10 或 20 条。对比页将已选显卡的六项指标放在同一张图中。可保存 PNG 或在支持的浏览器中复制图片，支持文件分享的浏览器还可以调用系统分享。

### 游戏渲染

算力天梯和规格库可独立筛选游戏渲染和视频输出。游戏渲染指通过兼容图形驱动执行实时 3D 图形工作负载的能力，不保证特定游戏、帧率或反作弊兼容性。分类依据见 [rendering.json](./data/catalog/rendering.json)。

- **支持游戏渲染** 按 [GeForce 驱动](https://www.nvidia.com/en-us/drivers/details/252938/)、[专业图形驱动](https://www.nvidia.com/en-us/drivers/details/194240/) 和 [Vulkan 支持系列](https://developer.nvidia.com/vulkan-driver)归类，未逐卡实测。
- **需特定环境** 表示可通过适配的虚拟图形环境渲染。请核对 [vGPU 板卡和软件版本](https://docs.nvidia.com/vgpu/gpus-supported-by-vgpu.html)及[图形 API 和授权要求](https://docs.nvidia.com/vgpu/latest/grid-vgpu-user-guide/grid-vgpu-introduction.html)。例如 L4 没有板载显示输出，但可用于虚拟图形环境。
- **不支持游戏渲染** 仅用于有资料明确排除图形工作负载的配置，例如 [NVIDIA A100 和 A30](https://www.nvidia.com/content/dam/en-zz/Solutions/design-visualization/solutions/resources/documents1/Tech-Brief-Virtual-GPU-Positioning.pdf#page=10)。
- **未核实** 表示没有确认图形驱动支持，或需要核实具体改装方案。

### 视频输出

网页使用[视频输出记录](./data/sources/video-outputs.json)。具体配置的 overrides 优先于 rules 中按顺序匹配的默认规则。

“硬件形态”和“视频输出”可以独立筛选。L40S、L40、A40、L20 和 RTX PRO 6000 Server 归入计算加速卡。它们具备物理显示接口，出厂默认关闭。详见 [NVIDIA 显示模式指南表 1](https://developer.download.nvidia.com/display-mode-selector-tool/NVIDIA-Display-Mode-Selector-Tool-User-Guide_v08_Feb24.pdf#page=6) 和 [Lenovo 服务器版规格](https://lenovopress.lenovo.com/lp2263-thinksystem-nvidia-rtx-pro-6000-blackwell-server-edition-pcie-gen5-gpu)。

勾选“支持视频输出”包含默认开启、默认关闭和默认状态未核实三类。默认状态描述出厂设置，实际设备可能已改动。“视整机而定”和“视改装而定”表示需要核对具体设备。“视频输出来源”列提供参考链接或注明归类依据，未逐卡核实的记录仅供筛选参考。

## 游戏天梯

**游戏天梯** 默认按 3DMark Speed Way 图形分排名，可切换到 Time Spy、Time Spy Extreme、Port Royal、Steel Nomad（DX12 和 Vulkan）、Fire Strike 和 Wild Life Extreme，可按设备类型、品牌、芯片架构和显存容量筛选，也可只看能打开规格详情的型号。点击芯片架构旁的信息按钮，可查看该架构的发布时间和代表性产品系列，不受当前测试、搜索或其他筛选限制。右侧数字只统计当前条件下的成绩条数。同一系列可能跨架构，具体型号以单条记录为准。Wild Life Extreme 保留独立的产品系列筛选。显存容量优先读取原榜明确标注的容量，其次读取关联的产品规格。未确认版本的型号使用[显存对照表](./data/gaming/memory.json)或候选产品的容量集合。同名多版本且未标注容量的成绩单独分组，例如 Intel Arc A770 的 8 / 16 GB 表示两种候选容量，只计一次。核显和 SoC 不参加独立显存分组。双 GPU 卡按整板容量展示。

显存资料包括 [AMD RX 7000](https://www.amd.com/en/products/graphics/desktops/radeon/7000-series.html)、[RX 6000](https://www.amd.com/en/products/graphics/desktops/radeon/6000-series.html)、[Intel Arc 桌面显卡](https://game.intel.com/stories/intel-arc-graphics-qa-hardware-specs/)和 [Intel Arc 移动版](https://www.intel.com/content/www/us/en/support/articles/000091109/graphics.html)。历史型号及第三方资料链接见显存对照表。

部分笔记本成绩还可按原图标注的功耗筛选。切换测试会清空芯片架构、产品系列、显存容量、笔记本显卡功耗和规格关联条件。收录 NVIDIA、AMD 和 Intel 的桌面显卡、笔记本显卡，Time Spy 另有核显。Wild Life Extreme 是跨平台测试，以手机、平板和电脑的 SoC 为主。

芯片架构优先读取已关联的规格库记录，其余按[型号映射](./data/gaming/architecture.json)归类。同名跨架构或依据不足的型号显示“架构未核实”。架构筛选不代表已确认具体显存版本。参考资料包括 [NVIDIA](https://www.nvidia.com/en-us/geforce/technologies/surround/supported-gpus/)、[AMD](https://www.amd.com/en/blogs/2025/continued-support-for-every-radeon-gamer.html)、[Intel](https://www.intel.com/content/www/us/en/products/sku/227961/intel-arc-a580-graphics/specifications.html) 及第三方型号表（[NVIDIA](https://en.wikipedia.org/wiki/List_of_Nvidia_graphics_processing_units)、[AMD](https://en.wikipedia.org/wiki/List_of_AMD_graphics_processing_units)、[Intel](https://en.wikipedia.org/wiki/List_of_Intel_graphics_processing_units)）。

产品系列对照还参考了 [AMD 笔记本显卡](https://www.amd.com/en/products/graphics/laptops/radeon.html)、[Radeon PRO](https://www.amd.com/en/products/graphics/workstations/radeon-pro.html)、[Intel Arc Pro](https://www.intel.com/content/www/us/en/products/sku/230317/intel-arc-pro-a40-graphics/specifications.html)、[Intel 核显](https://dgpu-docs.intel.com/legacy/supported-hardware/legacy-gpus.html) 和 [NVIDIA TITAN RTX](https://www.nvidia.com/en-us/titan/titan-rtx/) 的资料。

移动端按 [Arm 架构](https://developer.arm.com/Tools%20and%20Software/Mali%20Offline%20Compiler)、[Samsung Xclipse](https://semiconductor.samsung.com/processor/mobile-processor/exynos-2200/)、[Adreno 代际](https://docs.mesa3d.org/drivers/freedreno.html) 和 [Apple Metal GPU 家族](https://developer.apple.com/metal/Metal-Feature-Set-Tables.pdf)分组。Metal 家族表示功能支持范围。

成绩优先采用 fakepheonix 的 [2025 年 11 月天梯图](https://www.bilibili.com/opus/1133185494242295830)（[734 条原始成绩](./data/sources/game-scores-2025-11-bilibili.json)），未覆盖的测试和配置保留 777号传感器的 [2023 年 10 月天梯图](https://www.bilibili.com/opus/858631036998778934)成绩。Speed Way 优先采用 [ComputerBase 同一平台实测的 60 多张显卡](./data/sources/game-scores-2025-08-computerbase.json)，它没测的型号依次取[超能网评测](./data/sources/game-scores-2025-09-expreview.json)（逐条附原文链接）、[StorageReview 的工作站卡评测](./data/sources/game-scores-2023-10-storagereview.json)和上面的 2023 年天梯图；笔记本和核显取 [Notebookcheck 评测机成绩的中位数](./data/sources/game-scores-2026-12-notebookcheck.json)，Notebookcheck 没有的 RTX 2070 SUPER Max-Q 取自 ComputerBase 读者成绩。显存不足 6 GB 的显卡低于测试要求，成绩明显偏低，行内会注明。GTX 系列和更早的显卡不支持 DirectX 12 Ultimate，无法运行 Speed Way。

Fire Strike 用于比较老显卡，最早到 GTX 400 和 HD 5000 系列。新卡取自 [LanOC 的同平台图表](./data/sources/game-scores-2025-06-lanoc.json)和超能网评测，老卡取自 [technical.city 汇总](./data/sources/game-scores-2026-12-technical-city.json)。与 Time Spy 的比例同时偏离同架构和性能相近的显卡约 15% 以上的已剔除，低于 RX 6800 XT 的 RX 6900 XT 成绩也不收，没有 Time Spy 成绩的 GTX 400 / 500 和 HD 5000 / 6000 无法这样核对，仅供参考。不同功耗分别排名，原图同名的多条成绩均保留。每行只显示显存和架构，笔记本另标功耗，鼠标悬停可看成绩来源和年月。分数为 3DMark 测试成绩，不代表游戏帧率。

## 图形核心

**图形核心** 按芯片列出规格，每颗核心一条。可按晶体管数、核心面积、晶体管密度、着色器、显存位宽和 L2 缓存排序，按厂商、架构和产品定位筛选，也可用显卡型号搜索对应的核心。点击核心代号，查看完整规格、来源、缺失原因，以及使用这颗核心的显卡。

表中是**完整核心**的规格，具体显卡可能只启用一部分。例如 AD102 完整核心有 18432 个 CUDA 核心，RTX 4090 启用 16384 个。厂商没有写明完整核心规格时，取全部单元启用的显卡的数值，并在详情中注明。

## Maxwell 之前的 NVIDIA 显卡

规格库收录 Kepler、Fermi 和 Tesla 架构的 GeForce、Quadro、NVS、Tesla 和 GRID 独立显卡，核显、工程样品、整机柜系统和合作厂商自行设计的型号不收。这三代没有 Tensor Core，不进算力天梯。数据优先取自 NVIDIA 仍在线的规格页、[产品线表](https://www.nvidia.com/content/PDF/line_card/6660-nv-prographicssolutions-linecard-july13-final-lr.pdf)、板卡规格书、[Fermi 白皮书](https://www.nvidia.com/content/pdf/fermi_white_papers/nvidia_fermi_compute_architecture_whitepaper.pdf)和[旧版 CUDA 名录](https://developer.nvidia.com/cuda/gpus/legacy)，没有列出的项目再用第三方资料并标 †。

- Tesla 和 Fermi 的着色器频率高于核心频率，单独记在“着色器频率”。基础频率一栏记录核心频率，这两代没有 GPU Boost。
- Tesla 架构的 FP32 沿用 NVIDIA 的标称口径，按 CUDA 核心数 × 着色器频率 × 3 换算，包含一次乘加和一次乘法。Fermi 按着色器频率 × 2 换算。
- Kepler 按 Boost 频率换算 FP32，没有列出 Boost 频率的型号按核心频率换算。
- 双精度从 GT200 开始支持，更早的核心标为不适用。各型号的比例见 [legacy.json](./data/catalog/legacy.json)。
- 参数完全相同、只有核心代号不同的同名显卡合为一条，核心、显存或频率不同的分开收录。

## AMD 显卡

规格库按架构收录 GCN 3 到 GCN 5、RDNA 1 到 RDNA 4 和 CDNA 1 到 CDNA 5，年代与 NVIDIA 的 Maxwell 及之后相当，涵盖 Radeon、Radeon PRO 和 Instinct。数据优先取自 AMD 的[消费级显卡规格表](https://www.amd.com/en/products/specifications/graphics.html)、[专业显卡规格表](https://www.amd.com/en/products/specifications/professional-graphics.html)、Instinct 产品页和 [ROCm 硬件规格](https://rocm.docs.amd.com/en/latest/reference/gpu-specs.html)，AMD 没有列出的项目再用第三方资料并标 †。

- 流处理器、计算单元、光线加速器、AI 加速器、Infinity Cache 和 Infinity Fabric 使用 AMD 自己的名称，单独成列，不与 CUDA 核心、SM、NVLink 混用。
- FP16、BF16、FP8、INT8 等栏记录 AI 加速器（RDNA 3 起）或矩阵核心（CDNA）的稠密矩阵峰值。流处理器的 FP16 峰值列在“FP16（向量）”。没有这些单元的架构标为不适用。
- RDNA 3 和 RDNA 4 的 FP32 沿用 AMD 规格表的数值，已计入双发射。
- AMD 没有列出的频率要有两处资料吻合才收录。加速频率可以用第三方数值和 AMD 的 FP32 峰值互相核对，基础频率要两家以上第三方一致。
- BF16 按 AMD 开发文档写明的比例由 FP16 换算。没有裁减显存位宽的型号沿用完整核心的 L2。
- 只列稀疏峰值的整数精度按一半换算为稠密值。双精度按 AMD 同架构专业卡的比例换算，RDNA 4 按公开实测和第三方资料取 FP32 的 1/64。换算规则见 [amd.json](./data/catalog/amd.json)。

## Intel 显卡

规格库收录 Intel 的独立显卡和加速卡，按架构分为 Xe LP（DG1）、Xe HPG（Arc A 系列、Flex）、Xe HPC（Max）和 Xe2 HPG（Arc B 系列）。核显只随 PC 掌机收录，嵌入式 E 系列和未正式发布的型号不收。数据优先取自 [Intel 产品规格页](https://www.intel.com/content/www/us/en/ark/products/series/227960/intel-arc-dedicated-graphics-family.html)、[架构文章](https://www.intel.com/content/www/us/en/developer/articles/technical/introduction-to-the-xe-hpg-architecture.html)和新闻稿，Intel 没有列出的项目再用第三方资料并标 †。

- Xe 核心、矢量引擎、XMX 引擎、渲染切片、光线追踪单元、图形频率和 Xe Link 使用 Intel 自己的名称，单独成列，不与其他厂商的单元混用。Xe LP 没有 Xe 核心，记录执行单元数。
- FP16、BF16、INT8 等栏记录 XMX 引擎的稠密矩阵峰值。Arc 的 INT8 是 Intel 公布的数值，FP16、BF16 按 Intel 列出的吞吐比换算。
- 图形频率（Graphics Clock）是 Intel 标注的典型频率，Boost 频率记录最高频率。Arc 和 Flex 没有基础频率，标为不适用。Intel 没有单列 FP32 时，Arc 按图形频率换算，因此低于最高频率下的峰值。Intel 对 Arc Pro A40、A50、A60 和 B 系列专业卡公布的 FP32 按最高频率计算，两种口径不能直接比较，卡片说明里有标注。
- Max 系列的峰值按 Xe 核心数、最高频率和 [Intel 列出的每周期运算数](https://www.intel.com/content/www/us/en/developer/articles/technical/intel-data-center-gpu-max-series-overview.html)换算，实际频率受功耗限制。换算规则和缺失说明见 [intel.json](./data/catalog/intel.json)。

## 摩尔线程

收录 MTT S10、S30、S50、S70、S80、S180、X300、X500、S2000、S3000、S4000、S5000、S6000 和 T1000，按 MUSA 架构分为苏堤、春晓、曲院、平湖和花港。

- 规格以[官网产品页](https://www.mthreads.com/product/S80)为准。S4000、S5000 和 S180 的算力官网未列，取发布时的媒体报道并标 †。
- S5000 只公布了 FP8 算力，其他精度的第三方估算互相矛盾，留空。S180 于 2026 年 12 月 29 日发布，售价、功耗和显存类型尚未公布。
- 同场发布的 S6000、T1000 和 X500 没有公布架构代次和核心代号，归入“代次未公布”，未公布的数值留空。T1000 的 FP4 由 32 卡超节点的整机算力换算。
- 3DMark 成绩：S80 取自 [Geeks3D 实测](https://www.geeks3d.com/20241017/moore-threads-mtt-s80-graphics-card-tested-graphics-benchmarks/)，S180 的 Speed Way 取自[发布次日的视频截图](https://wccftech.com/moore-threads-mtt-s180-3dmark-speed-way-rtx-4060-ti/)，不是正式评测。

## 华为昇腾

收录 Atlas 加速卡和昇腾 NPU 模组，按芯片分为昇腾 310、310P、910、910B（含 910C）和 950。

- 昇腾 950 的 TF32、FP16、BF16、FP8、FP4 和 INT8 取[华为规格表](https://www.hiascend.com/hardware/processor)的 Cube 单元峰值，FP32 取 Vector 单元峰值，低于产品页的合计算力。
- 更早的昇腾只公布单一数值，未单列 Cube 单元的 FP32 和 BF16，这两栏留空，因此不进入 TF32 排名。
- 910B2、910B3 是第三方按算力区分的叫法，910C 的 FP16 按整机算力换算到单颗。

## PC 掌机

规格库收录 2022 年 Steam Deck 以后、能查到规格来源的 x86 掌机，运行 Windows 或 SteamOS，在“硬件形态”选“PC 掌机”即可查看。每台掌机按处理器配置分条，同一处理器的不同内存和硬盘容量不单独列出。Switch 等游戏主机仍归“游戏主机”，在“厂商”中可按 PlayStation、Xbox 和 Nintendo 筛选，同时也计入芯片厂商 AMD 或 NVIDIA。ROG Xbox Ally 是华硕的 PC 掌机，不计入 Xbox。

- 掌机没有独立显存。显存一栏是处理器和图形核心共用的内存，带宽也由两者共用。
- 功耗是处理器的可设上限，包含处理器核心。优先取掌机厂商的数值，没有时取处理器规格页的可设上限。
- 首发建议价是整机价格，不能和显卡比较。众筹价和预售价不收，预计发货时间不算上市时间。
- FP32 等算力按图形核心的最高频率换算，掌机受功耗限制，实际频率会更低。
- 新增 RDNA 3.5、Xe LPG、Xe2 LPG 和 Xe3 LPG 架构。Hawk Point 与 Phoenix、Gorgon Point 与 Strix Point、Barcelo 与 Cezanne 的图形规格相同或同系列，各合并为一颗核心。
- 掌机不进算力天梯和游戏天梯。来源说明和缺失原因见 [handheld.json](./data/catalog/handheld.json)。

## 如何读懂数据

两张天梯共用“芯片架构”“显存容量”“桌面显卡”和“笔记本显卡”等名称。显存规格包含容量和类型，例如 16 GB GDDR6。显存容量只表示大小，显存带宽表示每秒传输的数据量。算力天梯和规格库中的“改装版”仍可用“魔改”搜索。

榜单展示的是**稠密理论峰值**。TF32 对应 Tensor Core 峰值，FP16 和 BF16 均按 FP32 累加。实际训练和推理速度还取决于模型、精度和算子。

多 GPU 板卡按整板统计显存容量和带宽，各 GPU 的显存仍然独立。例如，双 GPU 板卡的总容量不能直接当作单个 GPU 的可用显存。

| 标记 | 含义 |
| --- | --- |
| `*` | 本站推算，包含根据其他规格进行的换算 |
| `†` | 第三方参考，来自第三方规格表或研究资料 |
| `‡` | 用户实测，由软件从真实设备读出并公开发布，附原始记录链接 |
| 未核实 / 改装未核实 | 缺少对应版本的可靠数据，不能按零值解读 |
| 不适用 | 该配置不支持此项，或不属于该字段的统计范围 |

详情页会显示当前指标的缺失原因。展开「其他规格缺失原因」可查看其余待核实的字段。`npm run export:data` 导出的 CSV 中每项规格均有状态、来源和说明列，推算值的说明列记录计算依据。

## 开发

需要 Node.js 24。

```sh
npm ci
npm run dev
npm run check         # 格式、类型、数据、翻译和样式
npm run check:ui      # 构建后在浏览器里检查布局和交互，需要 Playwright
npm run export:data   # 需要表格时生成 outputs/，不提交
npm run deploy        # 检查、构建并发布到 GitHub Pages
```

重构前运行 `npm run snapshot:ui` 保存各页面的样式，改完再运行一次，会列出差异。

## 维护数据

字段的写法由 [JSON Schema](./data/schemas/) 规定，取值先后见 [assemble.ts](./src/catalog/assemble.ts) 末尾的处理顺序。下面只列检查不出来的约定。

- 产品改名时保持 ID 不变。
- 没有可靠来源的数值留空，并写明原因。推算值写公式，第三方值不能标成官方。
- 修正单个配置用 [specs](./data/sources/specs/) 中对应架构文件的 `overrides`，系列规则写进 [boardRules.json](./data/catalog/boardRules.json)。
- 实测的时钟频率需要两处以上来源吻合，才能写进 [measured-specs.json](./data/sources/measured-specs.json)。
- 游戏成绩一个来源一个文件，命名为 `game-scores-年-月-来源.json`。同一型号以日期新的文件为准。异常分数先和同级显卡对比，明显不合理的不收。
- 完整核心的规格写进 [chip-configs.json](./data/sources/chip-configs.json)，不要用裁剪过的显卡代替。
- 新厂商在 [vendors.json](./data/catalog/vendors.json) 登记，架构写进 [architectures.json](./data/catalog/architectures.json)。
- [archive](./data/archive/) 只作留档，不参与构建。

### AI 与互联数据口径

- `ai_tops` 优先使用型号单列值。缺少单列值时，部分配置按 Turing 稠密 INT8、Ampere 稀疏 INT8、Ada 或 Hopper 稀疏 FP8、Blackwell 稀疏 FP4 换算。服务器版等例外在字段说明中注明。部分 RTX 50 系和 RTX 4090 笔记本的 AI TOPS 对应的频率高于官方 Boost，这些型号的其他精度按 Boost 频率的 FP32 换算。换算统一标记为 `derived`，不同精度与稀疏条件下的结果不能直接比较。没有 Tensor Core 的型号仍可能通过 CUDA 或 DP4A 执行 AI 运算。
- `vendor_tensor` 汇总厂商标称值，包括原有分精度字段中可直接引用的峰值。已知精度时附上格式，2:4 表示结构化稀疏。未注明累加精度时请勿将它视作 FP32 累加。未找到标称值时不使用估算值代填。
- `nvlink` 记录 GPU 间双向带宽，单位为 GB/s。双 GPU 超级芯片按模组合计，排除 CPU 与 GPU 之间的 NVLink-C2C。硬件不支持时标注“不适用”，资料不足时保留“未核实”。缺失清单的来源列提供可用的核查链接。
