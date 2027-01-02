import { entriesOf } from '../src/lib/keys.ts'
import { at } from '../src/lib/at.ts'
import { mkdir, writeFile } from 'node:fs/promises'
import { catalogRows, csvText } from './catalogCsv.mts'
import { read } from './data.mts'
import { withModules } from './server.mts'

await withModules(async (load) => {
  const { chineseText, loadChinese } = await load('/src/i18n/index.ts')
  await loadChinese()
  const { gpus } = await load('/src/catalog/assemble.ts')
  const { metrics, attributes } = await load('/src/catalog/data.ts')
  const { inspectField } = await load('/src/catalog/audit.ts')
  const { headings, options } = await load('/src/catalog/filters.ts')
  const { kindOf } = await load('/src/catalog/hardware.ts')
  const display = read('catalog/display')
  const fields = entriesOf({ ...metrics, ...attributes })
  const rows = [
    [
      display.model,
      headings.scope,
      '显存规格',
      headings.arch,
      '核心代号',
      '配置ID',
      '字段名',
      '指标',
      '状态',
      '缺失原因',
      '来源',
    ],
  ]
  const summary: Record<string, number> = {}
  for (const g of gpus) {
    for (const [key, title] of fields) {
      const { label, reason, value, urls } = inspectField(g, key)
      if (value != null) continue
      summary[label] = (summary[label] ?? 0) + 1
      rows.push([
        g.name,
        at(options.scope, kindOf(g)),
        g.mem,
        g.arch,
        g.codenames.join('/'),
        g.id,
        key,
        title,
        label,
        chineseText(reason),
        urls.join(' '),
      ])
    }
  }
  const csv = rows.map((row) => row.map((x) => '"' + x.replaceAll('"', '""') + '"').join(',')).join('\r\n')
  await mkdir('outputs', { recursive: true })
  await writeFile('outputs/gpu-gaps.csv', '\ufeff' + csv + '\r\n')
  await writeFile(
    'outputs/gpu-atlas.json',
    JSON.stringify(
      gpus,
      (key, value) => {
        if (key === 'missing') return undefined
        return typeof value === 'string' ? chineseText(value) : value
      },
      2,
    ) + '\n',
  )
  await writeFile('outputs/gpu-atlas.csv', csvText(await catalogRows(load)))
  console.log(gpus.length, '款配置', fields.length, '个字段', summary)
})
