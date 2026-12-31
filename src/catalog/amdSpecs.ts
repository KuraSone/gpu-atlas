import rules from '../../data/catalog/amd.json'
import { writeSpec, inputSources } from './specWriter'
import { vendorOf } from './vendors'
import type { GPU } from './data'

const { derive } = rules

// Fill gaps from AMD's own figures. Listed values are never replaced.
export function amdSpecs(g: GPU) {
  if (g.form === 'console' || vendorOf(g) !== 'amd') return g
  const { values: v } = g
  function put(k: string, n: number, inputs: string[], formula: string, source?: string) {
    if (!Number.isFinite(n) || n <= 0 || inputs.some((key) => g.state[key] === 'derived')) return
    writeSpec(g, k, {
      value: +n.toFixed(4),
      status: 'derived',
      sources: inputSources(g, inputs, source),
      formula,
    })
  }
  for (const { architectures, excludeChips, divisor, source, formula } of derive.fp64) {
    if (!architectures.includes(g.arch) || g.codenames.some((code) => excludeChips.includes(code))) continue
    if (v.fp32) put('fp64', v.fp32 / divisor, ['fp32'], formula, source)
  }
  for (const { architectures, from, to, factor, source, formula } of derive.ratios) {
    if (architectures.includes(g.arch) && v[from]) put(to, v[from] * factor, [from], formula, source)
  }
  // Boards with two GPUs list total bandwidth beside the bus width of one GPU.
  if (g.form !== 'multi') {
    const hbm = g.mem.includes('HBM')
    if (!hbm && v.bus_bits == null && v.bandwidth_GBps && v.mem_rate)
      put('bus_bits', (v.bandwidth_GBps * 8) / v.mem_rate, ['bandwidth_GBps', 'mem_rate'], derive.busWidth)
    else if (v.bandwidth_GBps && v.bus_bits)
      put('mem_rate', (v.bandwidth_GBps * 8) / v.bus_bits, ['bandwidth_GBps', 'bus_bits'], derive.memRate)
  }
  return g
}
