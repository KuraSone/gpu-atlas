import { isModded } from './editions'
import { Status } from './status'
import { Form } from './forms'
import type { ByField, Field } from './fields'
import { entriesOf } from '../lib/keys'
import { say } from '../i18n/messages'
import { fitsCard, type CardMatch } from './cardRules'
import { inGroup, modelRules } from './modelPatterns'
import { writeSpec, inputSources } from './specWriter'
import { chips as chipCatalog } from './chipSpecs'
import boardRules from '../../data/catalog/boardRules.json'
import perProductSpecs from '../../data/sources/board-specs.json'
import { resolveSource } from './links'
import { capabilityOf, nvidiaRules, ratesOf, sparsePairs, unitSpecs } from './nvidia'
import type { GPU } from './data'
import { isNvidia } from './vendors'

export type BoardSpec = CardMatch & {
  source: string
  values?: ByField<number>
  formula?: string
  inputs?: Field[]
  scale?: number
  divisor?: number
  reference?: boolean
  pcie?: string
  lanes?: number
  release?: string
}
const rules = boardRules as Record<keyof typeof boardRules, BoardSpec[]>
const boardSpecs = perProductSpecs as Record<keyof typeof perProductSpecs, Record<string, BoardSpec[]>>
// Apply after all source overrides. Never replace an existing measurement or an explicit exclusion.
export function completeSpecs(g: GPU) {
  if (isModded(g) || g.form === Form.console || !isNvidia(g)) return g
  const { values: v, state, name, form } = g
  function put(k: Field, n: number, url: string, formula?: string, inputs: Field[] = [], reference = false) {
    if (!Number.isFinite(n) || n <= 0) return
    writeSpec(g, k, {
      value: +n.toFixed(6),
      status: formula ? Status.derived : reference ? Status.reference : 'published',
      sources: inputSources(g, inputs, url),
      formula,
    })
  }
  function apply(row: BoardSpec) {
    if (!fitsCard(row, g)) return
    const { source: sourceId, values, formula, inputs, scale = 1, divisor = 1, reference } = row
    const source = resolveSource(sourceId)
    for (const [key, value] of entriesOf(values ?? {})) {
      if (value == null || v[key] != null) continue
      put(key, (value * scale) / divisor, source, formula, inputs, reference)
    }
    if (!g.attrs) return
    for (const [key, value] of entriesOf({ pcie: row.pcie, lanes: row.lanes, release: row.release })) {
      if (value)
        writeSpec(g, key, {
          value: String(value),
          status: formula ? Status.derived : reference ? Status.reference : 'published',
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
  rules.final.forEach(apply)
  boardSpecs.final[g.id]?.forEach(apply)
  if (
    v.bus_bits &&
    v.bandwidth_GBps &&
    state.bandwidth_GBps !== Status.derived &&
    !(form === Form.superchip || form === Form.multi)
  ) {
    put('mem_rate', (v.bandwidth_GBps * 8) / v.bus_bits, '', say('formula.memRate'), [
      'bandwidth_GBps',
      'bus_bits',
    ])
  }
  unitSpecs(g, 'missing', (k, n, formula, inputs, source) => put(k, n, source ?? '', formula, inputs))
  const family = capabilityOf(g)
  if (!v.fp32 || !family) return g
  const { rated, dp4a, fp6OfFp4, cores, tensor = 0 } = family
  const source = (k: keyof typeof family.sources) => resolveSource(family.sources[k] ?? '')
  const ofFp32 = (k: Field, ratio: number, url: string) =>
    put(k, v.fp32! * ratio, url, say('formula.seriesRatio', ratio), ['fp32', 'cc'])
  // Every SM has its tensor cores, so nothing limits the card to a part of the rates of its class.
  const whole = !!v.tensor && v.tensor * cores === v.cuda_cores! * tensor
  const rates = ratesOf(g)
  if (rated && whole && fitsCard(rated, g)) {
    const { fp16_acc32: fp16 = 0, ...others } = rates.dense
    ofFp32('fp16_acc32', fp16, rates.source('fp16_acc32'))
    for (const [k, ratio] of entriesOf(others)) {
      if (k === 'int4') continue
      if (['fp8_acc32', 'fp4_acc32'].includes(k)) ofFp32(k, ratio, rates.source(k))
      else if (v.fp16_acc32) {
        const formula = family.int8Reason ?? say('formula.professionalFp16', ratio / fp16)
        put(k, (v.fp16_acc32 * ratio) / fp16, rates.source(k), formula, ['fp16_acc32'])
      }
    }
  }
  const { fourGpuBf16, geforceRates } = nvidiaRules
  if (fitsCard(fourGpuBf16 as CardMatch, g) && v.fp16_acc32)
    put('bf16_acc32', v.fp16_acc32, resolveSource(fourGpuBf16.source), say('formula.fourGpuBf16'), [
      'fp16_acc32',
    ])
  if (dp4a) put('int8_dp4a', dp4a * v.fp32, source('dp4a'), say('formula.dp4a'), ['fp32', 'cc'])
  if (fitsCard(geforceRates as CardMatch, g) && whole)
    for (const [k, ratio] of entriesOf(rates.dense))
      if (k !== 'int4') ofFp32(k, ratio, resolveSource(geforceRates.source))
  if (v.int4_sparse && family.sources.int4)
    put('int4', v.int4_sparse / 2, source('int4'), say('formula.sparseInt4'), ['int4_sparse'])
  if (v.int8 && rates.dense.int4 && modelRules.rtx.test(name))
    put('int4', 2 * v.int8, source('int4'), say('formula.int4FromInt8'), ['int8'])
  // Only infer 2:4 peaks for families with matching dense/sparse throughput tables.
  if (
    family.sources.sparse &&
    v.tensor &&
    !inGroup(g, 'restricted') &&
    !inGroup(g, 'server') &&
    !nvidiaRules.skipSparseIds.includes(g.id)
  ) {
    for (const [k, dense] of sparsePairs)
      if (v[dense]) put(k, 2 * v[dense], source('sparse'), say('formula.sparse'), [dense, 'cc'])
  }
  // CUTLASS lists FP6 at the FP8 rate on GB20x dies.
  if (fp6OfFp4 && v.fp4_acc32)
    put('fp6_acc32', v.fp4_acc32 * fp6OfFp4, source('fp6'), say('formula.fp6'), ['fp4_acc32'])
  return g
}
