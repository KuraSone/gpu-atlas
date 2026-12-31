import packages from '../../data/sources/chip-packages.json'
import configs from '../../data/sources/chip-configs.json'
import type { SourceCategory } from './sourceCategories'

type Reading<T> = [value: T, status: string, sourceIds: string[], formula?: string]
type Base = [value: number | null, status: string, sourceIds?: string[]]
export type Specs = {
  memoryType?: string
  sources?: string[]
  base?: Record<string, Base>
  overrides?: Record<string, Reading<string | number>>
  sourceCategories?: Record<string, SourceCategory>
}
const files = import.meta.glob<Record<string, Specs>>('../../data/sources/specs/*/*.json', {
  eager: true,
  import: 'default',
})
const specs: Record<string, Specs> = Object.assign({}, ...Object.values(files))

// The same silicon can be sold in several package sizes. Only explicit matches inherit a total.
type ChipConfig = { fields: { transistors?: { value: number; status: string } } }
const chipConfigs = configs as unknown as Record<string, ChipConfig>
const transistorCounts = new Map<string, Base>()
for (const { chip, cards, transistors } of packages) {
  const ref = transistors.useFullChip ? chipConfigs[chip]?.fields.transistors : transistors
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
  const state = Object.fromEntries(Object.entries(spec.base).map(([key, row]) => [key, row[1]]))
  const values: Record<string, Base | Reading<number>> = { ...spec.base }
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
    sourceCategories: spec.sourceCategories,
  }
}

// Board corrections run after base calculations. Modified boards can have their own overrides.
export function boardOverrides(id: string) {
  return { ...specs[id]?.overrides }
}

export function boardSourceCategories(id: string) {
  return { ...specs[id]?.sourceCategories }
}
