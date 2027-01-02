import { Status } from './status'
import { fitsCard, type CardMatch } from './cardRules'
import type { Field } from './fields'
import type { GPU } from './data'
import { inputSources, writeSpec } from './specWriter'

/** A figure that is the product of others and a factor. Rules run in order, so one can build on an earlier one. */
export type DeriveRule = CardMatch & {
  to: Field
  inputs: Field[]
  factor: number
  sources?: string[]
  formula: string
}

/** Fills a gap with a calculated value. Listed values are never replaced. */
export function fillDerived(
  g: GPU,
  { to, inputs, formula, sources = [] }: Omit<DeriveRule, 'factor'>,
  value: number,
  digits: number,
) {
  if (!Number.isFinite(value) || value <= 0) return
  writeSpec(g, to, {
    value: +value.toFixed(digits),
    status: Status.derived,
    sources: [...sources, ...inputSources(g, inputs)],
    formula,
  })
}

export function applyDeriveRules(g: GPU, rules: DeriveRule[], digits: number) {
  for (const rule of rules) {
    const values = rule.inputs.map((k) => g.values[k])
    if (!fitsCard(rule, g) || values.some((value) => value == null)) continue
    fillDerived(
      g,
      rule,
      values.reduce<number>((n, value) => n * value!, rule.factor),
      digits,
    )
  }
}

/** The data rate of a memory pin follows from the bandwidth and the bus width. */
export function deriveMemoryRate(g: GPU, formula: string, digits: number) {
  const { bandwidth_GBps: bandwidth, bus_bits: bits } = g.values
  if (!bandwidth || !bits) return
  const inputs: Field[] = ['bandwidth_GBps', 'bus_bits']
  fillDerived(g, { to: 'mem_rate', inputs, formula }, (bandwidth * 8) / bits, digits)
}
