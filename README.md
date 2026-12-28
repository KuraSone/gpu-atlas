# GPU Atlas · NVIDIA 显卡天梯榜

[在线使用 GPU Atlas](https://kurasone.github.io/gpu-atlas/)

GPU Atlas 是一个支持中英文的 NVIDIA GPU 规格查询与对比工具，收录消费级、工作站和数据中心产品。你可以按算力或显存指标排序，查看每项规格的来源，也可以把选中的配置导出为 CSV。

首次访问默认使用简体中文。点击右上角的 **EN** 或 **中文** 切换语言，浏览器会记住选择。切换时保留当前筛选、排序和对比清单。CSV 的表头与说明随界面语言切换，状态码保持一致。

## 查找和对比显卡

1. 在 **算力天梯** 中搜索型号或核心代号。默认按 FP32 从高到低排列，也可以切换到 TF32、FP16、BF16、显存容量或显存带宽。
2. 点击型号，展开 **逐项来源核对**，查看数据依据。如果某款显卡没有出现在当前榜单中，可以到 **规格库** 搜索。天梯只显示当前指标有数值的配置。
3. 点击行末的 **＋**，最多可选择四款配置。在 **显卡对比** 中按每项指标查看它们的高低排行。
4. 点击 **导出** 下载 `GPU-Atlas.csv`。天梯和规格库导出当前筛选结果，对比页只导出已选配置。CSV 还包含界面未展示的参数，以及各字段的数据状态和来源。

## 如何读懂数据

榜单展示的是**稠密理论峰值**。TF32 对应 Tensor Core 峰值，FP16 和 BF16 均按 FP32 累加。实际训练和推理速度还取决于模型、精度和算子。

多 GPU 板卡按整板统计显存容量和带宽，各 GPU 的显存仍然独立。例如，双 GPU 板卡的总容量不能直接当作单个 GPU 的可用显存。

| 标记 | 含义 |
| --- | --- |
| `*` | 根据其他规格推算或换算 |
| `†` | 第三方规格表列出的数值 |
| `‡` | 用户实测，由软件从真实设备读出并公开发布，附原始记录链接 |
| 未核实 / 改装未核实 | 缺少对应版本的可靠数据，不能按零值解读 |
| 不适用 | 该配置不支持此项，或不属于该字段的统计范围 |

详情页会显示当前指标的缺失原因。展开「其他规格缺失原因」可查看其余待核实的字段。导出 CSV 中每项规格均有状态、来源和说明列，推算值的说明列记录计算依据。

## 本地运行

推荐使用 Node.js 24 和 npm。在项目根目录执行以下命令，然后打开终端中 Vite 输出的本地地址。

```sh
npm ci
npm run dev
```

项目使用 React、TypeScript、Vite 和 Tailwind CSS。GPU 数据随前端一起打包，无需配置数据库或后端服务。

## 构建和部署

推送到 `main` 后，[GitHub Actions](./.github/workflows/pages.yml) 会检查英文翻译、构建项目并将 `dist/` 发布到 GitHub Pages。也可以在 Actions 页面手动运行部署工作流。

```sh
npm run build
npm run preview
```

`npm run build` 先执行 TypeScript 类型检查，再将静态文件生成到 `dist/`。`npm run preview` 用于本地预览构建结果。部署时将 `dist/` 内的文件和目录一起上传到静态站点即可。

## 项目结构

| 目录 | 用途 |
| --- | --- |
| [src/](./src/) | `main.tsx` 挂载应用，`App.tsx` 组织天梯、规格库和对比页，`main.css` 管理样式 |
| [src/components/](./src/components/) | 显卡插图和通用界面组件 |
| [src/catalog/](./src/catalog/) | 合并规格、核查来源、筛选配置和导出 CSV |
| [src/i18n/](./src/i18n/) | 语言设置、界面翻译和英文数据说明 |
| [data/sources/](./data/sources/) | 构建必需的原始规格、算力、核心代号和来源记录 |
| [data/archive/](./data/archive/) | 历史表格、核查记录和早期数据说明，不参与构建 |
| [scripts/](./scripts/) | 数据导出和翻译检查脚本 |
| [outputs/](./outputs/) | 最新的[完整数据](./outputs/gpu-atlas.json)和[逐项缺失清单](./outputs/gpu-gaps.csv) |

## 维护数据

1. 从 [data.ts](./src/catalog/data.ts) 确认字段来源。修改前核对型号、显存版本和板卡形态，保留来源链接。
2. [completeSpecs.ts](./src/catalog/completeSpecs.ts) 补充常规规格，[referenceSpecs.ts](./src/catalog/referenceSpecs.ts) 按配置 ID 记录第三方资料，[tensorSpecs.ts](./src/catalog/tensorSpecs.ts) 处理 AI TOPS、Tensor 算力和 NVLink。[audit.ts](./src/catalog/audit.ts) 给出来源分类和未核实原因。
3. NVIDIA 官方列值写入 [official-specs.json](./data/sources/official-specs.json)，格式为 `配置 ID → 字段 → [值, 状态, 来源链接, 换算公式]`，优先级高于其他来源。[officialSpecs.ts](./src/catalog/officialSpecs.ts) 用官方数据换算其余字段，[officialGaps.ts](./src/catalog/officialGaps.ts) 说明仍非官方的字段查过哪些官方资料。
4. 用户实测写入 [measured-specs.json](./data/sources/measured-specs.json)，`specs` 记录读数、软件名、记录份数和原始链接，`gaps` 说明没有采用的原因。[measuredSpecs.ts](./src/catalog/measuredSpecs.ts) 只用它补缺口和替换第三方数值，不改动官方值，也不用于魔改版。时钟频率需要两处以上来源互相吻合。
5. 新增说明时同步更新 [英文词条](./src/i18n/catalog.en.json)。页面展示指标由 [App.tsx](./src/App.tsx) 的 `visibleKeys` 控制，[CSV 导出](./src/catalog/download.ts) 保留完整字段。
6. 在项目根目录运行以下命令，刷新导出文件、检查翻译并验证构建。

```sh
npm run export:data
npm run check:i18n
npm run build
```

### AI 与互联数据口径

- `ai_tops` 优先使用型号单列值。缺少单列值时，部分配置按 Turing 稠密 INT8、Ampere 稀疏 INT8、Ada 或 Hopper 稀疏 FP8、Blackwell 稀疏 FP4 换算。服务器版等例外在字段说明中注明。换算统一标记为 `derived`，不同精度与稀疏条件下的结果不能直接比较。没有 Tensor Core 的型号仍可能通过 CUDA 或 DP4A 执行 AI 运算。
- `vendor_tensor` 汇总厂商标称值，包括原有分精度字段中可直接引用的峰值。已知精度时附上格式，2:4 表示结构化稀疏。未注明累加精度时请勿将它视作 FP32 累加。未找到标称值时不使用估算值代填。
- `nvlink` 记录 GPU 间双向带宽，单位为 GB/s。双 GPU 超级芯片按模组合计，排除 CPU 与 GPU 之间的 NVLink-C2C。硬件不支持时标注“不适用”，资料不足时保留“未核实”。缺失清单的来源列提供可用的核查链接。
