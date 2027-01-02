import type { Arch } from './architectures'
import type { ByField, Field } from './fields'
import config from '../../data/catalog/formats.json'
import { aboutField, fitsCard, type CardMatch } from './cardRules'

type Unit = 'vector' | 'matrix'
type Rule = CardMatch & {
  fields: string[]
  unit: Unit | null
  accumulator: string | null
  sources: string[]
  reason?: string
}
const metrics: ByField<{ input: string; sparsity: string }> = config.metrics
export const accumulation = config.accumulation as Rule[]

function ruleOf(g: { arch: Arch }, k: Field) {
  const [rule, ...others] = accumulation.filter((rule) => aboutField(rule, k) && fitsCard(rule, g))
  if (!rule || others.length) throw Error(`${rule ? others.length + 1 : 0} 条累加规则对应 ${g.arch} ${k}`)
  return rule
}

/** What a column of figures counts, over all of its cards. What a vendor leaves open is not told. */
export function countedIn(cards: { arch: Arch; values: ByField<number | null> }[], k: Field) {
  const metric = metrics[k]
  const listed = new Map(cards.filter((g) => g.values[k] != null).map((g) => [g.arch, g]))
  if (!metric || !listed.size) return undefined
  const rules = [...listed.values()].map((g) => ruleOf(g, k))
  const vector = rules.some((rule) => rule.unit === 'vector')
  // Vector units add up in the format they read, so only the unit is worth telling.
  const accumulators = new Set(rules.flatMap((rule) => rule.accumulator ?? []))
  return { ...metric, vector, accumulators: [...accumulators] }
}

/** The figures of a card by the format their products are added up in, which is empty where the vendor leaves it open. */
export function accumulatorsOf(g: { arch: Arch; values: ByField<number | null> }, keys: Field[]) {
  const counted = new Map<string, Field[]>()
  for (const k of keys) {
    if (!metrics[k] || g.values[k] == null) continue
    const format = ruleOf(g, k).accumulator ?? ''
    counted.set(format, [...(counted.get(format) ?? []), k])
  }
  return [...counted]
}

type Encoding = CardMatch & { fields: string[]; encodings: string[] }
const encodings = config.encodings as Encoding[]

/** The encodings the vendor names for a low precision figure. */
export function encodingsOf(g: { arch: Arch }, k: Field) {
  const [rule, ...others] = encodings.filter((rule) => aboutField(rule, k) && fitsCard(rule, g))
  if (others.length) throw Error(`${others.length + 1} 条编码规则对应 ${g.arch} ${k}`)
  return rule?.encodings ?? []
}
