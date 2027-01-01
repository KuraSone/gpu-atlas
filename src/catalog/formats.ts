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
const metrics: Record<string, { input: string; sparsity: string; operands?: string }> = config.metrics
const units: Record<string, Record<Unit, string>> = config.units
// Some architectures name their units apart from the rest of the vendor.
const architectureUnits: Record<string, Record<Unit, string>> = config.architectureUnits
export const accumulation = config.accumulation as Rule[]
export const formatMetrics = Object.keys(metrics)

const matches = (rule: Rule, vendor: Vendor, arch: string, k: string) =>
  rule.vendor === vendor &&
  rule.fields.includes(k) &&
  (!rule.architectures || rule.architectures.includes(arch))

function ruleOf(g: { arch: string }, k: string) {
  const vendor = vendorOf(g)
  const [rule, ...others] = accumulation.filter((rule) => matches(rule, vendor, g.arch, k))
  if (!rule || others.length) throw Error(`${rule ? others.length + 1 : 0} 条累加规则对应 ${g.arch} ${k}`)
  return rule
}

/** What a column of figures counts, over all of its cards. `open` tells that some vendors leave it out. */
export function countedIn(cards: { arch: string; values: Record<string, number | null> }[], k: string) {
  const metric = metrics[k]
  const listed = new Map(cards.filter((g) => g.values[k] != null).map((g) => [g.arch, g]))
  if (!metric || !listed.size) return undefined
  const rules = [...listed.values()].map((g) => ruleOf(g, k))
  const vector = rules.some((rule) => rule.unit === 'vector')
  // Vector units add up in the format they read, so only the unit is worth telling.
  const accumulators = new Set(rules.map((rule) => rule.accumulator))
  const undisclosed = accumulators.delete(null)
  const open = vector ? rules.some((rule) => !rule.unit) : undisclosed
  return { ...metric, vector, accumulators: [...accumulators], open }
}

/** What a figure counts: its input, how it adds up, whether it is sparse, and which part of the chip does it. */
export function formatOf(g: { arch: string }, k: string) {
  const metric = metrics[k]
  if (!metric) return undefined
  const { unit, accumulator, sources, reason } = ruleOf(g, k)
  return {
    ...metric,
    accumulator,
    unit: unit && (architectureUnits[g.arch] ?? units[vendorOf(g)]!)[unit],
    sources,
    reason,
  }
}

type Encoding = {
  vendor: string
  architectures?: string[]
  fields: string[]
  encodings: string[]
  sources: string[]
  reason?: string
}
const encodings = config.encodings as Encoding[]
/** What each encoding is, in a few words. */
export const encodingInfo: Record<string, { text: string; sources: string[] }> = config.encodingInfo

/** Which formats the two inputs of a low precision figure are in, as W8A8 names weights and activations. */
export function encodingOf(g: { arch: string }, k: string) {
  const { input, operands } = metrics[k] ?? {}
  const vendor = vendorOf(g)
  const [rule, ...others] = encodings.filter(
    (rule) =>
      rule.vendor === vendor &&
      rule.fields.includes(k) &&
      (!rule.architectures || rule.architectures.includes(g.arch)),
  )
  if (others.length) throw Error(`${others.length + 1} 条编码规则对应 ${g.arch} ${k}`)
  return {
    input,
    operands,
    encodings: rule?.encodings ?? [],
    sources: rule?.sources ?? [],
    reason: rule?.reason,
  }
}
