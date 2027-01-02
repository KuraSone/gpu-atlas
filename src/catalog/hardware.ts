import config from '../../data/catalog/hardware.json'
import type { Category } from './fields'
import { fitsCard, ruleRows, type CardMatch } from './cardRules'

export type KindId = keyof typeof config.kinds
type Kind = { category: Category; label: string; hint?: string }
/** The product types, listed by market segment. */
export const kinds = config.kinds as Record<KindId, Kind>
const places = ruleRows<CardMatch & { kind: KindId }>(config.places)

type Placed = Parameters<typeof fitsCard>[1] & { id: string }
const known = new Map<string, KindId>()
/** The one product type of a card, from the first row that fits. */
export function kindOf(g: Placed) {
  const kind = known.get(g.id) ?? places.find((row) => fitsCard(row, g))?.kind
  if (!kind) throw Error('缺少产品类型 ' + g.id)
  known.set(g.id, kind)
  return kind
}
