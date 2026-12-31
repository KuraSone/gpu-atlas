import { architecture } from './architectures'
import rawChips from '../../data/sources/chips.json'
import silicon from '../../data/catalog/silicon.json'
import { resolveSource, resolveSources } from './links'
import { canInheritTensor } from './tensorSupport'
import { writeSpec } from './specWriter'
import type { SourceCategory } from './sourceCategories'
import type { GPU } from './data'

export type ChipField<T extends string | number> = {
  value: T
  status: string
  sourceCategory?: SourceCategory
  sources: string[]
  formula?: string
}

export type ChipSpec = {
  arch: string
  cc?: ChipField<string>
  tensor_gen?: ChipField<string>
  process?: ChipField<string>
  die?: ChipField<number>
  transistors?: ChipField<number>
  cache?: { busBits: number; l2: number; source: string }
  noLinkSource?: string
  noDP4A?: boolean
  noRT?: boolean
  multiDie?: boolean
  conflictingDie?: boolean
  // Totals of a complete multi-die package apply only to the cards that carry all of it.
  fullPackage?: { fields: string[]; cards: string[] }
}

function resolveChipField<T extends string | number>(field?: ChipField<T>): ChipField<T> | undefined {
  return field ? { ...field, sources: resolveSources(field.sources) } : undefined
}

export const chips: Record<string, ChipSpec> = Object.fromEntries(
  Object.entries(rawChips).map(([code, raw]) => {
    const chip = raw as ChipSpec
    return [
      code,
      {
        ...architecture(chip.arch).defaults,
        ...chip,
        cc: resolveChipField(chip.cc) ?? architecture(chip.arch).defaults?.cc,
        tensor_gen: resolveChipField(chip.tensor_gen) ?? architecture(chip.arch).defaults?.tensor_gen,
        process: resolveChipField(chip.process),
        die: resolveChipField(chip.die),
        transistors: resolveChipField(chip.transistors),
        cache: chip.cache ? { ...chip.cache, source: resolveSource(chip.cache.source) } : undefined,
        noLinkSource: chip.noLinkSource ? resolveSource(chip.noLinkSource) : undefined,
      },
    ]
  }),
)
const chipFields = ['cc', 'tensor_gen', 'process', 'die', 'transistors'] as const
const dieFields = new Set(['process', 'die', 'transistors'])

// Hydrate intrinsic silicon properties from the chip entity store.
// Multi-chip products inherit a property only when every candidate chip shares the exact same value.
export function applyChipSpecs(g: GPU) {
  if (g.modded || !g.codenames.length) return g
  const rows = g.codenames.map((code) => {
    const chip = chips[code]
    if (!chip) throw Error('未知核心 ' + code + ' (' + g.id + ')')
    return chip
  })
  const skipDie = silicon.skipChipIds.includes(g.id)
  for (const key of chipFields) {
    if (skipDie && dieFields.has(key)) continue
    if (rows.some((row) => row.fullPackage?.fields.includes(key) && !row.fullPackage.cards.includes(g.id)))
      continue
    if (key === 'tensor_gen' && !canInheritTensor(g)) continue
    const entries = rows.map((row) => row[key])
    if (entries.some((entry) => !entry)) continue
    const defined = entries as ChipField<string | number>[]
    const first = defined[0]
    if (!defined.every((entry) => entry.value === first.value)) continue
    const status = defined.every((entry) => entry.status === first.status) ? first.status : 'reference'
    const sourceCategory = defined.every((entry) => entry.sourceCategory === first.sourceCategory)
      ? first.sourceCategory
      : undefined
    const sources = [...new Set(defined.flatMap((entry) => entry.sources))]
    const formula = defined.every((entry) => entry.formula === first.formula) ? first.formula : undefined
    writeSpec(g, key, { value: first.value, status, sourceCategory, sources, formula })
  }
  return g
}
