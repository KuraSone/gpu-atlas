import type { ByField, Field } from './fields'
import { entriesOf } from '../lib/keys'
import { say } from '../i18n/messages'
import { at } from '../lib/at'
import type { GPU } from './data'
import source from '../../data/sources/measured-specs.json'
import { writeSpec } from './specWriter'

// Readings that users posted from their own devices. Every record keeps its tool, its reading and its link.
export type Entry = {
  value: number | string
  tools: string[]
  count: number
  reading?: string
  urls: string[]
}
const { specs: measured, gaps } = source as {
  specs: Record<string, ByField<Entry>>
  gaps: Record<string, ByField<string>>
}

// Runs last. NVIDIA listings always win, and modified cards need readings of their own.
export function measuredSpecs(g: GPU) {
  if (g.modded) return g
  for (const [k, entry] of entriesOf(measured[g.id] ?? {})) {
    const old = g.values[k]
    const value = k === 'codename' || k === 'lanes' ? String(entry.value) : Number(entry.value)
    if (!writeSpec(g, k, { value, status: 'measured', sources: entry.urls }, 'measurement')) continue
    // Dependent peaks follow a measured change in boost clock.
    if (k !== 'boost_mhz' || !old || old === value || g.state.fp32 !== 'derived') continue
    for (const m of ['fp32', 'fp64'] as const) {
      if (g.state[m] !== 'derived' || g.values[m] == null) continue
      writeSpec(
        g,
        m,
        {
          value: Number(((g.values[m]! * Number(value)) / old).toPrecision(5)),
          status: 'derived',
          sources: [...at(g.evidence, m), ...entry.urls],
          formula: g.calculations?.[m],
        },
        'override',
      )
    }
  }
  return g
}
export function measuredReason(g: GPU, k: Field) {
  const entry = measured[g.id]?.[k]
  return entry ? say('readings.source', entry.tools.join('、'), entry.count) + (entry.reading ?? '') : ''
}
// Say what the search for user readings turned up when it could not settle a field.
export const measuredGap = (g: GPU, k: Field) =>
  g.modded || g.state[k] === 'derived' ? '' : (gaps[g.id]?.[k] ?? '')
