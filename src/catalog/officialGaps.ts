import { say } from '../i18n/messages'
import { ruleReason } from './cardRules'
import { chips } from './chipSpecs'
import { isLegacy, legacyChecked } from './legacySpecs'
import rules from '../../data/catalog/officialGaps.json'
import notes from '../../data/sources/product-notes.json'
import type { GPU } from './data'
import { isNvidia, isOfficial } from './vendors'

const processFields = ['process', 'die', 'transistors']

// Findings that apply to one configuration and field.
function finding(g: GPU, k: string) {
  if (k === 'release') {
    const note = notes.officialDateGaps.find((row) => row.productIds.includes(g.id))
    if (note) return note.reason
  }
  if (k === 'codename' && g.codenames.length > 1) return say('official.multipleCodes')
  if (processFields.includes(k)) {
    if (g.codenames.some((c) => chips[c]?.multiDie) && k === 'die') return say('official.dualDie')
    return say('official.dieGap', g.codenames.join('/') || '该核心')
  }
  return ruleReason(rules.findings, g, k)
}

// Explain why a field is not an NVIDIA listing. Empty when it is one, or when the field does not apply.
export function officialGap(g: GPU, k: string) {
  if (g.modded || g.form === 'console' || !isNvidia(g)) return ''
  const listed = g.state[k] === 'published' && (g.evidence[k] ?? []).slice(0, 1).some(isOfficial)
  if (listed || g.state[k] === 'derived') return ''
  // Say which NVIDIA documents were read for this product group.
  const checked = isLegacy(g) ? legacyChecked(g) : ruleReason(rules.checked, g, k)
  return checked + finding(g, k)
}
