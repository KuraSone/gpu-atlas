import { Status } from './status'
import { Form } from './forms'
import { unlockedFrom } from './editions'
import type { Arch } from './architectures'
import { keysOf } from '../lib/keys'
import type { Category, Metric } from './fields'
import config from '../../data/catalog/chipFields.json'
import rawConfigs from '../../data/sources/chip-configs.json'
import { resolveSources } from './links'
import { chips, type ChipField, type ChipSpec } from './chipSpecs'
import { gpus, categories, unit as cardUnit, type ListedGPU } from './data'
import { vendorOf, type Vendor } from './vendors'
import { classifySource, type SourceCategory } from './sourceCategories'

type GapKind = keyof typeof config.missingLabels
type Gap = { kind: GapKind; reason: string }
export type ChipConfig = {
  basis: string
  note?: string
  fields: Record<string, ChipField<number>>
  na: string[]
  gaps: Record<string, Gap>
}
export type ChipCell = {
  value: number | null
  status: Status | 'missing'
  sources: string[]
  sourceCategory?: SourceCategory
  reason?: string
  // Shown in place of a missing number.
  label?: string
}
export type CellKey = 'die' | 'transistors' | 'density' | keyof typeof config.fields
export type Chip = {
  code: string
  arch: Arch
  vendor: Vendor
  spec: ChipSpec
  cells: Record<CellKey, ChipCell>
  basis?: string
  note?: string
  cards: ListedGPU[]
  categories: Category[]
}

const chipConfigs: Record<string, ChipConfig> = Object.fromEntries(
  Object.entries(rawConfigs).map(([code, row]) => [
    code,
    {
      ...row,
      fields: Object.fromEntries(
        Object.entries(row.fields).map(([key, field]) => [
          key,
          { ...field, sources: resolveSources(field.sources) },
        ]),
      ),
    },
  ]),
)
export const configFields = config.fields
export const configKeys = Object.keys(configFields) as (keyof typeof configFields)[]
export const sortKeys = config.sortKeys
export type SortKey = keyof typeof sortKeys
export const sortIds = Object.keys(sortKeys) as SortKey[]
const units: Record<string, string> = config.units
export const chipUnit = (key: CellKey) =>
  key === 'die' || key === 'transistors' ? cardUnit(key) : (units[key] ?? '')

const labels: Record<string, Record<string, string>> = config.vendorLabels
const fieldNames: Record<CellKey, string> = { ...sortKeys, ...configFields }
export const cellKeys = Object.keys(fieldNames) as CellKey[]
export const fieldLabel = (chip: Chip, key: CellKey) => labels[chip.vendor]?.[key] ?? fieldNames[key]

// Share of the full die that a card enables. Boards with several GPUs report totals, so they are skipped.
export function enabledShaders(chip: Chip, card: ListedGPU) {
  const full = chip.cells.shaders.value
  const value = (config.cardFields.shaders as Metric[]).map((key) => card.values[key]).find((n) => n != null)
  if (full == null || value == null || card.codenames.length > 1) return null
  return card.form === Form.multi || card.form === Form.superchip ? null : { value, full }
}

const missing = (reason: string, kind: GapKind = 'notfound'): ChipCell => ({
  value: null,
  status: 'missing',
  sources: [],
  reason,
  label: config.missingLabels[kind],
})
const gapCell = (gap?: Gap) => (gap ? missing(gap.reason, gap.kind) : missing(config.missing.config))
// A config can supply a die figure that must not be inherited by every card on the chip.
function dieCell(code: string, spec: ChipSpec, key: 'die' | 'transistors'): ChipCell {
  const row = chipConfigs[code]
  const field = spec[key] ?? row?.fields[key]
  return field
    ? { ...field, sourceCategory: classifySource(field), reason: field.formula }
    : gapCell(row?.gaps[key])
}
function densityCell(row: ChipConfig | undefined, die: ChipCell, transistors: ChipCell): ChipCell {
  if (row?.gaps.density) return missing(row.gaps.density.reason, 'density')
  if (!die.value || !transistors.value) return missing(config.missing.density, 'density')
  const sources = [...new Set([...transistors.sources, ...die.sources])]
  return {
    value: +((transistors.value * 1000) / die.value).toFixed(1),
    status: Status.derived,
    sources,
    sourceCategory: 'estimated',
  }
}
function configCell(row: ChipConfig | undefined, key: keyof typeof configFields): ChipCell {
  if (!row) return missing(config.missing.config)
  const field = row.fields[key]
  if (field) return { ...field, sourceCategory: classifySource(field), reason: field.formula }
  if (row.na.includes(key)) return { value: null, status: Status.not_applicable, sources: [] }
  return gapCell(row.gaps[key])
}

const cardsByCode = new Map<string, ListedGPU[]>()
// An unlocked card is the same board, so it is not one more configuration of its chip.
for (const card of gpus.filter((g) => !unlockedFrom(g)))
  for (const code of card.codenames) cardsByCode.set(code, [...(cardsByCode.get(code) ?? []), card])

export const chipList: Chip[] = Object.entries(chips).map(([code, spec]) => {
  const row = chipConfigs[code]
  const die = dieCell(code, spec, 'die')
  const transistors = dieCell(code, spec, 'transistors')
  const cards = cardsByCode.get(code) ?? []
  return {
    code,
    arch: spec.arch,
    vendor: vendorOf(spec),
    spec,
    basis: row && (config.basis as Record<string, string>)[row.basis],
    note: row?.note,
    cards,
    categories: keysOf(categories).filter((id) => cards.some((g) => g.category === id)),
    cells: {
      die,
      transistors,
      density: densityCell(row, die, transistors),
      ...(Object.fromEntries(configKeys.map((key) => [key, configCell(row, key)])) as Record<
        keyof typeof configFields,
        ChipCell
      >),
    },
  }
})
