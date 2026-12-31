import { at } from '../lib/at'
import { say } from '../i18n/messages'
import { inGroup } from './modelPatterns'
import rules from '../../data/catalog/legacy.json'
import { chips } from './chipSpecs'
import { inputSources, writeSpec } from './specWriter'
import type { GPU } from './data'

// Kepler, Fermi and Tesla. Tesla and Fermi run their shaders on a clock of their own.
type Peak = { clock: string; perClock: number; fallbackClock?: string; noL2?: boolean; formula: string }
type Rate = {
  chips: string[]
  category?: string
  form?: string
  productIds?: string[]
  divisor?: number
  source?: string
  reason?: string
}
const peaks: Record<string, Peak> = rules.peaks
const rates: Rate[] = rules.fp64
const reasons: Record<string, string> = rules.reasons
const checkedText = rules.checked as Record<string, string>
const { partition, configurations } = rules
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
  return { value: first.l2, sources: [partition.source, ...entries.map((entry) => entry!.source)] }
}

export const isLegacy = (g: Pick<GPU, 'arch'>) => Object.hasOwn(peaks, g.arch)
const splitClock = (g: Pick<GPU, 'arch'>) => peaks[g.arch]?.clock === 'shader_mhz'

function doubleRate(g: GPU) {
  return rates.find(
    (row) =>
      g.codenames.every((code) => row.chips.includes(code)) &&
      (!row.category || row.category === g.category) &&
      (!row.form || row.form === g.form) &&
      (!row.productIds || row.productIds.includes(g.id)),
  )
}

export function legacySpecs(g: GPU) {
  if (!isLegacy(g) || g.modded) return g
  const { values: v, arch } = g
  const na = (k: string, source: string) => {
    if (v[k] == null)
      writeSpec(g, k, { value: null, status: 'not_applicable', sources: [source] }, 'override')
  }
  if (splitClock(g)) na('boost_mhz', rules.boostSource)
  else na('shader_mhz', rules.boostSource)
  const fixed = fixedClock(g)
  if (fixed) na('boost_mhz', fixed.source)
  const cache = partitionedCache(g)
  if (cache)
    writeSpec(g, 'l2', {
      value: cache.value,
      status: 'derived',
      sources: [...new Set([...cache.sources, ...inputSources(g, ['bus_bits'])])],
      formula: partition.formula,
    })
  const peak = at(peaks, arch)
  if (peak.noL2) na('l2', rules.noL2Source)
  const clock = v[peak.clock] ? peak.clock : (peak.fallbackClock ?? '')
  if (v.cuda_cores && clock && v[clock])
    writeSpec(g, 'fp32', {
      value: +((v.cuda_cores * v[clock]! * peak.perClock) / 1e6).toPrecision(4),
      status: 'derived',
      sources: inputSources(g, ['cuda_cores', clock]),
      formula: clock === peak.clock ? peak.formula : rules.baseFormula,
    })
  if (rules.noFp64.capabilities.includes(g.attrs?.cc ?? '')) na('fp64', rules.noFp64.source)
  const rate = doubleRate(g)
  if (v.fp32 && rate?.divisor)
    writeSpec(g, 'fp64', {
      value: +(v.fp32 / rate.divisor).toPrecision(4),
      status: 'derived',
      sources: inputSources(g, ['fp32'], rate.source),
      formula: say('formula.fp64Ratio', rate.divisor),
    })
  return g
}

// Why a field cannot apply to these architectures, or why the shader clock cannot apply to later ones.
export function legacyIrrelevant(g: GPU, k: string) {
  if (k === 'shader_mhz') return splitClock(g) ? '' : reasons.shader_mhz
  if (!isLegacy(g)) return ''
  if (k === 'msrp' && inGroup(g, 'oem')) return reasons.oemPrice
  if (k === 'boost_mhz' && !splitClock(g))
    return g.state[k] === 'not_applicable' ? reasons[fixedClock(g)?.reason ?? 'noBoost'] : ''
  return k === 'nvlink' || g.state[k] === 'not_applicable' ? (reasons[k] ?? '') : ''
}

export function legacyChecked(g: GPU) {
  if (g.category !== 'consumer') return checkedText[g.category]
  return g.form === 'laptop' ? checkedText.laptop : checkedText[g.arch]
}

// Findings that replace the generic text for a missing or third-party value.
export function legacyFinding(g: GPU, k: string) {
  const entry = configurations.find((row) => row.productIds.includes(g.id) && row.fields.includes(k))
  if (entry) return entry.reason
  if (g.values[k] != null || g.attrs?.[k] != null) return ''
  if (k === 'fp64') return doubleRate(g)?.reason ?? ''
  if (k === 'boost_mhz')
    return rules.mobileBoostIds.includes(g.id) ? rules.gaps.mobileBoost : rules.gaps.boost_mhz
  if (k === 'die' || k === 'transistors')
    return (
      rules.findings.find((row) => row.field === k && g.codenames.some((c) => row.chips.includes(c)))
        ?.reason ?? ''
    )
  if (k === 'l2') {
    if (!g.values.bus_bits) return rules.gaps.l2NoBus
    if (g.codenames.length > 1) return rules.gaps.l2Multiple
    return chips[g.codenames[0] ?? '']?.cache ? rules.gaps.l2 : rules.gaps.l2Chip
  }
  return ''
}
