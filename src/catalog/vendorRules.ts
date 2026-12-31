import { at } from '../lib/at'
import amd from '../../data/catalog/amd.json'
import huawei from '../../data/catalog/huawei.json'
import intel from '../../data/catalog/intel.json'
import moorethreads from '../../data/catalog/moorethreads.json'
import cambricon from '../../data/catalog/cambricon.json'
import kunlunxin from '../../data/catalog/kunlunxin.json'
import hygon from '../../data/catalog/hygon.json'
import biren from '../../data/catalog/biren.json'
import metax from '../../data/catalog/metax.json'
import { isOfficial } from './specWriter'
import { vendorOf, type Vendor } from './vendors'
import type { GPU } from './data'

type Unsupported = {
  architectures: string[]
  fields: string
  reason: string
  category?: string
  chips?: string[]
  productIds?: string[]
}
type Finding = { productIds?: string[]; chips?: string[]; field: string; reason: string }
type Group = { form?: string; category?: string; field: string; reason: string }
type Rendering = {
  architecturePrefix?: string
  category?: string
  status: string
  reason: string
  source: string
}
type Rules = {
  unsupported: Unsupported[]
  dotProduct: string
  gaps: Record<string, string>
  groups: Group[]
  findings: Finding[]
  published: string
  reference: string
  // Shown for vendor documents that are only reachable on another site.
  mirrored?: string
  agreed?: string
  agreedPeak?: string
  rendering: Rendering[]
}
// NVIDIA keeps its own audit rules in audit.ts and officialGaps.ts.
const byVendor: Partial<Record<Vendor, Rules>> = {
  amd,
  intel,
  huawei,
  moorethreads,
  cambricon,
  kunlunxin,
  hygon,
  biren,
  metax,
}
function rulesFor(g: GPU) {
  const rules = byVendor[vendorOf(g)]
  if (!rules) throw Error('缺少厂商规则 ' + g.arch)
  return rules
}

export function vendorUnsupported(g: GPU, k: string) {
  const rules = rulesFor(g)
  if (k === 'int8_dp4a') return rules.dotProduct
  return (
    rules.unsupported.find(
      (row) =>
        row.architectures.includes(g.arch) &&
        new RegExp(row.fields).test(k) &&
        (!row.category || row.category === g.category) &&
        (!row.productIds || row.productIds.includes(g.id)) &&
        (!row.chips || g.codenames.some((code) => row.chips!.includes(code))),
    )?.reason ?? ''
  )
}

export function vendorGap(g: GPU, k: string) {
  const { findings, groups, gaps } = rulesFor(g)
  const finding = findings.find(
    (row) =>
      row.field === k &&
      (!row.productIds || row.productIds.includes(g.id)) &&
      (!row.chips || g.codenames.some((code) => row.chips!.includes(code))),
  )
  if (finding) return finding.reason
  const group = groups.find(
    (row) =>
      row.field === k && (!row.form || row.form === g.form) && (!row.category || row.category === g.category),
  )
  return group?.reason ?? gaps[k] ?? at(gaps, 'default')
}

export function vendorSource(g: GPU, k: string) {
  const rules = rulesFor(g)
  const urls = g.evidence[k] ?? []
  const official = urls.some(isOfficial)
  // Clocks need two sources that agree. One of them can be the FP32 peak of the vendor.
  if (g.state[k] === 'reference' && ['base_mhz', 'boost_mhz'].includes(k) && urls.length > 1)
    return (official ? rules.agreedPeak : rules.agreed) ?? rules.reference
  return official ? rules.published : rules.reference
}

export const vendorMirror = (g: GPU) => rulesFor(g).mirrored

export const vendorRendering = (g: GPU) =>
  rulesFor(g).rendering.find(
    (row) =>
      (!row.architecturePrefix || g.arch.startsWith(row.architecturePrefix)) &&
      (!row.category || row.category === g.category),
  )
