import { scopeInDetail } from '../../data/catalog/filters.json'
import type { GPU } from './baseCards'

const scopes: Record<string, string> = scopeInDetail
type Card = Pick<GPU, 'form' | 'category'>
export const scopeOf = ({ form, category }: Card) => scopes[form] ?? (category === 'datacenter' ? form : '')

// What tells cards of one name apart when their memory is the same, the most telling first.
const extras: ((g: GPU) => string)[] = [
  scopeOf,
  (g) => g.codenames.join(' / '),
  (g) => (g.values.bus_bits ? g.values.bus_bits + ' bit' : ''),
]

/** The line beside a name: the memory, and no more than it takes to tell the cards of one name apart. */
export function describeCards(cards: GPU[]) {
  for (const g of cards) g.detail = g.mem
  for (const extra of extras) {
    const alike = new Map<string, GPU[]>()
    for (const g of cards) {
      const label = g.name + ' · ' + g.detail
      alike.set(label, [...(alike.get(label) ?? []), g])
    }
    for (const group of alike.values())
      if (new Set(group.map(extra)).size > 1)
        for (const g of group) g.detail = [g.detail, extra(g)].filter(Boolean).join(' · ')
  }
}
