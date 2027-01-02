import type { Field } from './fields'
import type { ListedGPU } from './data'
import { unit } from './fields'

/** One row of a list: the cards that share its figure. The first one stands for all of them. */
export type Row = { g: ListedGPU; cards: ListedGPU[]; detail: string }

// A card with this much more power also runs faster. Less than that is lost in the spread of measurements.
const samePower = 1.1

const sizeOf = (detail: string) => detail.split(' GB')[0]!
const restOf = (detail: string) => detail.slice(sizeOf(detail).length + ' GB'.length)

/** The sizes of the memory, and what else every card has in common. */
export function sharedDetail(cards: ListedGPU[]) {
  const details = cards.map((g) => g.detail)
  const sizes = [...new Set(details.map(sizeOf))].sort((a, b) => Number(a) - Number(b))
  const rests = new Set(details.map(restOf))
  return sizes.join(' / ') + ' GB' + (rests.size === 1 ? [...rests][0] : '')
}

/**
 * The cards of one name that do the same work in a compute metric, on paper and in use: the same peak and the
 * power to hold it. The key is every such card, the value all of them in the order of the catalog.
 */
export function sameFigure(gpus: ListedGPU[], metric: Field) {
  const alike = new Map<ListedGPU, ListedGPU[]>()
  if (unit(metric) !== 'TFLOPS') return alike
  const named = new Map<string, ListedGPU[]>()
  for (const g of gpus) {
    if (g.values[metric] == null) continue
    const key = g.name + ' ' + g.values[metric]
    const cards = named.get(key)
    if (cards) cards.push(g)
    else named.set(key, [g])
  }
  for (const cards of named.values()) {
    if (cards.length < 2) continue
    const groups: ListedGPU[][] = []
    for (const g of cards.toSorted((a, b) => (a.values.power_w ?? 0) - (b.values.power_w ?? 0))) {
      const last = groups.at(-1)
      const least = last?.[0]!.values.power_w
      const power = g.values.power_w
      if (last && (least && power ? power <= least * samePower : least === power)) last.push(g)
      else groups.push([g])
    }
    for (const group of groups) {
      if (group.length < 2) continue
      const inOrder = cards.filter((g) => group.includes(g))
      for (const g of group) alike.set(g, inOrder)
    }
  }
  return alike
}

/** Puts the cards of one figure into one row, at the place of the first. */
export function mergeRows(cards: ListedGPU[], alike: ReturnType<typeof sameFigure>): Row[] {
  const rows = new Map<ListedGPU, ListedGPU[]>()
  for (const g of cards) {
    const lead = alike.get(g)?.[0] ?? g
    const row = rows.get(lead)
    if (row) row.push(g)
    else rows.set(lead, [g])
  }
  return [...rows.values()].map((row) => {
    if (row.length === 1) return { g: row[0]!, cards: row, detail: row[0]!.detail }
    const inOrder = alike.get(row[0]!)!.filter((g) => row.includes(g))
    return { g: inOrder[0]!, cards: inOrder, detail: sharedDetail(inOrder) }
  })
}
