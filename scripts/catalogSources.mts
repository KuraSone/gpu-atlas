import assert from 'node:assert/strict'
import { Ajv } from 'ajv'
import { at } from '../src/lib/at.ts'
import { read, readSchema, scoreFiles, specFiles } from './data.mts'

const links = read('sources/links')
const chips = read('sources/chips')
const chipConfigs = read('sources/chip-configs')
const codenames = read('sources/gpu-codenames')
const products = read('sources/products')
const { metrics, attributes } = read('catalog/fields')
export const fieldNames = new Set([...Object.keys(metrics), ...Object.keys(attributes), 'codename'])

const ajv = new Ajv()
export function validator(name: string) {
  const validate = ajv.compile(readSchema(name))
  return (data: unknown, label = name) => {
    if (!validate(data)) throw Error(label + ': ' + ajv.errorsText(validate.errors))
  }
}

function checkSchemas() {
  const checkSpecs = validator('specs')
  for (const [file, entries] of specFiles()) checkSpecs(entries, file)
  const checkScores = validator('game-scores')
  for (const [file, chart] of scoreFiles()) {
    const prefix = 'game-scores-' + chart.source.charts.slice(0, 7) + '-'
    assert(file.startsWith(prefix), file + ' must start with ' + prefix)
    checkScores(chart)
  }
  validator('game-models')(read('sources/game-models'))
  validator('products')(products)
  validator('chips')(chips)
  validator('gpu-codenames')(codenames)
  validator('chip-configs')(chipConfigs)
}

function checkChips() {
  const chipFields = Object.keys(read('catalog/chipFields').fields).sort()
  for (const [code, row] of Object.entries(chipConfigs)) {
    assert(Object.hasOwn(chips, code), 'Unknown chip ' + code)
    // Every field has a value, a missing reason or a not-applicable mark, and only one of them.
    const own = Object.keys(row.fields).filter((key) => !['die', 'transistors'].includes(key))
    for (const key of ['die', 'transistors'] as const)
      assert.equal(
        [at(chips, code)[key], row.fields[key], row.gaps[key]].filter(Boolean).length,
        1,
        code + ' needs one value or missing reason for ' + key,
      )
    const gaps = Object.keys(row.gaps).filter((key) => !['die', 'transistors', 'density'].includes(key))
    assert.deepEqual([...own, ...row.na, ...gaps].sort(), chipFields, code)
    for (const [key, field] of Object.entries(row.fields))
      assert.equal(field.status === 'derived', !!field.formula, code + ' ' + key)
  }
  for (const [id, entry] of Object.entries(codenames)) {
    // Either the chips name the architecture, or an unnamed chip states it.
    assert.equal(entry.codes.length === 0, !!entry.arch, id + ' needs a chip or an architecture')
    for (const code of entry.codes) {
      assert(Object.hasOwn(chips, code), id + ' unknown chip ' + code)
    }
  }
}

// The links that some table names. What is left over at the end is not needed.
const used = new Set<string>()
function register(id: string, refs: string[]) {
  for (const ref of refs) {
    assert(Object.hasOwn(links, ref), id + ' unknown source ' + ref)
    used.add(ref)
  }
}

function checkSpecSources() {
  const evidence = Object.assign({}, ...specFiles().map(([, entries]) => entries)) as ReturnType<
    typeof specFiles
  >[number][1]
  const baseProducts = new Set(products.map((p) => p.id))
  for (const id of baseProducts)
    assert(evidence[id]?.base && evidence[id].sources, 'Missing base specs ' + id)
  for (const [id, entry] of Object.entries(evidence)) {
    if (!baseProducts.has(id)) assert(!entry.base && !entry.sources && !entry.memoryType, id)
    register(id, entry.sources ?? [])
    for (const stage of ['base', 'overrides'] as const) {
      for (const [key, [value, status, refs]] of Object.entries(entry[stage] ?? {})) {
        assert(fieldNames.has(key), id + ' unknown specification ' + key)
        if (stage === 'base') assert(Object.hasOwn(metrics, key), key)
        assert.equal(value === null, ['not_applicable', 'unpublished'].includes(status), id + ' ' + key)
        register(id, refs ?? [])
      }
    }
  }
}

