import { isModded, unlockedFrom } from './editions'
import { Form } from './forms'
import config from '../../data/catalog/filters.json'
import { labels as renderingLabels } from '../../data/catalog/rendering.json'
import { kindOf, kinds, type KindId } from './hardware'
import type { Arch } from './architectures'
import { entriesOf } from '../lib/keys'
import type { RenderingStatus } from './rendering'
import type { VideoStatus } from './videoOutputs'
import { vendorLabels, vendorOf, type Vendor } from './vendors'
import { gpus, architectures, type ListedGPU } from './data'

export const groups = ['version', 'vendor', 'scope', 'rendering', 'video', 'arch', 'memory'] as const
export type Group = (typeof groups)[number]
export const headings = config.headings
type ConsoleBrand = keyof typeof config.consoleBrands
export type Version = keyof typeof config.version
type MemoryBand = `${string} GB${string}` | typeof noCapacity
/** The options of each group of filters. */
export type OptionIds = {
  version: Version
  vendor: Vendor | ConsoleBrand
  scope: KindId
  rendering: RenderingStatus
  video: VideoStatus | 'supported'
  arch: Arch
  memory: MemoryBand
}
export type OptionId = OptionIds[Group]
/** The options a reader has ticked. */
export type Ticked = { [G in Group]: OptionIds[G][] }
// Announcement dates order architectures; a slash marks a family released over several years. Only years are shown.
const archReleaseDates: Record<string, string> = config.archRelease
export const archRelease: Record<string, string> = Object.fromEntries(
  Object.entries(archReleaseDates).map(([id, date]) => [
    id,
    date
      .split('/')
      .map((part) => part.slice(0, 4))
      .join('–'),
  ]),
)
export const newestArchFirst = (a: string, b: string) =>
  (archReleaseDates[b] ?? '').localeCompare(archReleaseDates[a] ?? '')
// Game consoles can be found by brand as well as by the vendor of their chip.
const consoleBrands = entriesOf(config.consoleBrands)
export const consoleBrandOf = (g: Pick<ListedGPU, 'form' | 'id'>) =>
  g.form === Form.console
    ? consoleBrands.find(([, { productIds }]) => productIds.includes(g.id))?.[0]
    : undefined
export const vendorOptions: Record<string, string> = {
  ...vendorLabels,
  ...Object.fromEntries(consoleBrands.map(([id, { label }]) => [id, label])),
}
const displayModes = config.displayModes
export const isDisplayMode = (id = ''): id is keyof typeof displayModes => Object.hasOwn(displayModes, id)
const capacities = gpus.flatMap((g) => g.values.memory_gb ?? [])
const { memoryLimits, memoryEnds } = config
// A band is named after the smallest and the largest memory of the cards in it.
const memoryBands = [...memoryLimits, Infinity].map((end, i): MemoryBand => {
  if (!i) return memoryEnds.below as MemoryBand
  if (end === Infinity) return memoryEnds.above as MemoryBand
  const sizes = capacities.filter((n) => n >= memoryLimits[i - 1]! && n < end)
  return `${[...new Set([Math.min(...sizes), Math.max(...sizes)])].join('–')} GB`
})
const noCapacity = '未收录容量'
export function memoryBand(n?: number | null) {
  if (n == null) return noCapacity
  const band = memoryLimits.findIndex((end) => n < end)
  return memoryBands.at(band)!
}
export const options: { [G in Group]: Partial<Record<OptionIds[G], string>> } = {
  scope: Object.fromEntries(Object.entries(kinds).map(([id, { label }]) => [id, label])),
  rendering: renderingLabels,
  video: {
    supported: config.video.supported,
    ...displayModes,
    none: config.video.none,
    system: config.video.system,
    mod: config.video.mod,
  },
  version: config.version,
  vendor: vendorOptions,
  memory: Object.fromEntries(
    [...memoryBands, ...(gpus.some((g) => g.values.memory_gb == null) ? [noCapacity] : [])].map((x) => [
      x,
      x,
    ]),
  ),
  arch: Object.fromEntries(architectures.map((x) => [x, x])),
}
function value(g: ListedGPU, group: Group): OptionId | undefined {
  if (group === 'scope') return kindOf(g)
  if (group === 'video') return g.videoOutput
  if (group === 'rendering') return g.gameRendering ?? 'unknown'
  if (group === 'version') return unlockedFrom(g) ? 'unlocked' : isModded(g) ? 'mod' : 'standard'
  if (group === 'vendor') return vendorOf(g)
  if (group !== 'memory') return g[group]
  return memoryBand(g.values.memory_gb)
}
export function matchesOption(g: ListedGPU, group: Group, id: OptionId) {
  if (group === 'version' && id === 'all') return true
  if (group === 'vendor' && consoleBrandOf(g) === id) return true
  const item = value(g, group)
  if (group === 'video' && id === 'supported') return isDisplayMode(item)
  return item === id
}
export const optionsOf = (group: Group) => Object.entries(options[group]) as [OptionId, string][]
export const emptyFilters: Omit<Ticked, 'version' | 'vendor' | 'scope'> & { query: string } = {
  rendering: [],
  video: [],
  memory: [],
  arch: [],
  query: '',
}
