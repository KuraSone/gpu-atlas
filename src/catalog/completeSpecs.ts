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
import { type Capability, capabilityOf, nvidiaRules, ratesOf, sparsePairs, unitSpecs } from './nvidia'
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

/** What a figure rests on. A formula makes it a calculated one. */
type Basis = {
  source?: string | undefined
  formula?: string | undefined
  inputs?: Field[]
  reference?: boolean | undefined
}
function statusOf({ formula, reference }: Basis) {
  if (formula) return Status.derived
  return reference ? Status.reference : Status.published
}
function put(g: GPU, k: Field, value: number | string, basis: Basis) {
  const { source, formula, inputs = [] } = basis
  writeSpec(g, k, { value, status: statusOf(basis), sources: inputSources(g, inputs, source), formula })
}

function applyBoard(g: GPU, row: BoardSpec) {
  if (!fitsCard(row, g)) return
  const { values = {}, formula, inputs, scale = 1, divisor = 1, reference, pcie, lanes, release } = row
  const basis = { source: resolveSource(row.source), formula, reference }
  for (const [k, value] of entriesOf(values))
    if (g.values[k] == null) put(g, k, (value * scale) / divisor, { ...basis, inputs })
  for (const [k, value] of entriesOf({ pcie, lanes, release })) if (value) put(g, k, String(value), basis)
}
function applyStage(g: GPU, stage: keyof typeof boardSpecs) {
  if (stage !== 'reference') for (const row of rules[stage]) applyBoard(g, row)
  for (const row of boardSpecs[stage][g.id] ?? []) applyBoard(g, row)
}

/** The cache and the speed of the memory, which follow from its bus. */
function completeCache(g: GPU) {
  const { values: v } = g
  const entry = g.codenames.length === 1 ? chipCatalog[g.codenames[0]!]?.cache : undefined
  if (!v.l2 && entry && v.bus_bits === entry.busBits)
    put(g, 'l2', entry.l2, {
      source: entry.source,
      formula: say('formula.fullBusCache'),
      inputs: ['codename', 'bus_bits'],
    })
}
function completeMemoryRate(g: GPU) {
  const { values: v, state, form } = g
  if (!v.bus_bits || !v.bandwidth_GBps || state.bandwidth_GBps === Status.derived) return
  // These add up the memory of several chips.
  if (form === Form.superchip || form === Form.multi) return
  put(g, 'mem_rate', (v.bandwidth_GBps * 8) / v.bus_bits, {
    formula: say('formula.memRate'),
    inputs: ['bandwidth_GBps', 'bus_bits'],
  })
}

const sourceIn = ({ sources }: Capability, k: keyof Capability['sources']) => resolveSource(sources[k] ?? '')

/** Dense peaks, from the rates of a generation and its class. */
function completeDense(g: GPU, family: Capability) {
  const { rated, cores, tensor = 0, int8Reason, dp4a } = family
  const { values: v } = g
  const rates = ratesOf(g)
  const ofFp32 = (k: Field, ratio: number, source: string) =>
    put(g, k, v.fp32! * ratio, { source, formula: say('formula.seriesRatio', ratio), inputs: ['fp32', 'cc'] })
  // Every SM has its tensor cores, so nothing limits the card to a part of the rates of its class.
  const whole = !!v.tensor && v.tensor * cores === v.cuda_cores! * tensor
  if (rated && whole && fitsCard(rated, g)) {
    const { fp16_acc32: fp16 = 0, ...others } = rates.dense
    ofFp32('fp16_acc32', fp16, rates.source('fp16_acc32'))
    for (const [k, ratio] of entriesOf(others)) {
      if (k === 'int4') continue
      if (['fp8_acc32', 'fp4_acc32'].includes(k)) ofFp32(k, ratio, rates.source(k))
      else if (v.fp16_acc32)
        put(g, k, (v.fp16_acc32 * ratio) / fp16, {
          source: rates.source(k),
          formula: int8Reason ?? say('formula.professionalFp16', ratio / fp16),
          inputs: ['fp16_acc32'],
        })
    }
  }
  const { fourGpuBf16, geforceRates } = nvidiaRules
  if (fitsCard(fourGpuBf16 as CardMatch, g) && v.fp16_acc32)
    put(g, 'bf16_acc32', v.fp16_acc32, {
      source: resolveSource(fourGpuBf16.source),
      formula: say('formula.fourGpuBf16'),
      inputs: ['fp16_acc32'],
    })
  if (dp4a)
    put(g, 'int8_dp4a', dp4a * v.fp32!, {
      source: sourceIn(family, 'dp4a'),
      formula: say('formula.dp4a'),
      inputs: ['fp32', 'cc'],
    })
  if (whole && fitsCard(geforceRates as CardMatch, g))
    for (const [k, ratio] of entriesOf(rates.dense))
      if (k !== 'int4') ofFp32(k, ratio, resolveSource(geforceRates.source))
}

/** INT4, FP6 and the sparse peaks, which follow from another peak of the card. */
function completeRelated(g: GPU, family: Capability) {
  const { values: v, id, name } = g
  const source = (k: keyof Capability['sources']) => sourceIn(family, k)
  if (v.int4_sparse && family.sources.int4)
    put(g, 'int4', v.int4_sparse / 2, {
      source: source('int4'),
      formula: say('formula.sparseInt4'),
      inputs: ['int4_sparse'],
    })
  if (v.int8 && ratesOf(g).dense.int4 && modelRules.rtx.test(name))
    put(g, 'int4', 2 * v.int8, {
      source: source('int4'),
      formula: say('formula.int4FromInt8'),
      inputs: ['int8'],
    })
  // Only infer 2:4 peaks for families with matching dense/sparse throughput tables.
  const unlisted = inGroup(g, 'restricted') || inGroup(g, 'server') || nvidiaRules.skipSparseIds.includes(id)
  if (family.sources.sparse && v.tensor && !unlisted)
    for (const [k, dense] of sparsePairs)
      if (v[dense])
        put(g, k, 2 * v[dense], {
          source: source('sparse'),
          formula: say('formula.sparse'),
          inputs: [dense, 'cc'],
        })
  // CUTLASS lists FP6 at the FP8 rate on GB20x dies.
  if (family.fp6OfFp4 && v.fp4_acc32)
    put(g, 'fp6_acc32', v.fp4_acc32 * family.fp6OfFp4, {
      source: source('fp6'),
      formula: say('formula.fp6'),
      inputs: ['fp4_acc32'],
    })
}
// Apply after all source overrides. Never replace an existing measurement or an explicit exclusion.
export function completeSpecs(g: GPU) {
  if (isModded(g) || g.form === Form.console || !isNvidia(g)) return g
  applyStage(g, 'priority')
  applyStage(g, 'reference')
  completeCache(g)
  applyStage(g, 'fallback')
  applyStage(g, 'final')
  completeMemoryRate(g)
  unitSpecs(g, 'missing', (k, n, formula, inputs, source) => put(g, k, n, { source, formula, inputs }))
  const family = capabilityOf(g)
  if (!g.values.fp32 || !family) return g
  completeDense(g, family)
  completeRelated(g, family)
  return g
}
