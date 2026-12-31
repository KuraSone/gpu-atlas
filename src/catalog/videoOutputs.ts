import data from '../../data/sources/video-outputs.json'
import { resolveSource } from './links'

export type Output = { output: string; defaultMode?: string; source: string }
type Rule = { forms?: string[]; category?: string; modded?: boolean; use: string }
const overrides: Record<string, Output> = Object.fromEntries(
  Object.entries(data.overrides).map(([id, entry]) => [
    id,
    { ...entry, source: resolveSource(entry.source) },
  ]),
)
const defaults: Record<string, Output> = data.defaults
const rules: Rule[] = data.rules

export function videoOutputFor(card: { id: string; form: string; category: string; modded?: boolean }) {
  if (Object.hasOwn(overrides, card.id)) return overrides[card.id]
  const rule = rules.find(
    (r) =>
      (r.modded === undefined || r.modded === !!card.modded) &&
      (!r.forms || r.forms.includes(card.form)) &&
      (!r.category || r.category === card.category),
  )
  return rule ? defaults[rule.use] : undefined
}
