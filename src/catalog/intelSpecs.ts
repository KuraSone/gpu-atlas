import rules from '../../data/catalog/intel.json'
import type { GPU } from './data'
import { applyDeriveRules, deriveMemoryRate, type DeriveRule } from './deriveRules'
import { vendorOf } from './vendors'

// Fill gaps from engine counts, clocks and Intel's per-clock rates.
export function intelSpecs(g: GPU) {
  if (vendorOf(g) !== 'intel') return g
  applyDeriveRules(g, rules.derive as DeriveRule[], 3)
  deriveMemoryRate(g, rules.memRate, 3)
  return g
}
