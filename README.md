# GPU Atlas

查显卡规格，比显卡性能。中英文，免登录。

**[打开网站 →](https://kurasone.github.io/gpu-atlas/)**

[![GPU Atlas 游戏天梯](./docs/screenshot.webp)](https://kurasone.github.io/gpu-atlas/)

- **算力天梯**：按 AI 算力、显存容量或带宽排名
- **游戏天梯**：按 3DMark 成绩排名，老显卡看 Fire Strike
- **规格库**：NVIDIA、AMD、Intel、摩尔线程、华为昇腾和 PC 掌机
- **图形核心**：每颗芯片的完整规格，以及哪些显卡用了它
- **显卡对比**：最多四款并排看

点开型号，能看到每个数字从哪来：`*` 是本站推算，`†` 是第三方资料，`‡` 是用户实测。查不到的留空。

## 本地运行

需要 Node.js 24。

```sh
npm ci
npm run dev
```

改数据前看[数据口径](./data/NOTES.md)，其他约定见 [AGENTS.md](./AGENTS.md)。
