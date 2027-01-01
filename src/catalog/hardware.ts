import config from '../../data/catalog/hardware.json'
import { fitsCard, type CardMatch } from './cardRules'

type Kind = { category: string; label: string; hint?: string }
/** The product types, listed by market segment. */
export const kinds: Record<string, Kind> = config.kinds
const places = config.places as (CardMatch & { kind: string })[]

type Placed = Parameters<typeof fitsCard>[1] & { id: string }
const known = new Map<string, string>()
/** The one product type of a card, from the first row that fits. */
export function kindOf(g: Placed) {
  const kind = known.get(g.id) ?? places.find((row) => fitsCard(row, g))?.kind
  if (!kind) throw Error('缺少产品类型 ' + g.id)
  known.set(g.id, kind)
  return kind
}
