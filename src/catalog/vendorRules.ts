import { Status } from './status'
import type { ByField, Field } from './fields'
import amd from '../../data/catalog/amd.json'
import huawei from '../../data/catalog/huawei.json'
import intel from '../../data/catalog/intel.json'
import moorethreads from '../../data/catalog/moorethreads.json'
import cambricon from '../../data/catalog/cambricon.json'
import kunlunxin from '../../data/catalog/kunlunxin.json'
import hygon from '../../data/catalog/hygon.json'
import biren from '../../data/catalog/biren.json'
import metax from '../../data/catalog/metax.json'
import { ruleReason, type CardRule } from './cardRules'
import type { RenderingRule } from './rendering'
import { isOfficial, vendorOf, type Vendor } from './vendors'
import type { GPU } from './data'

type Rules = {
  unsupported: CardRule[]
  dotProduct: string
  gaps: ByField<string> & { default: string }
  findings: CardRule[]
  published: string
  reference: string
  // Shown for vendor documents that are only reachable on another site.
  mirrored?: string
  agreed?: string
  agreedPeak?: string
  rendering: RenderingRule[]
}
// NVIDIA has more kinds of rules, in audit.json and officialGaps.json.
const byVendor = {
  amd,
  intel,
  huawei,
  moorethreads,
  cambricon,
  kunlunxin,
  hygon,
  biren,
  metax,
} as Partial<Record<Vendor, Rules>>
function rulesFor(g: GPU) {
  const rules = byVendor[vendorOf(g)]
  if (!rules) throw Error('缺少厂商规则 ' + g.arch)
  return rules
}

export function vendorUnsupported(g: GPU, k: Field) {
  const rules = rulesFor(g)
  if (k === 'int8_dp4a') return rules.dotProduct
  return ruleReason(rules.unsupported, g, k)
}

export function vendorGap(g: GPU, k: Field) {
  const { findings, gaps } = rulesFor(g)
  return ruleReason(findings, g, k) || (gaps[k] ?? gaps.default)
}

export function vendorSource(g: GPU, k: Field) {
  const rules = rulesFor(g)
  const urls = g.evidence[k] ?? []
  const official = urls.some(isOfficial)
  // Clocks need two sources that agree. One of them can be the FP32 peak of the vendor.
  if (g.state[k] === Status.reference && ['base_mhz', 'boost_mhz'].includes(k) && urls.length > 1)
    return (official ? rules.agreedPeak : rules.agreed) ?? rules.reference
  return official ? rules.published : rules.reference
}

export const vendorMirror = (g: GPU) => rulesFor(g).mirrored

export const vendorRendering = (g: GPU) => rulesFor(g).rendering
