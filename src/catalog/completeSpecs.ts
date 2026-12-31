import { at } from '../lib/at'
import { say } from '../i18n/messages'
import { inGroup, modelRules, names } from './modelPatterns'
import { writeSpec, inputSources } from './specWriter'
import { chips as chipCatalog } from './chipSpecs'
import rules from '../../data/catalog/boardRules.json'
import perProductSpecs from '../../data/sources/board-specs.json'
import { resolveSource } from './links'
import silicon from '../../data/catalog/silicon.json'
import computeCapabilities from '../../data/catalog/computeCapabilities.json'
import docs from '../../data/catalog/completion.json'
import { volta, cuda } from './nvidiaDocs'
import type { GPU } from './data'
import { isNvidia } from './vendors'

const { blackwell, ada, smTable, turing, gaPaper, ampere } = docs
export type BoardSpec = {
  productIds?: string[]
  match?: Record<string, string | number | undefined>
  source: string
  values?: Record<string, number | undefined>
  formula?: string
  inputs?: string[]
  scale?: number
  divisor?: number
  reference?: boolean
  pcie?: string
  lanes?: number
  release?: string
}
const boardSpecs: Record<
  'priority' | 'reference' | 'fallback' | 'final',
  Record<string, BoardSpec[]>
> = perProductSpecs
function matches(g: GPU, match: BoardSpec['match']) {
  if (!match) return true
  return Object.entries(match).every(([key, value]) => {
    switch (key) {
      case 'prefix':
        return g.name.startsWith(String(value))
      case 'form':
        return g.form === value
      case 'arch':
        return g.arch === value
      case 'chip':
        return g.codenames[0] === value
      case 'chipCount':
        return g.codenames.length === value
      default:
        return (g.values[key] ?? g.attrs?.[key]) === value
    }
  })
}

export type Profile = {
  cores: number
  smSource?: string
  fp64?: number
  completeFp64?: boolean
  tensor?: number
  completeTensor?: boolean
  tensorSource?: string
  generation?: string
  generationSource?: string
  rt: boolean
  completeRt?: boolean
  sparsePaper?: string
  pairs?: Record<string, string | undefined>
  pro?: { fp8: boolean; fp4: boolean; blackwell: boolean }
  voltaRatio?: number
  quadroRatio?: number
  turing?: boolean
  dp4a?: number
  oem?: boolean
  int4Divisor?: number
  int4Ratio?: number
}
const profiles: Record<string, Profile> = computeCapabilities
const tensorSources: Record<string, string> = { volta, blackwell, ada, cuda }
const rtPattern = new RegExp(silicon.rtPattern)
const { professional } = silicon

