import config from '../../data/catalog/formats.json'
import { vendorOf, type Vendor } from './vendors'

type Unit = 'vector' | 'matrix'
type Rule = {
  vendor: string
  architectures?: string[]
  fields: string[]
  unit: Unit | null
  accumulator: string | null
  sources: string[]
  reason?: string
}
const metrics: Record<string, { input: string; sparsity: string }> = config.metrics
const units: Record<string, Record<Unit, string>> = config.units
// Some architectures name their units apart from the rest of the vendor.
const architectureUnits: Record<string, Record<Unit, string>> = config.architectureUnits
export const accumulation = config.accumulation as Rule[]
export const formatMetrics = Object.keys(metrics)

const matches = (rule: Rule, vendor: Vendor, arch: string, k: string) =>
  rule.vendor === vendor &&
  rule.fields.includes(k) &&
  (!rule.architectures || rule.architectures.includes(arch))

/** What a column of figures counts, over all of its cards. `open` tells that some vendors leave the accumulator out. */
export function countedIn(cards: { arch: string; values: Record<string, number | null> }[], k: string) {
  const metric = metrics[k]
  const listed = new Map(cards.filter((g) => g.values[k] != null).map((g) => [g.arch, g]))
  if (!metric || !listed.size) return undefined
  const accumulators = new Set([...listed.values()].map((g) => formatOf(g, k)!.accumulator))
  const open = accumulators.delete(null)
  return { ...metric, accumulators: [...accumulators], open }
}

/** What a figure counts: its input, how it adds up, whether it is sparse, and which part of the chip does it. */
export function formatOf(g: { arch: string }, k: string) {
  const metric = metrics[k]
  if (!metric) return undefined
  const vendor = vendorOf(g)
  const rules = accumulation.filter((rule) => matches(rule, vendor, g.arch, k))
  if (rules.length !== 1) throw Error(`${rules.length} 条累加规则对应 ${g.arch} ${k}`)
  const [{ unit, accumulator, sources, reason }] = rules as [Rule]
  return {
    ...metric,
    accumulator,
    unit: unit && (architectureUnits[g.arch] ?? units[vendor]!)[unit],
    sources,
    reason,
  }
}
