import assert from 'node:assert/strict'
import { read } from './data.mts'
import { withModules } from './server.mts'
import type { Score } from '../src/catalog/games'

// Exercise the same generated reasons and model variants used in the UI.
await withModules(async (load) => {
  const { gpus } = await load('/src/catalog/assemble.ts')
  const { attributes, metrics, categories, unit } = await load('/src/catalog/data.ts')
  const { options, headings, formHints, matchesOption, archRelease } = await load('/src/catalog/filters.ts')
  const { inspectField } = await load('/src/catalog/audit.ts')
  const { sourceCategoryLabels } = await load('/src/catalog/sourceCategories.ts')
  const { chineseText, translate, modelName, loadChinese, loadEnglish } = await load('/src/i18n/index.ts')
  await loadEnglish()
  await loadChinese()
  const { scores, devices, brands } = await load('/src/catalog/games.ts')
  const { pcSeries, seriesOfArchitecture, gameVendorOf, gameVendorLabels } = await load(
    '/src/catalog/gameArchitecture.ts',
  )
  const { gameValues, seriesOf } = await load('/src/catalog/gameFilters.ts')
  const display = read('catalog/display')
  const benchmarks = read('gaming/benchmarks')
  for (const key of ['desktop', 'laptop'] as const) assert.equal(devices[key], options.scope[key])
  const fields = { ...attributes, ...metrics, codename: '核心代号' }
  const check = (text: string) => assert.doesNotMatch(text, /[\p{Script=Han}，。]/u)
  for (const label of [
    ...Object.values(fields),
    ...Object.values(categories),
    ...Object.keys(metrics).map(unit),
  ]) {
    check(translate(label))
  }
  for (const label of [
    ...Object.values(options.rendering),
    ...Object.values(headings),
    ...Object.values(options.scope),
    ...Object.values(options.version),
    ...Object.values(options.vendor),
    ...Object.values(benchmarks.headings),
    ...display.names,
    ...display.titles,
    ...display.notes.flat(),
    display.model,
    display.legend,
    ...Object.values(options.video),
    ...Object.values(formHints),
    ...Object.values(sourceCategoryLabels),
    headings.video,
  ])
    check(translate(label))
  for (const gpu of gpus) {
    if (['L40S', 'L40', 'A40', 'L20', 'RTX PRO 6000 Server'].includes(gpu.name)) {
      assert(matchesOption(gpu, 'scope', 'PCIe') && !matchesOption(gpu, 'scope', 'desktop'))
      assert(matchesOption(gpu, 'video', 'off') && matchesOption(gpu, 'video', 'supported'))
    }
    assert.equal(
      Object.keys(options.video).filter((id) => id !== 'supported' && matchesOption(gpu, 'video', id)).length,
      1,
      gpu.id,
    )
    assert.equal(
      Object.keys(options.rendering).filter((id) => matchesOption(gpu, 'rendering', id)).length,
      1,
      gpu.id,
    )
    check(translate(gpu.gameRenderingReason ?? ''))
    check(translate(gpu.videoOutput ?? '未核实'))
    check(translate(gpu.videoOutputSource ?? ''))
    check(modelName(gpu.name))
    check(translate(gpu.detail))
    check(translate(gpu.notes ?? ''))
    for (const key of Object.keys(fields)) {
      const { kind, value, reason } = inspectField(gpu, key)
      check(translate(kind))
      check(translate(reason))
      assert.doesNotMatch(chineseText(reason) + translate(reason), /[{}<>|]|undefined/, gpu.id + ' ' + key)
      if (typeof value === 'string') check(translate(value))
    }
  }
  for (const s of scores)
    for (const text of [
      modelName(s.name),
      translate(seriesOf(s)),
      s.detail,
      s.chip,
      translate(brands[s.brand]),
      translate(s.note),
      translate(devices[s.device]),
    ])
      check(text)
  for (const s of scores) for (const value of Object.values(gameValues)) check(translate(value(s)))
  for (const score of scores) {
    const arch = gameValues.arch(score)
    if (score.test === 'wildlifeextreme' || arch === '架构未核实') continue
    assert.ok(pcSeries[arch]?.length, 'Missing PC series for ' + arch)
  }
  // Every architecture offered by a filter must explain its release year and product series.
  for (const arch of new Set([...gpus.map((g) => g.arch), ...scores.map(gameValues.arch)])) {
    if (arch === '架构未核实') continue
    const line = seriesOfArchitecture(arch)
    assert.ok(archRelease[arch], 'Missing release year for ' + arch)
    assert.ok(line.length, 'Missing product series for ' + arch)
    assert.ok(gameVendorLabels[gameVendorOf(arch) ?? ''], 'Missing vendor for ' + arch)
    assert.equal(new Set(line).size, line.length, 'Duplicate product series for ' + arch)
    line.forEach(check)
  }
  const find = (wanted: (s: Score) => boolean) => {
    const score = scores.find(wanted)
    assert(score)
    return score
  }
  assert.equal(gameValues.arch(find((s) => s.name.startsWith('GTX 860M'))), '架构未核实')
  for (const s of scores) {
    const memory = gameValues.memory(s)
    if (s.device === 'integrated' || s.device === 'soc' || s.model.sharedMemory) assert.equal(memory, '')
    else assert.match(memory, /^\d+(?:\.\d+)?(?: \/ \d+)* GB$/, s.id)
  }
  for (const [name, expected] of Object.entries({
    'RX 7900 XTX': '24 GB',
    'RX 6700': '10 GB',
    'Intel Arc A770': '8 / 16 GB',
    'Intel Arc A750': '8 GB',
  })) {
    assert.equal(gameValues.memory(find((s) => s.test === 'speedway' && s.name === name)), expected)
  }
  assert.equal(gameValues.memory(find((s) => s.name === 'RX 6750 GRE 12G')), '12 GB')
  const { chipList, cellKeys, configFields, sortKeys, fieldLabel, chipUnit } = await load(
    '/src/catalog/chipCatalog.ts',
  )
  for (const label of [...Object.values(configFields), ...Object.values(sortKeys)]) check(translate(label))
  for (const chip of chipList) {
    for (const text of [chip.arch, chip.basis, chip.note]) check(translate(text ?? ''))
    for (const key of cellKeys) {
      const cell = chip.cells[key]
      check(translate(fieldLabel(chip, key)))
      check(translate(chipUnit(key)))
      check(translate(cell.reason ?? ''))
    }
  }
  console.log('Checked English catalog translations for', gpus.length, 'configurations.')
})
