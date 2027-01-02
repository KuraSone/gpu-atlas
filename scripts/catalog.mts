import type { Metric } from '../src/catalog/fields.ts'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { Ajv } from 'ajv'
import { normalizePath, type Plugin } from 'vite'
import { at } from '../src/lib/at.ts'
import { read, readSchema, scoreFiles, specFiles } from './data.mts'
import { withModules } from './server.mts'
import type { GPU } from '../src/catalog/assemble'
import type { Chart, Device } from '../src/catalog/games'

function specFile(arch: string) {
  return `sources/specs/${at(read('catalog/architectures'), arch).vendor}/${arch.replaceAll(' ', '-')}`
}
function validator(ajv: Ajv, name: string) {
  const validate = ajv.compile(readSchema(name))
  return (data: unknown, label = name) => {
    if (!validate(data)) throw Error(label + ': ' + ajv.errorsText(validate.errors))
  }
}
function checkProductRules(ids: Set<string>) {
  const checkIds = (list: string[], path: string) => {
    assert(
      Array.isArray(list) && list.length && list.length === new Set(list).size,
      'Invalid product list ' + path,
    )
    for (const id of list) assert(ids.has(id), path + ' references unknown product ' + id)
  }
  function walk(value: unknown, path: string) {
    if (!value || typeof value !== 'object') return
    for (const [key, child] of Object.entries(value)) {
      const location = path + '.' + key
      if (key.endsWith('Ids')) checkIds(child, location)
      else walk(child, location)
    }
  }
  for (const file of [
    'catalog/audit',
    'catalog/legacy',
    'catalog/officialGaps',
    'catalog/tensor',
    'catalog/filters',
    'catalog/nvidia',
    'catalog/computeCapabilities',
    'catalog/rendering',
    'catalog/amd',
    'catalog/intel',
    'catalog/huawei',
    'catalog/moorethreads',
    'catalog/cambricon',
    'catalog/kunlunxin',
    'catalog/hygon',
    'catalog/biren',
    'catalog/metax',
    'catalog/handheld',
    'sources/tensor-overrides',
    'sources/product-notes',
  ] as const)
    walk(read(file), file)
  for (const [group, ids] of Object.entries(read('catalog/modelRules').groups)) checkIds(ids, group)
  checkIds(Object.keys(read('catalog/search').searchAliases), 'searchAliases')
  checkIds(Object.keys(read('catalog/audit').disputed), 'disputed')
}

