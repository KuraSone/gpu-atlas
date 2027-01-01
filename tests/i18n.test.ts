import assert from 'node:assert/strict'
import { test } from 'vitest'
import { gpus } from '../src/catalog/assemble'
import { inspectField } from '../src/catalog/audit'
import { chipList, cellKeys, configFields, sortKeys, fieldLabel, chipUnit } from '../src/catalog/chipCatalog'
import { attributes, metrics, categories, unit } from '../src/catalog/data'
import { options, headings, formHints, matchesOption, archRelease } from '../src/catalog/filters'
import {
  pcSeries,
  seriesOfArchitecture,
  gameVendorOf,
  unverifiedArchitecture,
  gameVendorLabels,
} from '../src/catalog/gameArchitecture'
import { gameValues, seriesOf } from '../src/catalog/gameFilters'
import { scores, devices, brands } from '../src/catalog/games'
import { sourceCategoryLabels } from '../src/catalog/sourceCategories'
import { chineseText, translate, modelName, loadChinese, loadEnglish } from '../src/i18n'
import type { Score } from '../src/catalog/games'
import { read } from '../scripts/data.mts'

// Exercise the same generated reasons and model variants used in the UI.
await loadEnglish()
await loadChinese()
const display = read('catalog/display')
const benchmarks = read('gaming/benchmarks')
for (const key of ['desktop', 'laptop'] as const) assert.equal(devices[key], options.scope[key])
const fields = { ...attributes, ...metrics, codename: '核心代号' }
const check = (text: string) => assert.doesNotMatch(text, /[\p{Script=Han}，。]/u)

test('labels have English texts', () => {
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
    ...display.notes.flatMap(({ title, text }) => [title, text]),
    display.model,
    display.legend,
    ...Object.values(options.video),
    ...Object.values(formHints),
    ...Object.values(sourceCategoryLabels),
    headings.video,
  ])
    check(translate(label))
})

test('every card is explained in English', () => {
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
    check(translate(gpu.videoOutputSource ?? ''))
    check(modelName(gpu.name))
    check(translate(gpu.detail))
    check(translate(gpu.notes ?? ''))
    for (const key of Object.keys(fields)) {
      const { label, value, reason } = inspectField(gpu, key)
      check(translate(label))
      check(translate(reason))
      assert.doesNotMatch(chineseText(reason) + translate(reason), /[{}<>|]|undefined/, gpu.id + ' ' + key)
      if (typeof value === 'string') check(translate(value))
    }
  }
})

test('scores have English texts', () => {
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
    if (score.test === 'wildlifeextreme' || arch === unverifiedArchitecture) continue
    assert.ok(pcSeries[arch]?.length, 'Missing PC series for ' + arch)
  }
})

test('every architecture names its release, series and vendor', () => {
  // Every architecture offered by a filter must explain its release year and product series.
  for (const arch of new Set([...gpus.map((g) => g.arch), ...scores.map(gameValues.arch)])) {
    if (arch === unverifiedArchitecture) continue
    const line = seriesOfArchitecture(arch)
    assert.ok(archRelease[arch], 'Missing release year for ' + arch)
    assert.ok(line.length, 'Missing product series for ' + arch)
    assert.ok(gameVendorLabels[gameVendorOf(arch) ?? ''], 'Missing vendor for ' + arch)
    assert.equal(new Set(line).size, line.length, 'Duplicate product series for ' + arch)
    line.forEach(check)
  }
})

test('scores know their memory', () => {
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
})

test('dies have English texts', () => {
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
})
