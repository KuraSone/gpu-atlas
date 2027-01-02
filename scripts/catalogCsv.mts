import { entriesOf } from '../src/lib/keys.ts'
import { at } from '../src/lib/at.ts'
import { read } from './data.mts'
import type { Load } from './server.mts'

// One row per card, with the value, status, source and explanation of every field.
export async function catalogRows(load: Load) {
  const { chineseText, loadChinese } = await load('/src/i18n/index.ts')
  await loadChinese()
  const { gpus } = await load('/src/catalog/assemble.ts')
  const { metrics, attributes, unit, categories } = await load('/src/catalog/data.ts')
  const { inspectField } = await load('/src/catalog/audit.ts')
  const { sourceCategoryLabels } = await load('/src/catalog/sourceCategories.ts')
  const { vendorLabels, vendorOf } = await load('/src/catalog/vendors.ts')
  const { headings, isDisplayMode, options } = await load('/src/catalog/filters.ts')
  const { kindOf } = await load('/src/catalog/hardware.ts')
  const display = read('catalog/display')
  const fields = entriesOf({ ...attributes, ...metrics })
  const rows = [
    [
      ...[
        display.model,
        headings.vendor,
        headings.category,
        headings.arch,
        '核心代号',
        '核心代号来源',
        '显存规格',
        headings.scope,
        headings.rendering,
        '游戏渲染说明',
        '游戏渲染来源',
        headings.video,
        '默认视频输出状态',
        '视频输出来源',
        '改装说明',
      ],
      ...fields.flatMap(([k, title]) => [
        k in metrics ? title + ' ' + unit(k) : title,
        ...['来源分类', '状态', '来源', '说明'].map((label) => title + ' ' + label),
      ]),
      '来源',
    ],
    ...gpus.map((g) => [
      g.name,
      vendorLabels[vendorOf(g)],
      at(categories, g.category),
      g.arch,
      g.codenames.join(' / '),
      g.evidence.codename?.join(' ') ?? '',
      g.mem,
      at(options.scope, kindOf(g)),
      at(options.rendering, g.gameRendering ?? 'unknown'),
      g.gameRenderingReason ?? '',
      g.gameRenderingSource ?? '',
      at(options.video, isDisplayMode(g.videoOutput) ? 'supported' : (g.videoOutput ?? '')),
      isDisplayMode(g.videoOutput) ? at(options.video, g.videoOutput ?? '') : '',
      g.videoOutputSource ?? '',
      g.edition?.kind === 'modded' ? (g.notes ?? '') : '',
      ...fields.flatMap(([k]) => {
        const { value, kind, reason, urls, sourceCategory } = inspectField(g, k)
        const status =
          value == null
            ? kind === 'notApplicable'
              ? 'not_applicable'
              : 'unknown'
            : (g.state[k] ?? 'published')
        return [
          typeof value === 'string' ? value : (value ?? ''),
          sourceCategory ? sourceCategoryLabels[sourceCategory] : '',
          status,
          urls.join(' '),
          value == null || status === 'derived' || status === 'measured' ? reason : '',
        ]
      }),
      g.sources.join(' '),
    ]),
  ]
  return rows.map((row) => row.map((cell) => (typeof cell === 'string' ? chineseText(cell) : cell)))
}

export function csvText(data: (string | number)[][]) {
  return (
    '\ufeff' +
    data.map((r) => r.map((v) => '"' + String(v).replaceAll('"', '""') + '"').join(',')).join('\r\n') +
    '\r\n'
  )
}