function checkGameModels(
  models: ReturnType<typeof read<'sources/game-models'>>,
  games: Chart[],
  gpus: GPU[],
) {
  const byId = new Map(gpus.map((g) => [g.id, g]))
  const { brands } = read('gaming/benchmarks')
  const memory = read('gaming/memory')
  for (const [device, entries] of Object.entries(models)) {
    for (const [id, entry] of Object.entries(entries)) {
      const where = device + ' ' + id
      if (entry.sharedMemory || entry.candidateIds || entry.memoryRef) {
        assert(!entry.productId && !entry.memoryGB, where + ' conflicting capacity references')
        assert.equal(
          [entry.sharedMemory, entry.candidateIds, entry.memoryRef].filter(Boolean).length,
          1,
          where,
        )
      }
      if (entry.brand) assert(Object.hasOwn(brands, entry.brand), where + ' unknown brand')
      for (const alias of [entry.compareAs, entry.powerGroup]) {
        if (alias) assert(Object.hasOwn(entries, alias) && alias !== id, where + ' invalid edition alias')
      }
      const { memoryRef } = entry
      if (memoryRef)
        assert(
          memory[device]?.some((g) => Object.hasOwn(g.models, memoryRef)),
          where + ' missing memory',
        )
      for (const productId of entry.candidateIds ?? [])
        assert.equal(byId.get(productId)?.form, device, where + ' invalid candidate ' + productId)
      if (entry.productId) {
        assert(!entry.arch, where + ' redundant arch on linked product')
        const gpu = byId.get(entry.productId)
        assert(gpu, where + ' unknown product')
        assert(
          gpu.form === device || (device === 'desktop' && gpu.form === 'multi'),
          where + ' mismatched device',
        )
        if (entry.memoryGB) assert.equal(gpu.values.memory_gb, entry.memoryGB, where + ' capacity mismatch')
      }
    }
  }
  for (const { scores } of games)
    for (const groups of Object.values(scores)) {
      for (const [device, rows] of Object.entries(groups))
        for (const row of rows) {
          assert(
            Object.hasOwn(models[device as Device], row.modelId),
            'Unknown benchmark model ' + row.modelId,
          )
        }
    }
}
export async function prepareCatalog() {
  const ajv = new Ajv()
  const checkGpu = validator(ajv, 'gpu')
  const specs = specFiles()
  const evidence = Object.assign({}, ...specs.map(([, entries]) => entries)) as (typeof specs)[number][1]
  const links = read('sources/links')
  const games = scoreFiles().map(([file, chart]) => {
    const prefix = 'game-scores-' + chart.source.charts.slice(0, 7) + '-'
    assert(file.startsWith(prefix), file + ' must start with ' + prefix)
    return chart
  })
  const gameModels = read('sources/game-models')
  const products = read('sources/products')
  const chips = read('sources/chips')
  const codenames = read('sources/gpu-codenames')
  const checkSpecs = validator(ajv, 'specs')
  for (const [file, entries] of specs) checkSpecs(entries, file)
  const checkScores = validator(ajv, 'game-scores')
  for (const chart of games) checkScores(chart)
  validator(ajv, 'game-models')(gameModels)
  validator(ajv, 'products')(products)
  validator(ajv, 'chips')(chips)
  validator(ajv, 'gpu-codenames')(codenames)
  const chipConfigs = read('sources/chip-configs')
  validator(ajv, 'chip-configs')(chipConfigs)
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
  assert.deepEqual(
    Object.keys(Object.assign({}, ...games.map((g) => g.scores))).sort(),
    Object.keys(read('gaming/benchmarks').tests).sort(),
  )
  const { metrics, attributes } = read('catalog/fields')
  const fields = new Set([...Object.keys(metrics), ...Object.keys(attributes), 'codename'])
  const used = new Set<string>()
  const baseProducts = new Set(products.map((p) => p.id))
  for (const id of baseProducts)
    assert(evidence[id]?.base && evidence[id].sources, 'Missing base specs ' + id)
  const register = (id: string, refs: string[]) => {
    for (const ref of refs) {
      assert(Object.hasOwn(links, ref), id + ' unknown source ' + ref)
      used.add(ref)
    }
  }
  for (const [id, entry] of Object.entries(evidence)) {
    if (!baseProducts.has(id)) assert(!entry.base && !entry.sources && !entry.memoryType, id)
    register(id, entry.sources ?? [])
    for (const stage of ['base', 'overrides'] as const) {
      for (const [key, [value, status, refs]] of Object.entries(entry[stage] ?? {})) {
        assert(fields.has(key), id + ' unknown specification ' + key)
        if (stage === 'base') assert(Object.hasOwn(metrics, key), key)
        assert.equal(value === null, ['not_applicable', 'unpublished'].includes(status), id + ' ' + key)
        register(id, refs ?? [])
      }
    }
  }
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
  for (const [key, url] of Object.entries(links)) {
    assert.equal(new URL(url).protocol, 'https:', key)
    assert(used.has(key), 'Unused source ' + key)
  }
  assert.equal(new Set(Object.values(links)).size, Object.keys(links).length, 'Duplicate source URL')
  return withModules(async (load) => {
    const { gpus, sharedFp32Ids, dSeriesTf32Ids } = await load('/src/catalog/assemble.ts')
    const snapshot = await load('/src/catalog/snapshot.ts')
    const ids = new Set<string>()
    const baseIds = new Set<string>()
    for (const g of gpus) {
      checkGpu(g, g.id)
      assert(!ids.has(g.id), 'Duplicate GPU ' + g.id)
      ids.add(g.id)
      if (!g.modded && !g.unlocked) baseIds.add(g.id)
      for (const code of g.codenames) {
        assert.equal(at(chips, code).arch, g.arch, g.id + ' arch mismatch with ' + code)
      }
      assert.deepEqual(Object.keys(g.values).sort(), Object.keys(metrics).sort(), g.id)
      for (const map of [g.attrs, g.state, g.sourceCategories, g.evidence, g.calculations]) {
        for (const key of Object.keys(map ?? {})) assert(fields.has(key), g.id + ' unknown field ' + key)
      }
    }
    for (const id of Object.keys(codenames)) assert(baseIds.has(id), 'Orphan codename mapping ' + id)
    for (const id of baseIds) assert(Object.hasOwn(codenames, id), 'Missing codename mapping ' + id)
    const homes = new Map(gpus.map((g) => [g.id, g.arch]))
    for (const [file, entries] of specs)
      for (const id of Object.keys(entries)) {
        const arch = homes.get(id)
        assert(arch, 'Unknown GPU ' + id)
        assert.equal(file, specFile(arch), id + ' is in the wrong file')
      }
    for (const row of Object.values(read('catalog/boardRules')).flat())
      for (const id of row.productIds ?? []) assert(ids.has(id), 'Unknown board rule ' + id)
    for (const [stage, map] of Object.entries(read('sources/board-specs')))
      for (const id of Object.keys(map)) assert(ids.has(id), `Unknown board spec ${stage} ${id}`)
    for (const id of Object.keys(tensorOverrides.noBridge))
      assert(ids.has(id), 'Unknown board reference ' + id)
    const measurements = read('sources/measured-specs')
    for (const table of [measurements.specs, measurements.gaps]) {
      for (const [id, entries] of Object.entries(table)) {
        assert(baseIds.has(id), 'Unknown measurement product ' + id)
        for (const key of Object.keys(entries)) assert(fields.has(key), 'Unknown measurement field ' + key)
      }
    }
    const video = read('sources/video-outputs')
    for (const rule of video.rules)
      assert(Object.hasOwn(video.defaults, rule.use), 'Unknown output rule ' + rule.use)
    for (const id of Object.keys(video.overrides)) assert(ids.has(id), 'Unknown output override ' + id)
    const rates = read('catalog/nvidia')
    // A new generation needs its units before its cards can be calculated.
    const capabilities = read('catalog/computeCapabilities')
    for (const g of gpus)
      if (g.attrs?.cc && g.values.sm == null)
        assert(Object.hasOwn(capabilities, g.attrs.cc), g.id + ' needs compute capability ' + g.attrs.cc)
    for (const table of [rates.limited, rates.modded, read('sources/compute-peaks')])
      for (const id of Object.keys(table)) assert(baseIds.has(id), 'Unknown base product ' + id)
    for (const row of [...Object.values(rates.limited), ...read('sources/modded-gpus')])
      assert(baseIds.has(row.baseId), 'Invalid product reference ' + row.baseId)
    checkProductRules(ids)
    checkGameModels(gameModels, games, gpus)
    await load('/src/catalog/games.ts')
    // A full die cannot have fewer units than a card built on it.
    const { cardFields } = read('catalog/chipFields')
    for (const g of gpus) {
      if (g.codenames.length !== 1 || ['multi', 'superchip'].includes(g.form)) continue
      const row = chipConfigs[at(g.codenames, 0)]
      for (const [key, metricKeys] of Object.entries(cardFields) as [string, Metric[]][]) {
        const full = row?.fields[key]?.value
        if (full == null || row?.disputed?.includes(key)) continue
        for (const metric of metricKeys)
          assert((g.values[metric] ?? 0) <= full, g.id + ' exceeds ' + g.codenames[0] + ' ' + key)
      }
    }
    const columns = [
      ...new Set([...read('catalog/display').visibleKeys, 'power_w', ...at(cardFields, 'shaders')]),
    ] as Metric[]
    const listed = JSON.stringify(snapshot.packListed(gpus, columns))
    const details = JSON.stringify(snapshot.packDetails(gpus, columns))
    const restored = snapshot.restoreListed(JSON.parse(listed))
    const attachDetails: typeof snapshot.attachDetails = snapshot.attachDetails
    attachDetails(restored, JSON.parse(details))
    assert.deepEqual(restored, JSON.parse(JSON.stringify(gpus)), 'Catalog snapshot changed data')
    return { listed, details, sharedFp32Ids: [...sharedFp32Ids], dSeriesTf32Ids: [...dSeriesTf32Ids] }
  })
}

