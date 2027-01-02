import { isModded } from './editions'
import { Status } from './status'
import { Form } from './forms'
import type { Field } from './fields'
import { say } from '../i18n/messages'
import { ruleReason, ruleRows, type CardRule } from './cardRules'
import { chips } from './chipSpecs'
import { isLegacy, legacyChecked } from './legacySpecs'
import rules from '../../data/catalog/officialGaps.json'
import notes from '../../data/sources/product-notes.json'
import type { GPU } from './data'
import { isNvidia, isOfficial } from './vendors'

const findings = ruleRows<CardRule>(rules.findings)
const checkedBy = ruleRows<CardRule>(rules.checked)
const dateGaps = ruleRows<CardRule>(notes.officialDateGaps)
const processFields = ['process', 'die', 'transistors']

// Findings that apply to one configuration and field.
function finding(g: GPU, k: Field) {
  if (k === 'release') {
    const note = ruleReason(dateGaps, g, k)
    if (note) return note
  }
  if (k === 'codename' && g.codenames.length > 1) return say('official.multipleCodes')
  if (processFields.includes(k)) {
    if (g.codenames.some((c) => chips[c]?.multiDie) && k === 'die') return say('official.dualDie')
    return say('official.dieGap', g.codenames.join('/') || '该核心')
  }
  return ruleReason(findings, g, k)
}

// Explain why a field is not an NVIDIA listing. Empty when it is one, or when the field does not apply.
export function officialGap(g: GPU, k: Field) {
  if (isModded(g) || g.form === Form.console || !isNvidia(g)) return ''
  const listed = g.state[k] === Status.published && (g.evidence[k] ?? []).slice(0, 1).some(isOfficial)
  if (listed || g.state[k] === Status.derived) return ''
  // Say which NVIDIA documents were read for this product group.
  const checked = isLegacy(g) ? legacyChecked(g) : ruleReason(checkedBy, g, k)
  return checked + finding(g, k)
}
