# NVIDIA GPU 规格数据 v1

采集于 2026-12-27。JSON 为数组，CSV 为 UTF-8 BOM，列名一致。仅含官方规格，无第三方超频、实测、价格或上市状态。共 108 个配置，并非全历史型号目录。

| category | 范围 | 配置数 |
|---|---|---:|
| consumer | GeForce GTX 16、RTX 20 至 50 桌面，RTX 40 和 50 笔记本 | 47 + 12 |
| workstation | 桌面 T 系列、RTX A 系列、A800 Active、RTX Ada 和 RTX PRO Blackwell | 30 |
| datacenter | T4、A10/A30/A40/A100、L4/L40/L40S、H100/H200、B200/B300 和 RTX PRO 6000 Server | 19 |

## 使用方法

- 用 id 做主键。展示时组合 model、form_factor、memory_gb 和 memory_type。architecture 为架构家族。form_factor 对消费和工作站标示设备类型，对数据中心标示卡型或 HGX 平台。HGX 数据按单颗 GPU 记录。NVL 亦按单卡记录。
- memory_gb 为标称显存 GB，memory_bus_bits 为位宽。bandwidth_GBps 为显存带宽 GB/s，1 TB/s 按 1000 GB/s 换算。T4 取标称下限。cuda_cores 为 CUDA 核心数。fp32_tflops 是官方单精度理论峰值，不代表游戏、推理或训练实测。
- boost_mhz 是标称加速频率或范围上限，boost_min_mhz 仅在范围已知时记录。按官网精度转换。
- power_w 是官网列出的功耗或可配置上限，power_min_w 为已知范围下限。power_metric 保留指标名称。TDP、显卡功耗和笔记本 GPU 子系统功耗口径不同，不宜直接计算跨类能效。没有使用电源推荐瓦数或服务器总功耗。
- JSON 的 null 和 CSV 的空白表示未收录，排序和画图时应排除，不能当作 0。notes 记录例外，source_url 和 additional_source_url 可追溯至官方页面或资料。产品比较页可能更新。
- 目前有 108 条显存、106 条功耗、63 条 CUDA 核心数、60 条位宽、59 条加速频率、37 条带宽和 14 条 FP32。B200、B300 的单 GPU 功耗待核实。尚未系统覆盖中国地区特供、OEM、移动工作站、早期 GTX 和 Tesla。
