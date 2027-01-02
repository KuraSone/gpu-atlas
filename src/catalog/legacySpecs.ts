import { isModded } from './editions'
import { Status } from './status'
import { Form } from './forms'
import type { ByField, Field, Metric } from './fields'
import { at } from '../lib/at'
import { say } from '../i18n/messages'
import { fitsCard, ruleReason, ruleRows, type CardMatch, type CardRule } from './cardRules'
import { inGroup } from './modelPatterns'
import rules from '../../data/catalog/legacy.json'
import { chips } from './chipSpecs'
import { resolveSource } from './links'
import { inputSources, writeSpec, Policy } from './specWriter'
import type { GPU } from './data'

// Kepler, Fermi and Tesla. Tesla and Fermi run their shaders on a clock of their own.
type Peak = { clock: Metric; perClock: number; fallbackClock?: Metric; noL2?: boolean; formula: string }
type Rate = CardMatch & { divisor?: number; source?: string; reason?: string }
const peaks = rules.peaks as Record<string, Peak>
const rates = ruleRows<Rate>(rules.fp64)
const configurations = ruleRows<CardRule>(rules.configurations)
const findings = ruleRows<CardRule>(rules.findings)
const reasons: ByField<string> & typeof rules.reasons = rules.reasons
const checkedText = rules.checked as Record<string, string>
const { partition } = rules
const fixedClock = (g: GPU) => rules.noBoost.find((row) => row.productIds.includes(g.id))

// L2 is tied to the memory controllers, so a narrower bus carries less of it.
function partitionedCache(g: GPU) {
  const bus = g.values.bus_bits
  if (!bus || !partition.architectures.includes(g.arch) || partition.excludedIds.includes(g.id))
    return undefined
  const entries = g.codenames.map((code) => {
    const cache = chips[code]?.cache
    if (!cache || bus > cache.busBits) return undefined
    if (bus < cache.busBits && partition.chips.includes(code)) return undefined
    return { l2: (cache.l2 * bus) / cache.busBits, source: cache.source, full: bus === cache.busBits }
  })
  const first = entries[0]
  if (!first || entries.some((entry) => entry?.l2 !== first.l2)) return undefined
  // completeSpecs covers a single chip on its full bus.
  if (entries.length === 1 && first.full) return undefined
  return {
    value: first.l2,
    sources: [resolveSource(partition.source), ...entries.map((entry) => entry!.source)],
  }
}

export const isLegacy = (g: Pick<GPU, 'arch'>) => Object.hasOwn(peaks, g.arch)
const splitClock = (g: Pick<GPU, 'arch'>) => peaks[g.arch]?.clock === 'shader_mhz'

const doubleRate = (g: GPU) => rates.find((row) => fitsCard(row, g))

export function legacySpecs(g: GPU) {
  if (!isLegacy(g) || isModded(g)) return g
  const { values: v, arch } = g
  const na = (k: Field, source: string) => {
    if (v[k] == null)
      writeSpec(
        g,
        k,
        { value: null, status: Status.not_applicable, sources: [resolveSource(source)] },
        Policy.override,
      )
  }
  if (splitClock(g)) na('boost_mhz', rules.boostSource)
  else na('shader_mhz', rules.boostSource)
  const fixed = fixedClock(g)
  if (fixed) na('boost_mhz', fixed.source)
  const cache = partitionedCache(g)
  if (cache)
    writeSpec(g, 'l2', {
      value: cache.value,
      status: Status.derived,
      sources: [...new Set([...cache.sources, ...inputSources(g, ['bus_bits'])])],
      formula: partition.formula,
    })
  const peak = at(peaks, arch)
  if (peak.noL2) na('l2', rules.noL2Source)
  const clock = v[peak.clock] ? peak.clock : peak.fallbackClock
  if (v.cuda_cores && clock && v[clock])
    writeSpec(g, 'fp32', {
      value: +((v.cuda_cores * v[clock]! * peak.perClock) / 1e6).toPrecision(4),
      status: Status.derived,
      sources: inputSources(g, ['cuda_cores', clock]),
      formula: clock === peak.clock ? peak.formula : rules.baseFormula,
    })
  if (rules.noFp64.capabilities.includes(g.attrs?.cc ?? '')) na('fp64', rules.noFp64.source)
  const rate = doubleRate(g)
  if (v.fp32 && rate?.divisor)
    writeSpec(g, 'fp64', {
      value: +(v.fp32 / rate.divisor).toPrecision(4),
      status: Status.derived,
      sources: inputSources(g, ['fp32'], resolveSource(rate.source ?? '')),
      formula: say('formula.fp64Ratio', rate.divisor),
    })
  return g
}

// Why a field cannot apply to these architectures, or why the shader clock cannot apply to later ones.
export function legacyIrrelevant(g: GPU, k: Field) {
  if (k === 'shader_mhz') return splitClock(g) ? '' : reasons.shader_mhz
  if (!isLegacy(g)) return ''
  if (k === 'msrp' && inGroup(g, 'oem')) return reasons.oemPrice
  if (k === 'boost_mhz' && !splitClock(g))
    return g.state[k] === Status.not_applicable
      ? (rules.reasons as Record<string, string>)[fixedClock(g)?.reason ?? 'noBoost']
      : ''
  return k === 'nvlink' || g.state[k] === Status.not_applicable ? (reasons[k] ?? '') : ''
}

export function legacyChecked(g: GPU) {
  if (g.category !== 'consumer') return checkedText[g.category]
  return g.form === Form.laptop ? checkedText.laptop : checkedText[g.arch]
}

// Findings that replace the generic text for a missing or third-party value.
export function legacyFinding(g: GPU, k: Field) {
  const reason = ruleReason(configurations, g, k)
  if (reason) return reason
  if (g.values[k] != null || g.attrs?.[k] != null) return ''
  if (k === 'fp64') return doubleRate(g)?.reason ?? ''
  if (k === 'boost_mhz')
    return rules.mobileBoostIds.includes(g.id) ? rules.gaps.mobileBoost : rules.gaps.boost_mhz
  if (k === 'die' || k === 'transistors') return ruleReason(findings, g, k)
  if (k === 'l2') {
    if (!g.values.bus_bits) return rules.gaps.l2NoBus
    if (g.codenames.length > 1) return rules.gaps.l2Multiple
    return chips[g.codenames[0] ?? '']?.cache ? rules.gaps.l2 : rules.gaps.l2Chip
  }
  return ''
}
