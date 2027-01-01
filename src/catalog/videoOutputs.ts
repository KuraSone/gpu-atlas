import data from '../../data/sources/video-outputs.json'
import { fitsCard, type CardMatch } from './cardRules'
import { resolveSource } from './links'

export type Output = { output: string; defaultMode?: string; source: string }
const overrides: Record<string, Output> = Object.fromEntries(
  Object.entries(data.overrides).map(([id, entry]) => [
    id,
    { ...entry, source: resolveSource(entry.source) },
  ]),
)
const defaults: Record<string, Output> = data.defaults
const rules: (CardMatch & { use: string })[] = data.rules

export function videoOutputFor(card: { id: string; form: string; category: string; modded?: boolean }) {
  if (Object.hasOwn(overrides, card.id)) return overrides[card.id]
  const rule = rules.find((row) => fitsCard(row, card))
  return rule ? defaults[rule.use] : undefined
}
