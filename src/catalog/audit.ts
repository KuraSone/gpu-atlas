import { isModded, unlockedFrom } from './editions'
import { Status } from './status'
import { Form } from './forms'
import type { ByField, Field } from './fields'
import { say } from '../i18n/messages'
import { architecture } from './architectures'
import { ruleReason, ruleRows, type CardRule } from './cardRules'
import { inGroup } from './modelPatterns'
import text from '../../data/catalog/audit.json'
import { chips } from './chipSpecs'
import { isUnlockedPeak } from './derivedPeaks'
import type { GPU } from './data'
import {
  handheldGap,
  handheldReference,
  handheldSource,
  handheldUnsupported,
  isIntegrated,
} from './handhelds'
import { legacyFinding, legacyIrrelevant } from './legacySpecs'
import { lacksTensor } from './tensorSupport'
import { officialGap } from './officialGaps'
import { measuredGap, measuredReason } from './measuredSpecs'
import { vendorGap, vendorMirror, vendorSource, vendorUnsupported } from './vendorRules'
import { fieldOwner, isNvidia, publishes, vendorLabels, vendorOf } from './vendors'
import { classifySource, isPartner } from './sourceCategories'

/** What the review of a field found. The labels are in audit.json. */
export type Kind = keyof typeof text.kinds
const coreFields: Field[] = ['process', 'transistors', 'die']
const scope: ByField<string> = text.scope
const disputed: Record<string, string> = text.disputed
const capabilities = text.capabilities as Record<keyof typeof text.capabilities, CardRule[]>
const unsupportedRules = ruleRows<CardRule>(text.unsupported)
const exceptions = ruleRows<CardRule>(text.exceptions)
const references = ruleRows<CardRule>(text.references)
// Cards on an architecture with tensor cores can still go without them.
function lacking(g: GPU) {
  const { lacks = [] } = architecture(g.arch)
  const missing = lacksTensor(g) ? new Set(['tensor', ...lacks]) : new Set<string>(lacks)
  return Object.entries(capabilities).flatMap(([name, rows]) => (missing.has(name) ? rows : []))
}
function irrelevant(g: GPU, k: Field) {
  if (g.form === Form.console) {
    if (k === 'nvlink') return say('audit.consoleNoLink')
    if (k === 'pcie' || k === 'lanes') return say('audit.consoleNoPcie')
    if (k === 'system_power') return say('shared.entry-covers-graphics-card-or')
    if (vendorOf(g) === 'amd') {
      if (k === 'base_mhz' || k === 'game_mhz') return say('audit.consoleClock')
      if (k === 'infinity_cache') return say('audit.consoleNoCache')
    }
  }
  const vendor = vendorOf(g)
  const owner = fieldOwner(k)
  if (owner && owner !== vendor) return say('audit.vendorOnly', vendorLabels[owner])
  if (isIntegrated(g)) return handheldUnsupported(g, k) || vendorUnsupported(g, k)
  if (vendor !== 'nvidia') {
    if (k === 'system_power') return say('shared.entry-covers-graphics-card-or')
    if (k === 'msrp' && g.form === Form.laptop) return say('audit.laptopPrice')
    return vendorUnsupported(g, k)
  }
  const legacy = legacyIrrelevant(g, k)
  if (legacy) return legacy
  if (k === 'nvlink' && g.state[k] === Status.not_applicable) return say('audit.noLink')
  // Grace superchips without a listed GPU host interface reach the CPU over NVLink-C2C.
  if (g.form === Form.superchip && (k === 'pcie' || k === 'lanes')) return say('audit.graceNoPcie')
  const unsupported = ruleReason([...lacking(g), ...unsupportedRules], g, k)
  if (unsupported) return unsupported
  if (k === 'system_power' && g.form !== Form.superchip) return say('shared.entry-covers-graphics-card-or')
  if (k === 'power_w' && g.form === Form.superchip)
    return say('audit.superchipPower', g.attrs?.system_power ?? '整模组功耗')
  if (k === 'msrp' && g.form === Form.laptop) return say('audit.laptopPrice')
  const chip = chips[g.codenames[0] ?? '']
  if (k === 'int8_dp4a' && chip?.noDP4A) return say('audit.gp100')
  if (k === 'rt' && chip?.noRT) return say('audit.noRT')
  if (g.state[k] === Status.not_applicable) return say('audit.notApplicable')
  return ''
}
// List the figure of every die used under one model name.
function dieList(g: GPU, k: Field) {
  const row = (c: string) => {
    const value = chips[c]?.[k as 'process' | 'die' | 'transistors']?.value
    return value == null ? '' : c + ' ' + value + (k === 'die' ? ' mm²' : k === 'transistors' ? ' B' : '')
  }
  const rows = g.codenames.map(row).filter(Boolean)
  return rows.length ? say('audit.dieList', rows.join(' / ')) : ''
}
function requirement(g: GPU, k: Field): string {
  if (isIntegrated(g)) return handheldGap(g, k)
  if (!isNvidia(g))
    return g.form === Form.console
      ? k === 'power_w'
        ? say('audit.consolePower')
        : say('audit.missing')
      : vendorGap(g, k)
  const legacy = legacyFinding(g, k)
  if (legacy) return legacy
  const exception = ruleReason(exceptions, g, k)
  if (exception) return exception
  if (inGroup(g, 'mx570') && g.evidence[k]?.[0]?.includes(text.mx570Source)) return say('audit.mx570')
  if (chips[g.codenames[0] ?? '']?.conflictingDie && ['die', 'transistors'].includes(k))
    return say('audit.gm108')
  if (k === 'die' && chips[g.codenames[0] ?? '']?.multiDie) return say('audit.multiDie')
  if (text.conflictingIds.includes(g.id) && k === 'process') return say('audit.rtx3060Process')
  if (inGroup(g, 'h800') && /^(cuda_cores|sm$|tensor$|fp|tf|bf|int)/.test(k)) return say('audit.h800')
  if (/^(tf32|bf16|fp\d+_|int[48])/.test(k)) {
    if (inGroup(g, 'pro5500')) return say('audit.pro5500')
    if (inGroup(g, 'server')) return say('audit.serverRating', g.attrs?.vendor_tensor ?? '')
    if (inGroup(g, 'restricted')) return say('audit.restrictedAI')
    if (inGroup(g, 'oem')) return say('audit.oemTensor')
  }
  if (k === 'fp64' && inGroup(g, 'combinedFP64')) return say('audit.combinedFP64')
  if (k === 'mem_rate' && !g.values.bus_bits) return say('audit.noBus')
  if (k === 'mem_rate' && g.state.bandwidth_GBps === Status.derived) return say('audit.derivedBandwidth')
  if (k === 'sm' && !g.values.cuda_cores) return say('audit.noCores')
  if (text.conflictingIds.includes(g.id) && ['codename', 'die', 'transistors'].includes(k))
    return say('audit.chipConflict')
  if (k === 'codename') return g.codenames.length > 1 ? say('audit.multipleChips') : say('audit.unknownChip')
  if (g.form === Form.console && ['die', 'transistors'].includes(k)) return say('audit.consoleSoCDie')
  if (coreFields.includes(k))
    return g.codenames.length > 1
      ? say('audit.ambiguousDie') + dieList(g, k)
      : say('audit.dieEvidence', g.codenames.join('/'))
  if (k === 'power_w' && inGroup(g, 'oem'))
    return say('audit.oemPower', g.codenames.join('/'), g.mem, g.values.cuda_cores ?? '')
  if (g.form === Form.superchip && k === 'cuda_cores') return say('audit.superchipCores', g.mem)
  if (k.endsWith('_sparse')) return say('audit.sparse')
  if (k.endsWith('_acc32')) return say('audit.accumulation')
  if (/^(tf32|int4|int8)$/.test(k)) return say('audit.dense')
  return scope[k] ?? say('audit.missing')
}
function calculation(g: GPU, k: Field) {
  if (g.calculations?.[k]) return g.calculations[k]
  if (isModded(g)) {
    if (k === 'power_w') return g.form === Form.PCIe ? say('audit.sxmPower') : say('audit.mobilePower')
    if (k === 'bandwidth_GBps')
      return g.form === Form.PCIe
        ? say('audit.sxmBandwidth')
        : inGroup(g, 'modifiedWorkstation')
          ? say('audit.a2000Bandwidth')
          : say('audit.mobileBandwidth')
    if (k.endsWith('_sparse')) return say('audit.modifiedSparse')
    return g.notes ?? say('audit.modified')
  }
  if (g.form === Form.multi) return say('audit.multiBoard')
  if (inGroup(g, 'rack')) return say('audit.rack')
  if (inGroup(g, 'hgx')) return say(k === 'fp4_acc32' ? 'audit.hgx' : 'audit.hgxDense')
  if (k === 'fp32') return say('audit.fp32')
  if (k === 'bandwidth_GBps') return say('audit.bandwidth')
  if (g.category === 'consumer') return say('audit.consumer')
  if (inGroup(g, 'workstation')) return say('audit.workstation')
  return say('audit.derived')
}
// These come from the report on the unlocked card. The rest still describes the original.
const unlockReportFields = new Set<Field>(['codename', 'cuda_cores', 'sm'])
const unofficial = new Set<Kind>(['unverified', 'thirdParty', 'device', 'external', 'conflict'])
// Say which NVIDIA documents were read whenever the value is missing or comes from elsewhere.
export function inspectField(card: GPU, k: Field): ReturnType<typeof classifyField> {
  // The other fields of an unlocked card are those of the original, which the rules name by its id.
  // Cards with more cores no longer have the limits of the original.
  const g = card.edition?.kind === 'unlocked' ? { ...card, id: card.edition.of } : card
  const result = classifyField(g, k)
  return unofficial.has(result.kind)
    ? { ...result, reason: result.reason + officialGap(g, k) + measuredGap(g, k) }
    : result
}
function classifyField(g: GPU, k: Field) {
  const urls = g.evidence[k] ?? []
  const value = k === 'codename' ? g.codenames.join(' / ') : (g.attrs?.[k] ?? g.values[k])
  const sourceCategory =
    value == null || value === ''
      ? undefined
      : (g.sourceCategories[k] ?? classifySource({ status: g.state[k], sources: urls, value }))
  const vendor = vendorOf(g)
  const result = (kind: Kind, reason: string) => ({
    kind,
    label: text.kinds[kind].replace('<vendor>', vendorLabels[vendor]),
    reason,
    value,
    urls,
    sourceCategory,
  })
  if (value == null || value === '') {
    const skip = irrelevant(g, k)
    if (skip) return result('notApplicable', skip)
    if (unlockedFrom(g) && k.endsWith('_sparse')) return result('unverified', say('unlocked.sparse'))
    if (isModded(g)) return result('modifiedUnverified', say('audit.modifiedMissing') + requirement(g, k))
    return result('unverified', requirement(g, k))
  }
  if (text.conflictingIds.includes(g.id) && ['codename', 'die', 'transistors'].includes(k))
    return result('conflict', requirement(g, k))
  // The peak is calculated, and the state and formula of the field say so. It is not a source category.
  if (isUnlockedPeak(g, k)) return { ...result('unlocked', calculation(g, k)), sourceCategory: undefined }
  if (g.edition?.kind === 'unlockedCores' && g.state[k] === Status.reference && unlockReportFields.has(k))
    return result('measured', say('unlocked.coresReport'))
  if (g.state[k] === Status.measured) return result('measured', measuredReason(g, k))
  if (g.state[k] === Status.same_clock) return result('sameClock', say('audit.sameClock'))
  if (g.state[k] === Status.derived) return result('derived', calculation(g, k))
  if (g.state[k] === Status.reference) {
    const reason = ruleReason(references, g, k, urls[0])
    if (reason) return result('thirdParty', reason)
  }
  if (isModded(g) && (k === 'codename' || (k === 'cuda_cores' && urls.length > 1)))
    return result('original', say('audit.originalCard'))
  if (isModded(g)) return result('modification', say('audit.modification'))
  if (isIntegrated(g)) {
    const device = handheldSource(g, k)
    if (device) return result(device.kind, device.reason)
    if (g.state[k] === Status.reference) return result('thirdParty', handheldReference)
  }
  if (urls.some((u) => publishes(vendor, u)) && g.state[k] === Status.published) {
    if (coreFields.includes(k))
      return result(
        'vendorChip',
        say('audit.chipMatch', g.codenames.join('/')) +
          (g.state.codename === Status.published ? '' : say('audit.unverifiedMatch')),
      )
    if (k === 'memory_type' && !g.explicitMemoryType && urls[0] === g.evidence.memory_gb?.[0])
      return result('followsCapacity', say('audit.memoryType'))
    if (urls.length > 1) return result('severalSources', say('audit.multipleSources'))
    if (disputed[g.id] === k) return result('disputed', g.notes ?? '')
    if (vendor !== 'nvidia') return result('vendor', vendorSource(g, k))
    if (k.endsWith('_acc32') && g.category !== 'consumer')
      return result('peakUnverified', say('audit.accumulationUnknown'))
    return result('vendor', say('audit.official'))
  }
  if (vendor !== 'nvidia' && g.form !== Form.console && g.state[k] === Status.reference)
    return result('thirdParty', vendorSource(g, k))
  if (urls.some(isPartner)) return result('device', say('audit.partner'))
  if (g.state[k] === Status.published)
    return result(
      'external',
      (!isNvidia(g) && g.form !== Form.console && vendorMirror(g)) || say('audit.external'),
    )
  const context =
    g.form === Form.laptop && ['base_mhz', 'boost_mhz', 'power_w', 'fp32'].includes(k)
      ? say('audit.laptop')
      : ''
  return result('thirdParty', context + requirement(g, k))
}
