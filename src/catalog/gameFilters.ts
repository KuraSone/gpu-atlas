import { at } from '../lib/at'
import { keysOf } from '../lib/keys'
import benchmarks from '../../data/gaming/benchmarks.json'
import { memoryOf, memoryOptionsOf } from './gameMemory'
import { architectureOf } from './gameArchitecture'
import type { Score } from './games'
import { memoryBand, options } from './filters'

// Use model families printed in the chart, without inferring chip architectures.
const families = benchmarks.series.map(({ pattern, label, flags }) => ({
  pattern: new RegExp(pattern, flags),
  label,
}))
const socSeries = new RegExp(benchmarks.socSeries, 'i')
export function seriesOf({ name, chip, device, brand }: Score): string {
  if (device === 'soc') return chip.match(socSeries)?.[1] ?? '其他'
  if (device === 'integrated') {
    const { iris, irisAlias, amd, other } = benchmarks.integrated
    if (brand === 'amd') return amd
    return name.includes(irisAlias) ? iris : other
  }
  for (const { pattern, label } of families) {
    const match = name.match(pattern)
    if (match) return label.replace('{1}', match[1] ?? '')
  }
  return '其他'
}

const powerBands = benchmarks.powerBands
function powerOf(s: Score) {
  if (s.device !== 'laptop') return ''
  const w = s.watts
  if (!w) return powerBands.at(-1)!
  const band = benchmarks.powerLimits.findIndex((limit) => w <= limit)
  return at(powerBands, band < 0 ? benchmarks.powerLimits.length : band)
}

// Power comes and goes with the laptops, so it is last, where it moves nothing.
export const gameValues = { arch: architectureOf, series: seriesOf, memory: memoryOf, power: powerOf }
export type ExtraGroup = keyof typeof gameValues
export const extraGroups = keysOf(gameValues)
/** Every group of boxes in the filter of the games, in its order. */
export const gameGroups = ['devices', 'brands', ...extraGroups] as const
export type GameGroup = (typeof gameGroups)[number]
export function gameFilterValues(s: Score, group: GameGroup): string[] {
  if (group === 'devices') return [s.device]
  if (group === 'brands') return [s.brand]
  if (group === 'memory') return memoryOptionsOf(s)
  const value = gameValues[group](s)
  return value ? [value] : []
}
export function gameOptions(rows: Score[], group: ExtraGroup) {
  const values = [...new Set(rows.flatMap((s) => gameFilterValues(s, group)))].filter(Boolean)
  if (values.length < 2) return []
  if (group === 'series') values.sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
  if (group === 'memory')
    return [...Object.keys(options.memory), memoryBand()].filter(
      (v, i, all) => values.includes(v) && all.indexOf(v) === i,
    )
  if (group === 'power') return powerBands.filter((v) => values.includes(v))
  return values
}
