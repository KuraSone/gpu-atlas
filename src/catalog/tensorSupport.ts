import data from '../../data/catalog/tensor.json'
import { architecture } from './architectures'
import type { GPU } from './data'

type Card = Pick<GPU, 'id' | 'arch'>
export function lacksTensor(g: Card) {
  return !!architecture(g.arch).lacks?.includes('tensor') || data.unsupportedIds.includes(g.id)
}

// Unverified models must not inherit the capabilities of the full chip.
export function canInheritTensor(g: Card) {
  return !lacksTensor(g) && !data.uncertainIds.includes(g.id)
}
