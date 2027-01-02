import { Status } from './status'
import { entriesOf, keysOf } from '../lib/keys'
import type { ByField, Field, Metric } from './fields'
import { at } from '../lib/at'
import { say } from '../i18n/messages'
import rules from '../../data/catalog/nvidia.json'
import computeCapabilities from '../../data/catalog/computeCapabilities.json'
import { architecture, type RateClass } from './architectures'
import type { CardMatch } from './cardRules'
import type { GPU } from './data'
import { resolveSource } from './links'
import { canInheritTensor } from './tensorSupport'

export { rules as nvidiaRules }

/** Units per SM and rates that NVIDIA's documents give for a CUDA compute capability. */
export type Capability = {
  cores: number
  fp64?: number
  tensor?: number
  rt: boolean
  /** Cards that run at the rates of their class in architectures.json without listing them. */
  rated?: CardMatch
  int8Reason?: string
  dp4a?: number
  fp6OfFp4?: number
  /** Links. `paper` is the document that an official figure may be calculated from. */
  sources: { sm: string } & Partial<
    Record<'tensor' | 'rt' | 'fp64' | 'sparse' | 'dp4a' | 'fp6' | 'int4' | 'paper', string>
  >
}
const capabilities = computeCapabilities as Record<string, Capability>
export const capabilityOf = (g: GPU) => capabilities[g.attrs?.cc ?? '']

// Sparse peaks are twice the dense ones.
export const sparsePairs = entriesOf(rules.sparse) as [Metric, Metric][]
export const densePeaks = sparsePairs.map(([, dense]) => dense)
const denseOf = rules.sparse as ByField<Metric>
export const rateClass = (g: Pick<GPU, 'category'>): RateClass =>
  g.category === 'consumer' ? 'consumer' : 'professional'

/** How many times FP32 each tensor peak of a generation is, on GeForce or on professional cards. */
export function ratesOf(g: Pick<GPU, 'arch' | 'category'>) {
  const { ratios, ratioSource, aiTops } = architecture(g.arch)
  const own = rateClass(g)
  const dense = ratios?.[own] ?? ({} as ByField<number>)
  const source = ratioSource?.[own]
  return {
    dense,
    ratio: (k: Field) => dense[k] ?? 2 * at(dense, at(denseOf, k)),
    /** Every peak with a known ratio, sparse ones included. */
    peaks: [...keysOf(dense), ...sparsePairs.flatMap(([k, from]) => (dense[from] ? [k] : []))],
    source: (k: Field) => resolveSource(source?.[k] ?? source?.default ?? ''),
    /** The peak that the vendor advertises as AI TOPS. */
    aiTops: aiTops?.[own],
  }
}

type Put = (k: Field, value: number, formula: string, inputs: Field[], source?: string) => void
/**
 * Units and FP64 that follow from the compute capability. The first pass calculates them from listed figures
 * alone and may replace other sources. The second one fills what is still missing.
 */
export function unitSpecs(g: GPU, pass: 'listed' | 'missing', put: Put) {
  const family = capabilityOf(g)
  const listed = pass === 'listed'
  if (!family || (listed && !family.sources.paper)) return
  const { values: v, state } = g
  const { cores, tensor, rt, fp64 } = family
  const source = (k: keyof Capability['sources']) =>
    resolveSource(at(family.sources as Record<string, string>, listed ? 'paper' : k))
  const cc = at(g.attrs!, 'cc')
  if (v.cuda_cores && v.cuda_cores % cores === 0)
    put(
      'sm',
      v.cuda_cores / cores,
      listed ? say('formula.officialSm', cores) : say('formula.sm', cores, cc),
      ['cuda_cores', 'cc'],
      source('sm'),
    )
  const inputs: Field[] = listed ? ['sm'] : ['sm', 'cc']
  // A chip without tensor cores can share its compute capability with one that has them.
  const whole = v.sm && (listed || v.sm * cores === v.cuda_cores)
  const units = whole && state.tensor !== Status.not_applicable && canInheritTensor(g)
  if (tensor && units)
    put(
      'tensor',
      v.sm! * tensor,
      say(listed ? 'formula.officialTensor' : 'formula.tensor', tensor),
      inputs,
      source('tensor'),
    )
  if (rt && units) put('rt', v.sm!, say(listed ? 'formula.officialRt' : 'formula.rt'), inputs, source('rt'))
  if (fp64 && v.fp32)
    put(
      'fp64',
      v.fp32 / fp64,
      listed ? say('formula.officialFp64', fp64) : say('formula.fp64', cc, fp64),
      ['fp32', 'cc'],
      source('fp64'),
    )
}
