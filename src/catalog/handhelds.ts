import { at } from '../lib/at'
import rules from '../../data/catalog/handheld.json'
import notes from '../../data/sources/product-notes.json'
import type { GPU } from './data'
import { within } from './vendors'

// The GPU is part of the processor. Handheld gaming PCs add the spec pages of the device maker.
export const isIntegrated = (g: GPU) => ['handheld', 'apu'].includes(g.form)

const gaps: Record<string, string> = rules.gaps
const unsupported = rules.unsupported.map(({ fields, reason }) => ({ pattern: new RegExp(fields), reason }))

export const handheldUnsupported = (k: string) =>
  unsupported.find(({ pattern }) => pattern.test(k))?.reason ?? ''

export const handheldGap = (g: GPU, k: string) =>
  notes.handheldFindings.find((row) => row.field === k && row.productIds.includes(g.id))?.reason ??
  gaps[k] ??
  at(gaps, 'default')

const madeBy = (url: string) => {
  const { hostname } = new URL(url)
  return rules.hosts.some((host) => within(hostname, host))
}
// Figures that belong to the device rather than to the processor vendor.
export function handheldSource(g: GPU, k: string) {
  const urls = g.evidence[k] ?? []
  if (g.state[k] === 'published' && urls.some(madeBy)) return { kind: '设备厂商', reason: rules.published }
  if (g.state[k] === 'published' && k === 'power_w') return { kind: '', reason: rules.power }
  return null
}
export const handheldReference = rules.reference
