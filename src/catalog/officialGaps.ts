import { say } from '../i18n/messages'
import { chips } from './chipSpecs'
import { isLegacy, legacyChecked } from './legacySpecs'
import { inGroup, modelPatterns } from './modelPatterns'
import text from '../../data/catalog/officialGaps.json'
import notes from '../../data/sources/product-notes.json'
import type { GPU } from './data'
import { isNvidia } from './vendors'
import { isOfficial } from './specWriter'

const models = modelPatterns(text.models)
const processFields = ['process', 'die', 'transistors']
const throughput = /^(fp32|fp64|tf32|bf16|fp\d+_|int\d+)/

// Which NVIDIA documents were read for this product group.
function checked(g: GPU) {
  const { name, arch, form, category } = g
  const laptop = form === 'laptop'
  if (isLegacy(g)) return legacyChecked(g)
  if (inGroup(g, 'oem')) return say('official.oem')
  if (inGroup(g, 'restricted')) return say('official.limited')
  if (inGroup(g, 'china')) return say('official.china')
  if (models.mx.test(name)) return say('official.mx')
  if (models.gt10.test(name)) return say('official.gt10')
  if (category === 'consumer') {
    if (laptop) {
      if (arch === 'Maxwell') return say('official.mobileMaxwell')
      if (arch === 'Pascal') return say('official.mobilePascal')
      if (models.gtx16.test(name)) return say('official.mobile16')
      if (arch === 'Turing') return say('official.mobileTuring')
      if (inGroup(g, 'mobile2050')) return say('official.mobile2050')
      return say('official.mobile')
    }
    if (inGroup(g, 'titanXp')) return say('official.titanXp')
    if (arch === 'Volta') return say('official.volta')
    if (arch === 'Maxwell') return say('official.maxwell')
    if (arch === 'Pascal') return say('official.pascal')
    if (models.gtx16.test(name)) return say('official.gtx16')
    if (arch === 'Turing') return say('official.turing')
    if (arch === 'Ampere') return say('official.ampere')
    if (arch === 'Ada Lovelace') return say('official.ada')
    return say('official.blackwell')
  }
  if (form === 'superchip') return say('official.superchip')
  if (category === 'workstation') {
    if (laptop)
      return ['Maxwell', 'Pascal'].includes(arch) ? say('official.legacyMobile') : say('official.proMobile')
    if (inGroup(g, 'a800')) return say('official.a800')
    if (['Maxwell', 'Pascal', 'Volta'].includes(arch)) return say('official.legacyPro')
    if (arch === 'Turing') return say('official.proTuring')
    if (arch === 'Ampere') return say('official.proAmpere')
    if (arch === 'Ada Lovelace') return say('official.proAda')
    return say('official.proBlackwell')
  }
  return say('official.generic')
}

// Findings that apply to one configuration and field.
function finding(g: GPU, k: string) {
  const { name, form, arch } = g
  const memory = g.values.memory_gb
  if (k === 'release') {
    if (inGroup(g, 'mx150')) return say('official.mx150Date')
    if (
      arch === 'Ampere' &&
      g.category === 'workstation' &&
      form === 'laptop' &&
      inGroup(g, 'proAmpere') &&
      ((memory != null && text.proAmpereMemory.includes(memory)) || inGroup(g, 'proAmpereStandard'))
    )
      return say('official.proAmpereDate')
    if (arch === 'Ada Lovelace' && g.category === 'workstation' && form === 'laptop' && inGroup(g, 'proAda'))
      return say('official.proAdaDate')
    if (arch === 'Blackwell' && g.category === 'workstation' && form === 'laptop')
      return say('official.proBlackwellDate')
    return (
      notes.officialDateGaps.find((row) => row.productIds.includes(g.id))?.reason ?? say('official.noDate')
    )
  }
  if (k === 'msrp') {
    if (inGroup(g, 'superPrice')) return say('official.superPrice')
    if (g.category === 'datacenter' || form === 'superchip') return say('official.dataCenterPrice')
    if (g.category === 'workstation') return say('official.proPrice')
    return say('official.noPrice')
  }
  if (k === 'cc') {
    if (inGroup(g, 'quadroM')) return say('official.quadroM')
    if (inGroup(g, 'quadroM620')) return say('official.quadroM620')
    if (inGroup(g, 'quadroK')) return say('official.quadroK')
    return say('official.cc')
  }
  if (k === 'codename') return g.codenames.length > 1 ? say('official.multipleCodes') : say('official.noCode')
  if (processFields.includes(k)) {
    if (g.codenames.some((c) => chips[c]?.multiDie) && k === 'die') return say('official.dualDie')
    return say('official.dieGap', g.codenames.join('/') || '该核心')
  }
  if (k === 'l2') {
    if (form === 'desktop' && models.desktopCache.test(name)) return say('official.desktopCache')
    return say('official.cache')
  }
  if (k === 'lanes' || k === 'pcie') {
    if (k === 'lanes' && g.category === 'consumer' && form === 'desktop' && !isLegacy(g))
      return say('official.consumerLanes')
    return k === 'lanes' ? say('official.lanes') : say('official.pcie')
  }
  if (k === 'base_mhz' || k === 'boost_mhz') {
    if (form === 'laptop' && models.laptopBase.test(name) && k === 'base_mhz')
      return say('official.laptopBase')
    if (g.category === 'workstation') return say('official.proClock')
    return say('official.clock')
  }
  if (k === 'bandwidth_GBps' || k === 'mem_rate') {
    if (inGroup(g, 'rtx4060')) return say('official.rtx4060Memory')
    if (g.category === 'consumer' && ['Ada Lovelace', 'Ampere'].includes(arch))
      return say('official.consumerMemory')
    return say('official.memory')
  }
  if (k === 'nvlink') return say('official.nvlink')
  if (k === 'fp6_acc32') return say('official.fp6')
  if (k === 'power_w') return say('official.power')
  if (k === 'system_power') return say('official.modulePower')
  if (k === 'vendor_tensor') return say('official.vendorTensor')
  if (k === 'ai_tops') return say('official.aiTops')
  if (['cuda_cores', 'sm', 'tensor', 'rt', 'tensor_gen', 'bus_bits', 'memory_gb', 'memory_type'].includes(k))
    return say('official.parameter')
  if (throughput.test(k)) return say('official.precision')
  return say('official.missing')
}

// Explain why a field is not an NVIDIA listing. Empty when it is one, or when the field does not apply.
export function officialGap(g: GPU, k: string) {
  if (g.modded || g.form === 'console' || !isNvidia(g)) return ''
  const listed = g.state[k] === 'published' && (g.evidence[k] ?? []).slice(0, 1).some(isOfficial)
  if (listed || g.state[k] === 'derived') return ''
  return checked(g) + finding(g, k)
}
