import data from '../../data/catalog/architectures.json'
import type { ChipField } from './chipSpecs'
import type { Vendor } from './vendors'

export type Architecture = {
  vendor: Vendor
  defaults?: Partial<Record<'cc' | 'tensor_gen', ChipField<string>>>
  ratios?: Record<string, number>
  sameClock?: boolean
  modifiedSparse?: boolean
  modifiedFP64?: number
}

const registry = data as Record<string, Architecture>
export const architectures = Object.keys(registry)
export function architecture(name: string) {
  if (!Object.hasOwn(registry, name)) throw Error('未登记架构 ' + name)
  return registry[name]
}
