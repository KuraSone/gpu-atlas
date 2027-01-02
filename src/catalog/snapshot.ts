import { at } from '../lib/at'
import type { ByField, Metric } from './fields'
import { keysOf } from '../lib/keys'
import type { GPU } from './data'

// The lists and filters only need these fields. Sources and explanations travel in a second file,
// which the detail dialog loads.
const listed = [
  'id',
  'name',
  'arch',
  'codenames',
  'category',
  'form',
  'mem',
  'detail',
  'values',
  'gameRendering',
  'videoOutput',
  'modded',
  'unlocked',
  'unlockedCores',
  'versionOf',
  'missing',
] as const
export type ListedGPU = Pick<GPU, (typeof listed)[number]>

export function packListed(gpus: GPU[], columns: Metric[]) {
  const rows = gpus.map((g) => ({
    ...(Object.fromEntries(listed.map((key) => [key, g[key]])) as Omit<ListedGPU, 'values'>),
    values: columns.map((key) => g.values[key]),
  }))
  return { columns, rows }
}
/** @public The catalog plugin writes the import. */
export function restoreListed({ columns, rows }: ReturnType<typeof packListed>): ListedGPU[] {
  return rows.map(({ values, ...card }) => ({
    ...card,
    values: Object.fromEntries(columns.map((key, i) => [key, values[i] ?? null])),
  }))
}

// Build one dictionary for repeated URLs, field names, statuses and formulas.
// Ordered pairs preserve field order, including the original citation numbering.
export function packDetails(gpus: GPU[], omit: Metric[]) {
  const ids = new Map<string, number>()
  const id = (text: string) => {
    if (!ids.has(text)) ids.set(text, ids.size)
    return ids.get(text)!
  }
  const pairs = (fields: ByField<string>) => Object.entries(fields).map(([k, v]) => [id(k), id(v)] as const)
  const columns = (keysOf(gpus[0]?.values ?? {}) as Metric[]).filter((key) => !omit.includes(key))
  const rows = gpus.map(({ values, sources, evidence, state, sourceCategories, calculations, ...card }) => ({
    ...(Object.fromEntries(
      Object.entries(card).filter(([key]) => !(listed as readonly string[]).includes(key)),
    ) as Omit<typeof card, keyof ListedGPU>),
    values: columns.map((key) => values[key]),
    state: pairs(state),
    sourceCategories: pairs(sourceCategories),
    calculations: calculations && pairs(calculations),
    sources: sources.map(id),
    evidence: Object.entries(evidence).map(([key, urls]) => [id(key), urls.map(id)] as const),
  }))
  return { columns, strings: [...ids.keys()], rows }
}

/**
 * Complete the listed cards in place, so every list and selection keeps pointing at the same objects.
 * @public The catalog plugin writes the import.
 */
export function attachDetails(
  gpus: ListedGPU[],
  { columns, strings, rows }: ReturnType<typeof packDetails>,
): asserts gpus is GPU[] {
  const text = (id: number) => at(strings, id)
  const fields = (pairs: readonly (readonly [number, number])[]) =>
    Object.fromEntries(pairs.map(([k, v]) => [text(k), text(v)]))
  rows.forEach(({ values, sources, evidence, state, sourceCategories, calculations, ...card }, i) => {
    const listedCard = at(gpus, i)
    Object.assign(listedCard, card, {
      values: { ...listedCard.values, ...Object.fromEntries(columns.map((key, n) => [key, values[n]])) },
      state: fields(state) as GPU['state'],
      sourceCategories: fields(sourceCategories) as GPU['sourceCategories'],
      ...(calculations && { calculations: fields(calculations) }),
      sources: sources.map(text),
      evidence: Object.fromEntries(evidence.map(([key, ids]) => [text(key), ids.map(text)])),
    })
  })
}
