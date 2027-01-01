import { at } from '../lib/at'
import rules from '../../data/catalog/handheld.json'
import notes from '../../data/sources/product-notes.json'
import { ruleReason } from './cardRules'
import type { GPU } from './data'
import { within } from './vendors'

// The GPU is part of the processor. Handheld gaming PCs add the spec pages of the device maker.
export const isIntegrated = (g: GPU) => ['handheld', 'apu'].includes(g.form)

const gaps: Record<string, string> = rules.gaps

export const handheldUnsupported = (g: GPU, k: string) => ruleReason(rules.unsupported, g, k)

export const handheldGap = (g: GPU, k: string) =>
  ruleReason(notes.handheldFindings, g, k) || (gaps[k] ?? at(gaps, 'default'))

const madeBy = (url: string) => {
  const { hostname } = new URL(url)
  return rules.hosts.some((host) => within(hostname, host))
}
// Figures that belong to the device rather than to the processor vendor.
export function handheldSource(g: GPU, k: string) {
  const urls = g.evidence[k] ?? []
  if (g.state[k] === 'published' && urls.some(madeBy))
    return { kind: 'device' as const, reason: rules.published }
  if (g.state[k] === 'published' && k === 'power_w') return { kind: 'vendor' as const, reason: rules.power }
  return null
}
export const handheldReference = rules.reference