// Dev and maintenance scripts use the source modules directly for live edits.
// Production replaces the assembly entry with the listed fields, and details.ts with everything else.
export function catalogPlugin(): Plugin {
  let catalog: ReturnType<typeof prepareCatalog> | undefined
  const parse = (json: string) => 'JSON.parse(' + JSON.stringify(json) + ')'
  const set = (ids: string[]) => 'new Set(' + JSON.stringify(ids) + ')'
  return {
    name: 'gpu-atlas-catalog',
    apply: 'build',
    enforce: 'pre',
    async load(id) {
      const file = ['assemble', 'details'].find(
        (name) => id === normalizePath(resolve(`src/catalog/${name}.ts`)),
      )
      if (!file) return
      catalog ??= prepareCatalog()
      const { listed, details, sharedFp32Ids, dSeriesTf32Ids } = await catalog
      if (file === 'details')
        return [
          "import { gpus } from './assemble'",
          "import { attachDetails } from './snapshot'",
          'attachDetails(gpus, ' + parse(details) + ')',
          'export const detailed = (g) => g',
        ].join('\n')
      return [
        "import { restoreListed } from './snapshot'",
        'export const gpus = restoreListed(' + parse(listed) + ')',
        'export const sharedFp32Ids = ' + set(sharedFp32Ids),
        'export const dSeriesTf32Ids = ' + set(dSeriesTf32Ids),
      ].join('\n')
    },
  }
}
