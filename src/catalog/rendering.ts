import { Form } from './forms'
import config from '../../data/catalog/rendering.json'
import { fitsCard, type CardMatch } from './cardRules'
import type { GPU } from './data'
import type { Field } from './fields'
import { vendorRendering } from './vendorRules'
import { isNvidia } from './vendors'

export const renderingLabels = config.labels
export type RenderingStatus = keyof typeof renderingLabels
/** `evidence` names the fields whose source also shows that the graphics work. */
export type RenderingRule = CardMatch & {
  status: string
  reason: string
  source?: string
  evidence?: Field[]
}
export const graphicsApiGuide = config.graphicsApiGuide
const rules = config.rules as RenderingRule[]

// Rendering depends on graphics drivers, independently of the display connectors.
export function renderingEvidence(g: GPU) {
  const rows = isNvidia(g) || g.form === Form.console ? rules : [...rules, ...vendorRendering(g)]
  const entry = rows.find((row) => fitsCard(row, g))
  if (!entry || !Object.hasOwn(renderingLabels, entry.status)) throw Error('缺少渲染规则 ' + g.id)
  const { status, reason, source, evidence = [] } = entry
  return {
    status: status as RenderingStatus,
    reason,
    source: source ?? evidence.flatMap((k) => g.evidence[k] ?? [])[0],
  }
}
