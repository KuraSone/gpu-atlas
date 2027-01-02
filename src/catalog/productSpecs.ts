import { entriesOf } from '../lib/keys'
import type { ChipField } from './chipSpecs'
import type { ByField } from './fields'
import type { Status } from './status'
import packages from '../../data/sources/chip-packages.json'
import chipConfigs from '../../data/sources/chip-configs.json'

type Reading<T> = [value: T, status: Status, sourceIds: string[], formula?: string]
type Base = [value: number | null, status: Status, sourceIds?: string[]]
export type Specs = {
  memoryType?: string
  sources?: string[]
  base?: ByField<Base>
  overrides?: ByField<Reading<string | number>>
}
const files = import.meta.glob<Record<string, Specs>>('../../data/sources/specs/*/*.json', {
  eager: true,
  import: 'default',
})
const specs: Record<string, Specs> = Object.assign({}, ...Object.values(files))

// The same silicon can be sold in several package sizes. Only explicit matches inherit a total.
const transistorCounts = new Map<string, Base>()
for (const { chip, cards, transistors } of packages) {
  const ref = (transistors.useFullChip ? chipConfigs[chip]?.fields.transistors : transistors) as
    Partial<ChipField<number>> | undefined
  if (!ref || ref.value == null || !ref.status) throw Error('缺少封装规格 ' + chip)
  for (const id of cards) {
    if (transistorCounts.has(id)) throw Error('重复封装记录 ' + id)
    transistorCounts.set(id, [ref.value, ref.status, transistors.sources])
  }
}

// Preserve the base field order.
export function productSpecs(id: string) {
  const spec = specs[id]
  if (!spec?.base || !spec.sources) throw Error('缺少产品规格 ' + id)
  const state: ByField<Status> = Object.fromEntries(entriesOf(spec.base).map(([key, row]) => [key, row[1]]))
  const values: ByField<Base | Reading<number>> = { ...spec.base }
  const count = transistorCounts.get(id)
  if (count) {
    values.transistors = count
    state.transistors = count[1]
  }
  return {
    state,
    values,
    sources: spec.sources,
    memoryType: spec.memoryType,
  }
}

// Board corrections run after base calculations. Modified boards can have their own overrides.
export function boardOverrides(id: string) {
  return { ...specs[id]?.overrides }
}
