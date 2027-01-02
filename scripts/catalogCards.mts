import assert from 'node:assert/strict'
import type { GPU } from '../src/catalog/assemble'
import type { Metric } from '../src/catalog/fields.ts'
import type { Device } from '../src/catalog/games'
import { at } from '../src/lib/at.ts'
import { fieldNames, validator } from './catalogSources.mts'
import { read, scoreFiles, specFiles } from './data.mts'

const chips = read('sources/chips')
const codenames = read('sources/gpu-codenames')
type Ids = { ids: Set<string>; baseIds: Set<string> }

function specFile(arch: string) {
  return `sources/specs/${at(read('catalog/architectures'), arch).vendor}/${arch.replaceAll(' ', '-')}`
}

function checkFields(gpus: GPU[]): Ids {
  const checkGpu = validator('gpu')
  const metrics = Object.keys(read('catalog/fields').metrics).sort()
  const ids = new Set<string>()
  const baseIds = new Set<string>()
  for (const g of gpus) {
    checkGpu(g, g.id)
    assert(!ids.has(g.id), 'Duplicate GPU ' + g.id)
    ids.add(g.id)
    if (!g.edition) baseIds.add(g.id)
    for (const code of g.codenames) {
      assert.equal(at(chips, code).arch, g.arch, g.id + ' arch mismatch with ' + code)
    }
    assert.deepEqual(Object.keys(g.values).sort(), metrics, g.id)
    for (const map of [g.attrs, g.state, g.sourceCategories, g.evidence, g.calculations]) {
      for (const key of Object.keys(map ?? {})) assert(fieldNames.has(key), g.id + ' unknown field ' + key)
    }
  }
  return { ids, baseIds }
}

function checkPlaces(gpus: GPU[], { baseIds }: Ids) {
  for (const id of Object.keys(codenames)) assert(baseIds.has(id), 'Orphan codename mapping ' + id)
  for (const id of baseIds) assert(Object.hasOwn(codenames, id), 'Missing codename mapping ' + id)
  const homes = new Map(gpus.map((g) => [g.id, g.arch]))
  for (const [file, entries] of specFiles())
    for (const id of Object.keys(entries)) {
      const arch = homes.get(id)
      assert(arch, 'Unknown GPU ' + id)
      assert.equal(file, specFile(arch), id + ' is in the wrong file')
    }
}

/** Every id in a table about cards belongs to one. */
function checkReferences({ ids, baseIds }: Ids) {
  for (const row of Object.values(read('catalog/boardRules')).flat())
    for (const id of row.productIds ?? []) assert(ids.has(id), 'Unknown board rule ' + id)
  for (const [stage, map] of Object.entries(read('sources/board-specs')))
    for (const id of Object.keys(map)) assert(ids.has(id), `Unknown board spec ${stage} ${id}`)
  for (const id of Object.keys(read('sources/tensor-overrides').noBridge))
    assert(ids.has(id), 'Unknown board reference ' + id)
  const measurements = read('sources/measured-specs')
  for (const table of [measurements.specs, measurements.gaps]) {
    for (const [id, entries] of Object.entries(table)) {
      assert(baseIds.has(id), 'Unknown measurement product ' + id)
      for (const key of Object.keys(entries)) assert(fieldNames.has(key), 'Unknown measurement field ' + key)
    }
  }
  const video = read('sources/video-outputs')
  for (const rule of video.rules)
    assert(Object.hasOwn(video.defaults, rule.use), 'Unknown output rule ' + rule.use)
  for (const id of Object.keys(video.overrides)) assert(ids.has(id), 'Unknown output override ' + id)
  const rates = read('catalog/nvidia')
  for (const table of [rates.limited, rates.modded, read('sources/compute-peaks')])
    for (const id of Object.keys(table)) assert(baseIds.has(id), 'Unknown base product ' + id)
  for (const row of [...Object.values(rates.limited), ...read('sources/modded-gpus')])
    assert(baseIds.has(row.baseId), 'Invalid product reference ' + row.baseId)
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

function checkGameModels(gpus: GPU[]) {
  const models = read('sources/game-models')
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
}

function checkScores() {
  const models = read('sources/game-models')
  for (const [, { scores }] of scoreFiles())
    for (const [device, rows] of Object.values(scores).flatMap(Object.entries<{ modelId: string }[]>))
      for (const { modelId } of rows)
        assert(Object.hasOwn(models[device as Device], modelId), 'Unknown benchmark model ' + modelId)
}

function checkUnits(gpus: GPU[]) {
  // A new generation needs its units before its cards can be calculated.
  const capabilities = read('catalog/computeCapabilities')
  for (const g of gpus)
    if (g.attrs?.cc && g.values.sm == null)
      assert(Object.hasOwn(capabilities, g.attrs.cc), g.id + ' needs compute capability ' + g.attrs.cc)
  // A full die cannot have fewer units than a card built on it.
  const { cardFields } = read('catalog/chipFields')
  const chipConfigs = read('sources/chip-configs')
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
}

/** What the finished cards have to agree with. */
export function checkCards(gpus: GPU[]) {
  const known = checkFields(gpus)
  checkPlaces(gpus, known)
  checkReferences(known)
  checkProductRules(known.ids)
  checkGameModels(gpus)
  checkScores()
  checkUnits(gpus)
}