// Apply after all source overrides. Never replace an existing measurement or an explicit exclusion.
export function completeSpecs(g: GPU) {
  if (g.modded || g.form === 'console' || !isNvidia(g)) return g
  const { values: v, state, name, form } = g
  const cc = g.attrs?.cc ?? ''
  function put(
    k: string,
    n: number,
    url: string,
    formula?: string,
    inputs: string[] = [],
    reference = false,
  ) {
    if (!Number.isFinite(n) || n <= 0) return
    writeSpec(g, k, {
      value: +n.toFixed(6),
      status: formula ? 'derived' : reference ? 'reference' : 'published',
      sources: inputSources(g, inputs, url),
      formula,
    })
  }
  function apply(row: BoardSpec) {
    if (row.productIds && !row.productIds.includes(g.id)) return
    if (!matches(g, row.match)) return
    const { source: sourceId, values, formula, inputs, scale = 1, divisor = 1, reference } = row
    const source = resolveSource(sourceId)
    for (const [key, value] of Object.entries(values ?? {})) {
      if (value == null || v[key] != null) continue
      put(key, (value * scale) / divisor, source, formula, inputs, reference)
    }
    if (!g.attrs) return
    for (const [key, value] of Object.entries({ pcie: row.pcie, lanes: row.lanes, release: row.release })) {
      if (value)
        writeSpec(g, key, {
          value: String(value),
          status: formula ? 'derived' : reference ? 'reference' : 'published',
          sources: [source],
          formula,
        })
    }
  }
  rules.priority.forEach(apply)
  boardSpecs.priority[g.id]?.forEach(apply)
  boardSpecs.reference[g.id]?.forEach(apply)
  if (!v.l2 && g.codenames.length === 1 && v.bus_bits) {
    const entry = chipCatalog[g.codenames[0] ?? '']?.cache
    if (entry && v.bus_bits === entry.busBits)
      put('l2', entry.l2, entry.source, say('formula.fullBusCache'), ['codename', 'bus_bits'])
  }
  rules.fallback.forEach(apply)
  boardSpecs.fallback[g.id]?.forEach(apply)
  const ccProfile = profiles[cc]
  if (g.attrs && !g.attrs.tensor_gen && ccProfile?.generation && ccProfile.generationSource) {
    writeSpec(g, 'tensor_gen', {
      value: ccProfile.generation,
      status: 'derived',
      sources: inputSources(g, ['cc'], ccProfile.generationSource),
      formula: say('formula.tensorGeneration', g.arch, cc),
    })
  }
  rules.final.forEach(apply)
  boardSpecs.final[g.id]?.forEach(apply)
  if (
    v.bus_bits &&
    v.bandwidth_GBps &&
    state.bandwidth_GBps !== 'derived' &&
    !['superchip', 'multi'].includes(form)
  ) {
    put('mem_rate', (v.bandwidth_GBps * 8) / v.bus_bits, '', say('formula.memRate'), [
      'bandwidth_GBps',
      'bus_bits',
    ])
  }
  const profile: Partial<Profile> = profiles[cc] ?? {}
  const { cores, fp64, pro, sparsePaper, pairs } = profile
  if (v.cuda_cores && cores && v.cuda_cores % cores === 0)
    put('sm', v.cuda_cores / cores, profile.smSource ?? smTable, say('formula.sm', cores, cc), [
      'cuda_cores',
      'cc',
    ])
  if (cores && v.sm && v.sm * cores === v.cuda_cores) {
    if (profile.tensor && profile.completeTensor !== false) {
      const count = profile.tensor
      put(
        'tensor',
        v.sm * count,
        at(tensorSources, profile.tensorSource ?? 'cuda'),
        say('formula.tensor', count),
        ['sm', 'cc'],
      )
    }
    if (profile.rt && profile.completeRt !== false && rtPattern.test(name))
      put('rt', v.sm, blackwell, say('formula.rt'), ['sm', 'cc'])
  }
  if (!v.fp32) {
    return g
  }
  const ratio = (k: string, r: number, url: string) =>
    put(k, v.fp32! * r, url, say('formula.seriesRatio', r), ['fp32', 'cc'])
  if (fp64 && profile.completeFp64 !== false)
    put('fp64', v.fp32 / fp64, profile.turing ? turing : cuda, say('formula.fp64', cc, fp64), ['fp32', 'cc'])
  if (profile.voltaRatio && v.tensor) ratio('fp16_acc32', profile.voltaRatio, volta)
  if (profile.quadroRatio && name.startsWith(names.quadroRtx)) ratio('fp16_acc32', profile.quadroRatio, ada)
  // Professional RTX ratios differ from GeForce. Avoid restricted, OEM and server SKUs.
  if (
    g.category === 'workstation' &&
    ['desktop', 'laptop'].includes(form) &&
    name.startsWith(names.professional) &&
    pro &&
    v.tensor &&
    v.tensor * professional.cudaPerTensor === v.cuda_cores &&
    !silicon.skipRatiosIds.includes(g.id)
  ) {
    const paper = pro.blackwell ? blackwell : ada
    ratio('fp16_acc32', professional.fp16, paper)
    if (v.fp16_acc32) {
      for (const [k, r] of Object.entries(professional.ratios))
        put(k, v.fp16_acc32 * r, paper, say('formula.professionalFp16', r), ['fp16_acc32'])
    }
    if (pro.fp8) ratio('fp8_acc32', professional.fp8, paper)
    if (pro.fp4) ratio('fp4_acc32', professional.fp4, paper)
  }
  if (silicon.multiBF16Ids.includes(g.id) && v.fp16_acc32)
    put('bf16_acc32', v.fp16_acc32, ada, say('formula.fourGpuBf16'), ['fp16_acc32'])
  if (profile.dp4a && g.arch === 'Pascal')
    put('int8_dp4a', profile.dp4a * v.fp32, docs.pascalDP4A, say('formula.dp4a'), ['fp32', 'cc'])
  if (
    profile.oem &&
    silicon.oemIds.includes(g.id) &&
    v.tensor &&
    v.tensor * professional.cudaPerTensor === v.cuda_cores
  ) {
    for (const [key, r] of Object.entries(silicon.oemRatios)) ratio(key, r, gaPaper)
  }
  if (profile.quadroRatio && name.startsWith(names.quadroRtx) && v.fp16_acc32)
    put('int8', 2 * v.fp16_acc32, ada, silicon.quadroReason, ['fp16_acc32'])
  if (v.int4_sparse && profile.int4Divisor)
    put('int4', v.int4_sparse / profile.int4Divisor, ampere, say('formula.sparseInt4'), ['int4_sparse'])
  if (v.int8 && profile.int4Ratio && modelRules.rtx.test(name))
    put('int4', profile.int4Ratio * v.int8, ada, say('formula.int4FromInt8'), ['int8'])
  // Only infer 2:4 peaks for families with matching dense/sparse throughput tables.
  if (
    pairs &&
    sparsePaper &&
    v.tensor &&
    !inGroup(g, 'restricted') &&
    !inGroup(g, 'server') &&
    !silicon.skipRatiosIds.includes(g.id)
  ) {
    for (const [precision, key] of Object.entries(pairs)) {
      if (!key) continue
      const dense = v[key]
      if (dense) put(precision + '_sparse', 2 * dense, sparsePaper, say('formula.sparse'), [key, 'cc'])
    }
  }
  // CUTLASS lists FP6 at the FP8 rate on GB20x dies, which is half of FP4.
  if (g.arch === 'Blackwell' && cc === '12.0' && v.fp4_acc32)
    put('fp6_acc32', v.fp4_acc32 / 2, docs.cutlass, say('formula.fp6'), ['fp4_acc32'])
  return g
}
