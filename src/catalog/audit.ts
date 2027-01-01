import { say } from '../i18n/messages'
import { inGroup, modelPatterns } from './modelPatterns'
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
import { classifySource } from './sourceCategories'

const models = modelPatterns(text.models)
const partner = (u: string) =>
  /^https?:\/\/(?:lenovopress\.lenovo\.com|psref\.lenovo\.com|www\.pny\.com)\//i.test(u)
const coreFields = ['process', 'transistors', 'die']
const scope: Record<string, string> = text.scope
const disputed: Record<string, string> = text.disputed
function irrelevant(g: GPU, k: string) {
  if (g.form === 'console') {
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
  if (isIntegrated(g)) return handheldUnsupported(k) || vendorUnsupported(g, k)
  if (vendor !== 'nvidia') {
    if (k === 'system_power') return say('shared.entry-covers-graphics-card-or')
    if (k === 'msrp' && g.form === 'laptop') return say('audit.laptopPrice')
    return vendorUnsupported(g, k)
  }
  const legacy = legacyIrrelevant(g, k)
  if (legacy) return legacy
  const old = ['Maxwell', 'Pascal'].includes(g.arch)
  const noTC = lacksTensor(g)
  if (k === 'ai_tops' && noTC) return say('audit.noTensorAI')
  if (k === 'nvlink' && g.state[k] === 'not_applicable') return say('audit.noLink')
  if (k === 'ai_tops' && g.arch === 'Volta') return say('audit.voltaAI')
  // Grace superchips without a listed GPU host interface reach the CPU over NVLink-C2C.
  if (g.form === 'superchip' && (k === 'pcie' || k === 'lanes')) return say('audit.graceNoPcie')
  const early = old || ['Volta', 'Turing'].includes(g.arch)
  if ((k === 'int4' || k === 'int4_sparse') && ['Hopper', 'Blackwell', 'Blackwell Ultra'].includes(g.arch))
    return say('audit.noInt4')
  if (k === 'nvlink' && g.category === 'consumer' && ['Ada Lovelace', 'Blackwell'].includes(g.arch))
    return say('audit.geforceNoLink')
  if (k === 'nvlink' && g.arch === 'Maxwell') return say('audit.maxwellNoLink')
  if (
    k === 'nvlink' &&
    g.category === 'consumer' &&
    !g.modded &&
    (g.arch === 'Pascal' ||
      models.gtx16.test(g.name) ||
      models.mx.test(g.name) ||
      (g.form === 'desktop' && models.noLink.test(g.name)))
  )
    return say('audit.noConnector')
  if (k === 'system_power' && g.form !== 'superchip') return say('shared.entry-covers-graphics-card-or')
  if (k === 'power_w' && g.form === 'superchip')
    return say('audit.superchipPower', g.attrs?.system_power ?? '整模组功耗')
  if (k === 'int8_dp4a' && g.arch !== 'Pascal') return say('audit.dp4a')
  if (k === 'msrp' && g.form === 'laptop') return say('audit.laptopPrice')
  if (g.arch === 'Pascal' && chips[g.codenames[0] ?? '']?.noDP4A && k === 'int8_dp4a')
    return say('audit.gp100')
  if (k === 'rt' && (noTC || g.arch === 'Volta' || chips[g.codenames[0] ?? '']?.noRT))
    return say('audit.noRT')
  if (noTC && /^(tf32|fp\d+_|int[48]$|int[48]_sparse|bf16|tensor|vendor_tensor)/.test(k))
    return say('audit.noTensor', g.arch)
  if (early && (k.endsWith('_sparse') || k === 'tf32' || k === 'bf16_acc32'))
    return say('audit.sparseAndTF32')
  if ((early || g.arch === 'Ampere') && k.startsWith('fp8')) return say('audit.noFP8')
  if (!g.arch.startsWith('Blackwell') && /^fp[46]_/.test(k)) return say('audit.noFP4')
  if (g.arch === 'Volta' && /^int[48]$/.test(k)) return say('audit.voltaInteger')
  if (g.state[k] === 'not_applicable') return say('audit.notApplicable')
  return ''
}
// List the figure of every die used under one model name.
function dieList(g: GPU, k: string) {
  const row = (c: string) => {
    const value = chips[c]?.[k as 'process' | 'die' | 'transistors']?.value
    return value == null ? '' : c + ' ' + value + (k === 'die' ? ' mm²' : k === 'transistors' ? ' B' : '')
  }
  const rows = g.codenames.map(row).filter(Boolean)
  return rows.length ? say('audit.dieList', rows.join(' / ')) : ''
}
function requirement(g: GPU, k: string): string {
  if (isIntegrated(g)) return handheldGap(g, k)
  if (!isNvidia(g))
    return g.form === 'console'
      ? k === 'power_w'
        ? say('audit.consolePower')
        : say('audit.missing')
      : vendorGap(g, k)
  const legacy = legacyFinding(g, k)
  if (legacy) return legacy
  const exception = text.exceptions.find((row) => row.productIds.includes(g.id) && row.fields.includes(k))
  if (exception) return exception.reason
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
  if (k === 'mem_rate' && g.state.bandwidth_GBps === 'derived') return say('audit.derivedBandwidth')
  if (k === 'sm' && !g.values.cuda_cores) return say('audit.noCores')
  if (text.conflictingIds.includes(g.id) && ['codename', 'die', 'transistors'].includes(k))
    return say('audit.chipConflict')
  if (k === 'codename') return g.codenames.length > 1 ? say('audit.multipleChips') : say('audit.unknownChip')
  if (g.form === 'console' && ['die', 'transistors'].includes(k)) return say('audit.consoleSoCDie')
  if (coreFields.includes(k))
    return g.codenames.length > 1
      ? say('audit.ambiguousDie') + dieList(g, k)
      : say('audit.dieEvidence', g.codenames.join('/'))
  if (k === 'power_w' && inGroup(g, 'oem'))
    return say('audit.oemPower', g.codenames.join('/'), g.mem, g.values.cuda_cores ?? '')
  if (g.form === 'superchip' && k === 'cuda_cores') return say('audit.superchipCores', g.mem)
  if (k.endsWith('_sparse')) return say('audit.sparse')
  if (k.endsWith('_acc32')) return say('audit.accumulation')
  if (/^(tf32|int4|int8)$/.test(k)) return say('audit.dense')
  return scope[k] ?? say('audit.missing')
}
function calculation(g: GPU, k: string) {
  if (g.calculations?.[k]) return g.calculations[k]
  if (g.modded) {
    if (k === 'power_w') return g.form === 'PCIe' ? say('audit.sxmPower') : say('audit.mobilePower')
    if (k === 'bandwidth_GBps')
      return g.form === 'PCIe'
        ? say('audit.sxmBandwidth')
        : inGroup(g, 'modifiedWorkstation')
          ? say('audit.a2000Bandwidth')
          : say('audit.mobileBandwidth')
    if (k.endsWith('_sparse')) return say('audit.modifiedSparse')
    return g.notes ?? say('audit.modified')
  }
  if (g.form === 'multi') return say('audit.multiBoard')
  if (inGroup(g, 'rack')) return say('audit.rack')
  if (inGroup(g, 'hgx')) return say(k === 'fp4_acc32' ? 'audit.hgx' : 'audit.hgxDense')
  if (k === 'fp32') return say('audit.fp32')
  if (k === 'bandwidth_GBps') return say('audit.bandwidth')
  if (g.category === 'consumer') return say('audit.consumer')
  if (inGroup(g, 'workstation')) return say('audit.workstation')
  return say('audit.derived')
}
// These come from the report on the unlocked card. The rest still describes the original.
const unlockReportFields = new Set(['codename', 'cuda_cores', 'sm'])
const unofficial = new Set(['未核实', '第三方参考', '设备厂商', '外站资料', '来源冲突'])
export const isVendorListing = (g: GPU, kind: string) => kind === vendorLabels[vendorOf(g)] + ' 来源'
// Say which NVIDIA documents were read whenever the value is missing or comes from elsewhere.
export function inspectField(card: GPU, k: string): ReturnType<typeof classifyField> {
  // The other fields of an unlocked card are those of the original, which the rules name by its id.
  // Cards with more cores no longer have the limits of the original.
  const g = card.unlocked && !card.unlockedCores ? { ...card, id: card.unlocked } : card
  const result = classifyField(g, k)
  return unofficial.has(result.kind)
    ? { ...result, reason: result.reason + officialGap(g, k) + measuredGap(g, k) }
    : result
}
function classifyField(g: GPU, k: string) {
  const urls = g.evidence[k] ?? []
  const value = k === 'codename' ? g.codenames.join(' / ') : (g.attrs?.[k] ?? g.values[k])
  const sourceCategory =
    value == null || value === ''
      ? undefined
      : (g.sourceCategories?.[k] ?? classifySource({ status: g.state[k], urls, value }))
  const result = (kind: string, reason: string) => ({ kind, reason, value, urls, sourceCategory })
  if (value == null || value === '') {
    const skip = irrelevant(g, k)
    if (skip) return result('不适用', skip)
    if (g.unlocked && k.endsWith('_sparse')) return result('未核实', say('unlocked.sparse'))
    if (g.modded) return result('改装未核实', say('audit.modifiedMissing') + requirement(g, k))
    return result('未核实', requirement(g, k))
  }
  if (text.conflictingIds.includes(g.id) && ['codename', 'die', 'transistors'].includes(k))
    return result('来源冲突', requirement(g, k))
  // The peak is calculated, and the state and formula of the field say so. It is not a source category.
  if (isUnlockedPeak(g, k)) return { ...result('解锁后峰值', calculation(g, k)), sourceCategory: undefined }
  if (g.unlockedCores && g.state[k] === 'reference' && unlockReportFields.has(k))
    return result('用户实测', say('unlocked.coresReport'))
  if (g.state[k] === 'measured') return result('用户实测', measuredReason(g, k))
  if (g.state[k] === 'same_clock') return result('同频峰值', say('audit.sameClock'))
  if (g.state[k] === 'derived') return result('本站推算', calculation(g, k))
  if (g.state[k] === 'reference') {
    const url = urls[0] ?? ''
    if (url.includes('technical.city/')) return result('第三方参考', say('audit.technicalCity'))
    if (/wiki\.gacrc\.uga\.edu|l2cache-size-of-a800|pytorch\/issues\/105872/.test(url))
      return result('第三方参考', say('audit.deviceQuery'))
    if (/nesc\.cn|knom\.or\.kr/.test(url)) return result('第三方参考', say('audit.research'))
  }
  if (
    g.state[k] === 'reference' &&
    urls[0]?.includes('notebookcheck.net') &&
    ['base_mhz', 'boost_mhz', 'bus_bits'].includes(k)
  )
    return result('第三方参考', say('audit.notebook'))
  if (
    g.state[k] === 'reference' &&
    ['pcie', 'lanes'].includes(k) &&
    /axiomgaming|GeForce_\d+_series/.test(urls[0] ?? '')
  )
    return result('第三方参考', say('audit.pcie'))
  if (
    g.state[k] === 'reference' &&
    ['base_mhz', 'boost_mhz', 'l2'].includes(k) &&
    urls[0]?.includes('/wiki/GeForce_')
  )
    return result('第三方参考', say('audit.wiki'))
  if (coreFields.includes(k) && g.state[k] === 'reference' && urls[0]?.includes('/wiki/GeForce_'))
    return result('第三方参考', say('audit.wikiChip', g.codenames.join('/')))
  if (urls[0]?.includes('sunwaytech.co.jp')) return result('第三方参考', say('audit.sunway'))
  if (g.modded && (k === 'codename' || (k === 'cuda_cores' && urls.length > 1)))
    return result('原卡参考', say('audit.originalCard'))
  if (g.modded) return result('改装记录', say('audit.modification'))
  const vendor = vendorOf(g)
  const label = vendorLabels[vendor]
  if (isIntegrated(g)) {
    const device = handheldSource(g, k)
    if (device) return result(device.kind || label + ' 来源', device.reason)
    if (g.state[k] === 'reference') return result('第三方参考', handheldReference)
  }
  if (urls.some((u) => publishes(vendor, u)) && g.state[k] === 'published') {
    if (coreFields.includes(k))
      return result(
        label + ' 芯片资料',
        say('audit.chipMatch', g.codenames.join('/')) +
          (g.state.codename === 'published' ? '' : say('audit.unverifiedMatch')),
      )
    if (k === 'memory_type' && !g.explicitMemoryType && urls[0] === g.evidence.memory_gb?.[0])
      return result('随容量引用', say('audit.memoryType'))
    if (urls.length > 1) return result('多来源待核', say('audit.multipleSources'))
    if (disputed[g.id] === k) return result('官方资料有差异', g.notes ?? '')
    if (vendor !== 'nvidia') return result(label + ' 来源', vendorSource(g, k))
    if (k.endsWith('_acc32') && g.category !== 'consumer')
      return result('NVIDIA 峰值待核', say('audit.accumulationUnknown'))
    return result(label + ' 来源', say('audit.official'))
  }
  if (vendor !== 'nvidia' && g.form !== 'console' && g.state[k] === 'reference')
    return result('第三方参考', vendorSource(g, k))
  if (urls.some(partner)) return result('设备厂商', say('audit.partner'))
  if (g.state[k] === 'published')
    return result(
      '外站资料',
      (!isNvidia(g) && g.form !== 'console' && vendorMirror(g)) || say('audit.external'),
    )
  const context =
    g.form === 'laptop' && ['base_mhz', 'boost_mhz', 'power_w', 'fp32'].includes(k) ? say('audit.laptop') : ''
  return result('第三方参考', context + requirement(g, k))
}
