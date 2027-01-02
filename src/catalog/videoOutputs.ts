import type { displayModes } from '../../data/catalog/filters.json'
import data from '../../data/sources/video-outputs.json'
import { fitsCard, ruleRows, type CardMatch } from './cardRules'
import type { Edition } from './editions'
import type { Form } from './forms'
import type { Category } from './fields'
import { resolveSource } from './links'

/** Display outputs as the card ships. Cards that have them differ in whether they start switched on. */
export type VideoStatus = keyof typeof displayModes | 'none' | 'system' | 'mod'
export type Output = { output: VideoStatus; source: string }
const overrides: Record<string, Output> = Object.fromEntries(
  Object.entries(data.overrides).map(([id, entry]) => [
    id,
    { ...entry, source: resolveSource(entry.source) } as Output,
  ]),
)
const defaults: Record<string, Output> = data.defaults as Record<string, Output>
const rules = ruleRows<CardMatch & { use: string }>(data.rules)

export function videoOutputFor(card: { id: string; form: Form; category: Category; edition?: Edition }) {
  const own = overrides[card.id]
  if (own) return own
  const rule = rules.find((row) => fitsCard(row, card))
  const output = rule && defaults[rule.use]
  if (!output) throw Error('缺少视频输出规则 ' + card.id)
  return output
}
