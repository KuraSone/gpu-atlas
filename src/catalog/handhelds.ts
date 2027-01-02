import { Status } from './status'
import { Form } from './forms'
import type { ByField, Field } from './fields'
import rules from '../../data/catalog/handheld.json'
import notes from '../../data/sources/product-notes.json'
import { ruleReason, ruleRows } from './cardRules'
import type { GPU } from './data'
import { within } from './vendors'

// The GPU is part of the processor. Handheld gaming PCs add the spec pages of the device maker.
export const isIntegrated = (g: GPU) => g.form === Form.handheld || g.form === Form.apu

const gaps: ByField<string> & { default: string } = rules.gaps

export const handheldUnsupported = (g: GPU, k: Field) => ruleReason(ruleRows(rules.unsupported), g, k)

export const handheldGap = (g: GPU, k: Field) =>
  ruleReason(ruleRows(notes.handheldFindings), g, k) || (gaps[k] ?? gaps.default)

const madeBy = (url: string) => {
  const { hostname } = new URL(url)
  return rules.hosts.some((host) => within(hostname, host))
}
// Figures that belong to the device rather than to the processor vendor.
export function handheldSource(g: GPU, k: Field) {
  const urls = g.evidence[k] ?? []
  if (g.state[k] === Status.published && urls.some(madeBy))
    return { kind: 'device' as const, reason: rules.published }
  if (g.state[k] === Status.published && k === 'power_w')
    return { kind: 'vendor' as const, reason: rules.power }
  return null
}
export const handheldReference = rules.reference
