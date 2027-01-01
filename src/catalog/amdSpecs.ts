import rules from '../../data/catalog/amd.json'
import type { GPU } from './data'
import { applyDeriveRules, deriveMemoryRate, fillDerived } from './deriveRules'
import { vendorOf } from './vendors'

// Fill gaps from AMD's own figures.
export function amdSpecs(g: GPU) {
  if (g.form === 'console' || vendorOf(g) !== 'amd') return g
  applyDeriveRules(g, rules.derive, 4)
  // Boards with two GPUs list total bandwidth beside the bus width of one GPU.
  if (g.form === 'multi') return g
  const { bandwidth_GBps: bandwidth, mem_rate: rate, bus_bits: bits } = g.values
  if (!g.mem.includes('HBM') && bits == null && bandwidth && rate) {
    const inputs = ['bandwidth_GBps', 'mem_rate']
    fillDerived(g, { to: 'bus_bits', inputs, formula: rules.busWidth }, (bandwidth * 8) / rate, 4)
  } else deriveMemoryRate(g, rules.memRate, 4)
  return g
}
