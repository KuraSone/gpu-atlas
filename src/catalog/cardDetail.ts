import { scopeInDetail } from '../../data/catalog/filters.json'
import { displayModes, videoOutputs } from '../../data/catalog/display.json'
import { forms } from '../../data/catalog/hardware.json'
import type { GPU } from './baseCards'
import type { Form } from './forms'

const scopes: Record<string, string> = scopeInDetail
/** Display outputs as the card ships. Cards that have them differ in whether they start switched on. */
export type VideoStatus = keyof typeof displayModes | Exclude<keyof typeof videoOutputs, 'supported'>
const modes: Partial<Record<string, string>> = displayModes
const outputs: Partial<Record<string, string>> = videoOutputs
/** Whether a card has display outputs, and in which mode they start. */
export function videoText(status: VideoStatus | undefined) {
  const mode = modes[status ?? '']
  return { output: mode ? videoOutputs.supported : (outputs[status ?? ''] ?? ''), mode: mode ?? '' }
}
const shapes: Record<Form, string> = forms
/** How a card connects: its build, and its PCIe link where one is known. */
export const connectionOf = ({ form, attrs }: Pick<GPU, 'form' | 'attrs'>) => [
  shapes[form],
  ...(attrs?.pcie ? ['PCIe ' + attrs.pcie] : []),
  ...(attrs?.lanes ? ['×' + attrs.lanes] : []),
]
type Card = Pick<GPU, 'form' | 'category'>
export const scopeOf = ({ form, category }: Card) => scopes[form] ?? (category === 'datacenter' ? form : '')

const typeOf = (g: GPU) => g.mem.split(' GB ')[1] ?? ''

// What tells cards of one name apart when they have as much memory, the most telling first.
const extras: ((g: GPU) => string)[] = [
  scopeOf,
  typeOf,
  (g) => g.codenames.join(' / '),
  (g) => (g.values.bus_bits ? g.values.bus_bits + ' bit' : ''),
]

const sizeOf = (g: GPU) => g.mem.replace(/ GB.*/, 'GB')
/** The size of the memory stands beside the name, which need not repeat it. */
export function shortenNames(cards: GPU[]) {
  for (const g of cards) if (g.mem) g.name = g.name.replace(new RegExp(' ' + sizeOf(g) + '\\b'), '')
}

/** The line beside a name: the size of the memory, and no more than it takes to tell the cards of one name apart. */
export function describeCards(cards: GPU[]) {
  for (const g of cards) g.detail = g.mem.replace(/ GB .*/, ' GB')
  for (const extra of extras) {
    const alike = new Map<string, GPU[]>()
    for (const g of cards) {
      const label = g.name + ' · ' + g.detail
      alike.set(label, [...(alike.get(label) ?? []), g])
    }
    for (const group of alike.values())
      if (new Set(group.map(extra)).size > 1)
        for (const g of group)
          // The type belongs to the size, as in 2 GB DDR4.
          if (extra === typeOf) g.detail = g.detail.replace(/^[\d.]+ GB/, g.mem)
          else g.detail = [g.detail, extra(g)].filter(Boolean).join(' · ')
  }
}
