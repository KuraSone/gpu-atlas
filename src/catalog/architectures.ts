import type { ByField, Category, Metric } from './fields'
import data from '../../data/catalog/architectures.json'
import type { capabilities } from '../../data/catalog/audit.json'
import type { ChipField } from './chipSpecs'
import { keysOf } from '../lib/keys'
import type { Vendor } from './vendors'

/** GeForce runs formats that accumulate in FP32 at half the rate of professional cards. */
export type RateClass = 'consumer' | 'professional'
type Sources = { default: string } & ByField<string>
export type Architecture = {
  vendor: Vendor
  /** What the hardware does without, by the names in audit.json. */
  lacks?: (keyof typeof capabilities)[]
  defaults?: Partial<Record<'cc' | 'tensor_gen', ChipField<string>>>
  /** Dense tensor peaks as multiples of FP32. */
  ratios?: Record<RateClass, ByField<number>>
  /** Links for the ratios, by field. */
  ratioSource?: Record<RateClass, Sources>
  /** The peak that AI TOPS counts, with its link. */
  aiTops?: Record<RateClass, { field: Metric; source: string }>
  sameClock?: boolean
  /** Links for the peaks of modified cards, by category. */
  modifiedSource?: { default: string } & Partial<Record<Category, string>>
  modifiedSparse?: boolean
  modifiedFP64?: number
}

export type Arch = keyof typeof data
const registry = data as Record<Arch, Architecture>
export const architectures = keysOf(registry)
export const architecture = (name: Arch) => registry[name]
export const vendorOfArch = (name: Arch) => registry[name].vendor
