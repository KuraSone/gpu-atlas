import config from '../../data/catalog/filters.json'
import { labels as renderingLabels } from '../../data/catalog/rendering.json'
import { vendorLabels, vendorOf } from './vendors'
import { gpus, categories, architectures, type ListedGPU } from './data'

export const groups = [
  'version',
  'vendor',
  'category',
  'scope',
  'rendering',
  'video',
  'arch',
  'memory',
] as const
export type Group = (typeof groups)[number]
export const headings = config.headings
const singleForms = config.singleForms
export const formHints: Record<string, string> = config.formHints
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
export function hardwareForm(g: ListedGPU) {
  // A800 Active is a workstation compute accelerator in a desktop chassis.
  return (config.hardwareForms as Record<string, string>)[g.id] ?? g.form
}
// Game consoles can be found by brand as well as by the vendor of their chip.
const consoleBrands = Object.entries(config.consoleBrands)
export const consoleBrandOf = (g: Pick<ListedGPU, 'form' | 'id'>) =>
  g.form === 'console'
    ? consoleBrands.find(([, { productIds }]) => productIds.includes(g.id))?.[0]
    : undefined
export const vendorOptions: Record<string, string> = {
  ...vendorLabels,
  ...Object.fromEntries(consoleBrands.map(([id, { label }]) => [id, label])),
}
const displayModes = config.displayModes
export const isDisplayMode = (id: string) => Object.hasOwn(displayModes, id)
export function videoStatus(g: ListedGPU) {
  switch (g.videoOutput) {
    case '有':
      return g.videoDefault === '默认开启' ? 'on' : g.videoDefault === '默认关闭' ? 'off' : 'unspecified'
    case '无':
      return 'none'
    case '视整机而定':
      return 'system'
    case '视改装而定':
      return 'mod'
    default:
      return 'unknown'
  }
}
export const isSingle = (id: string) => Object.hasOwn(singleForms, id)
const capacities = gpus.flatMap((g) => g.values.memory_gb ?? [])
const { memoryLimits, memoryEnds } = config
// A band is named after the smallest and the largest memory of the cards in it.
const memoryBands = [...memoryLimits, Infinity].map((end, i) => {
  if (!i) return memoryEnds.below
  if (end === Infinity) return memoryEnds.above
  const sizes = capacities.filter((n) => n >= memoryLimits[i - 1]! && n < end)
  return [...new Set([Math.min(...sizes), Math.max(...sizes)])].join('–') + ' GB'
})
const noCapacity = '未收录容量'
export function memoryBand(n?: number | null) {
  if (n == null) return noCapacity
  const band = memoryLimits.findIndex((end) => n < end)
  return memoryBands.at(band)!
}
export const options: Record<Group, Record<string, string>> = {
  scope: {
    single: config.scope.single,
    ...singleForms,
    multi: config.scope.multi,
    superchip: config.scope.superchip,
    apu: config.scope.apu,
    console: config.scope.console,
    handheld: config.scope.handheld,
  },
  category: categories,
  rendering: renderingLabels,
  video: {
    supported: config.video.supported,
    ...displayModes,
    none: config.video.none,
    system: config.video.system,
    mod: config.video.mod,
    ...(gpus.some((g) => videoStatus(g) === 'unknown') ? { unknown: config.video.unknown } : {}),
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
function value(g: ListedGPU, group: Group) {
  if (group === 'scope') return hardwareForm(g)
  if (group === 'video') return videoStatus(g)
  if (group === 'rendering') return g.gameRendering ?? 'unknown'
  if (group === 'version') return g.unlocked ? 'unlocked' : g.modded ? 'mod' : 'standard'
  if (group === 'vendor') return vendorOf(g)
  if (group !== 'memory') return g[group]
  return memoryBand(g.values.memory_gb)
}
export function matchesOption(g: ListedGPU, group: Group, id: string) {
  if (group === 'version' && id === 'all') return true
  if (group === 'vendor' && consoleBrandOf(g) === id) return true
  const item = value(g, group)
  if (group === 'video' && id === 'supported') return isDisplayMode(item)
  return group === 'scope' && id === 'single' ? isSingle(item) : item === id
}
export const emptyFilters = {
  rendering: [],
  video: [],
  category: [],
  memory: [],
  arch: [],
  query: '',
}
