import data from '../../data/catalog/architectures.json'
import type { capabilities } from '../../data/catalog/audit.json'
import type { ChipField } from './chipSpecs'
import type { Vendor } from './vendors'

/** GeForce runs formats that accumulate in FP32 at half the rate of professional cards. */
export type RateClass = 'consumer' | 'professional'
type Sources = { default: string } & Partial<Record<string, string>>
export type Architecture = {
  vendor: Vendor
  /** What the hardware does without, by the names in audit.json. */
  lacks?: (keyof typeof capabilities)[]
  defaults?: Partial<Record<'cc' | 'tensor_gen', ChipField<string>>>
  /** Dense tensor peaks as multiples of FP32. */
  ratios?: Record<RateClass, Record<string, number>>
  /** Links for the ratios, by field. */
  ratioSource?: Record<RateClass, Sources>
  /** The peak that AI TOPS counts, with its link. */
  aiTops?: Record<RateClass, { field: string; source: string }>
  sameClock?: boolean
  /** Links for the peaks of modified cards, by category. */
  modifiedSource?: Sources
  modifiedSparse?: boolean
  modifiedFP64?: number
}

const registry = data as Record<string, Architecture>
export const architectures = Object.keys(registry)
export function architecture(name: string) {
  const entry = Object.hasOwn(registry, name) ? registry[name] : undefined
  if (!entry) throw Error('未登记架构 ' + name)
  return entry
}
