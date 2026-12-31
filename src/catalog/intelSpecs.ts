import rules from '../../data/catalog/intel.json'
import { writeSpec, inputSources } from './specWriter'
import { vendorOf } from './vendors'
import type { GPU } from './data'

// Fill gaps from engine counts, clocks and Intel's per-clock rates. Listed values are never replaced.
// Rules run in order, so a later rule can build on an earlier result.
export function intelSpecs(g: GPU) {
  if (vendorOf(g) !== 'intel') return g
  const { values: v } = g
  function put(k: string, n: number, inputs: string[], formula: string, sources: string[] = []) {
    writeSpec(g, k, {
      value: +n.toFixed(3),
      status: 'derived',
      sources: [...inputSources(g, inputs), ...sources],
      formula,
    })
  }
  for (const { architectures, to, inputs, factor, sources, formula } of rules.derive) {
    if (!architectures.includes(g.arch) || inputs.some((k) => v[k] == null)) continue
    put(
      to,
      inputs.reduce((n, k) => n * v[k]!, factor),
      inputs,
      formula,
      sources,
    )
  }
  if (v.bandwidth_GBps && v.bus_bits)
    put('mem_rate', (v.bandwidth_GBps * 8) / v.bus_bits, ['bandwidth_GBps', 'bus_bits'], rules.memRate)
  return g
}