function checkChipSources() {
  for (const { chip, cards, transistors } of read('sources/chip-packages')) {
    assert(chips[chip]?.multiDie, chip)
    for (const id of cards) assert(codenames[id]?.codes.includes(chip), id + ' does not use ' + chip)
    register(chip, transistors.sources)
  }
  for (const [code, chip] of Object.entries(chips)) {
    for (const key of ['cc', 'tensor_gen', 'process', 'die', 'transistors'] as const) {
      const field = chip[key]
      if (field) register(code + '.' + key, field.sources)
    }
    if (chip.cache?.source) register(code + '.cache', [chip.cache.source])
    if (chip.noLinkSource) register(code + '.noLinkSource', [chip.noLinkSource])
  }
  for (const [code, row] of Object.entries(chipConfigs)) {
    for (const [key, field] of Object.entries(row.fields)) register(code + '.' + key, field.sources)
  }
  for (const [id, entry] of Object.entries(codenames)) register(id + '.codename', entry.sources)
}

function checkBoardSources() {
  for (const row of Object.values(read('catalog/boardRules')).flat()) register('boardRules', [row.source])
  for (const [stage, map] of Object.entries(read('sources/board-specs'))) {
    for (const [id, rows] of Object.entries(map)) {
      for (const row of rows) register(`board-specs.${stage}.${id}`, [row.source])
    }
  }
  for (const [id, row] of Object.entries(read('sources/compute-peaks'))) {
    register('compute-peaks.' + id, [row.source, ...(row.inputs ?? [])])
  }
  for (const [id, row] of Object.entries(read('sources/video-outputs').overrides))
    register('video-outputs.' + id, [row.source])
  for (const m of read('sources/modded-gpus')) {
    register(
      'modded-gpus.' + m.baseId,
      [m.source, m.specSource, m.referenceSource, m.clockSource].filter((ref) => ref != null),
    )
  }
}

function checkUnlockedSources() {
  for (const { baseId, tests } of read('sources/unlocked-gpus')) {
    register('unlocked-gpus.' + baseId, [...new Set(tests.map(({ source }) => source))])
    for (const { kind, results } of tests) {
      assert(['issue', 'gemm'].includes(kind), 'Unknown test ' + kind)
      for (const [key, [before, after, ...rest]] of Object.entries(results))
        // A result without a clear gain belongs to a card on which the unlock did not work.
        assert(!rest.length && after! > before! * 1.3 && after! < before! * 2.1, baseId + ' ' + key)
    }
  }
  for (const { baseId, chip, sources, specs: unlocked, tests } of read('sources/unlocked-cores')) {
    const name = baseId + ' ' + chip
    register('unlocked-cores.' + name, sources)
    assert([64, 128].includes(unlocked.cuda_cores / unlocked.sm), 'Unlocked units of ' + name)
    // A smaller gain is within the variation between two runs.
    for (const [before, after] of Object.values(tests)) assert(after! > before! * 1.04, name)
  }
}

function checkRuleSources() {
  // Rules name their documents by link, wherever they need one.
  const registerRules = (value: unknown) => {
    if (typeof value === 'string' && Object.hasOwn(links, value)) used.add(value)
    else if (value && typeof value === 'object') Object.values(value).forEach(registerRules)
  }
  for (const file of [
    'catalog/architectures',
    'catalog/computeCapabilities',
    'catalog/legacy',
    'catalog/nvidia',
    'catalog/tensor',
    'catalog/vendors',
  ] as const) {
    const rules = read(file)
    assert.doesNotMatch(JSON.stringify(rules), /"https:/, file + ' repeats an address')
    registerRules(rules)
  }
  const tensorOverrides = read('sources/tensor-overrides')
  for (const row of tensorOverrides.ratings) {
    if (row.source !== 'vendor_tensor') register('tensor-overrides.ratings', [row.source])
    register('tensor-overrides.ratings', row.refs ?? [])
  }
  for (const row of tensorOverrides.headlines) register('tensor-overrides.headlines', row.sources)
  for (const [id, link] of Object.entries(tensorOverrides.noBridge))
    register('tensor-overrides.noBridge.' + id, [link])
}

/** What the tables say before any card is calculated. */
export function checkSources() {
  checkSchemas()
  checkChips()
  assert.deepEqual(
    Object.keys(Object.assign({}, ...scoreFiles().map(([, chart]) => chart.scores))).sort(),
    Object.keys(read('gaming/benchmarks').tests).sort(),
  )
  checkSpecSources()
  checkChipSources()
  checkBoardSources()
  checkUnlockedSources()
  checkRuleSources()
  for (const [key, url] of Object.entries(links)) {
    assert.equal(new URL(url).protocol, 'https:', key)
    assert(used.has(key), 'Unused source ' + key)
  }
  assert.equal(new Set(Object.values(links)).size, Object.keys(links).length, 'Duplicate source URL')
}
