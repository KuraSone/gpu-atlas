import { at } from '../lib/at'
import { modelName } from '../i18n'
import { load } from '../lib/stored'
import { extraGroups, gameFilterValues, gameValues, seriesOf, type ExtraGroup } from './gameFilters'
import {
  brands,
  brandsIn,
  defaultDevices,
  devicesIn,
  scores,
  testIds,
  type Brand,
  type Device,
  type Score,
  type Test,
} from './games'
import { brandedNames, compactText } from './search'
import { everything, restoreShown, type Shown } from './shown'

export type GameView = {
  test: Test
  devices: Device[]
  brands: Brand[]
  query: string
  asc: boolean
  linked: boolean
  shown: Shown
  /** The card that counts as 100%, or nothing. */
  base: string
} & Record<ExtraGroup, string[]>

/** A test with its default filters. */
export const openTest = (test: Test): GameView => ({
  test,
  devices: defaultDevices(test),
  brands: [],
  query: '',
  asc: false,
  linked: false,
  shown: everything,
  base: '',
  arch: [],
  series: [],
  memory: [],
  power: [],
})

// Open with the saved choice, and with the device types it needs.
function restoreView(): GameView {
  const saved = load('tab', 'test')
  const view = openTest(testIds.find((id) => id === saved) ?? at(testIds, 0))
  const shown = restoreShown(load('visits', 'games'), (id) => scores.some((s) => s.card === id))
  const chosen = shown.mode === 'only' ? scores.filter((s) => shown.ids.includes(s.card)) : []
  // No device filter already means every device.
  const devices = view.devices.length
    ? [...new Set([...view.devices, ...chosen.map((s) => s.device)])]
    : view.devices
  const base = load('visits', 'gameBase')
  return { ...view, shown, devices, base: scores.find((s) => s.card === base)?.card ?? '' }
}
export const firstGameView = restoreView()

/** Keeps the chosen filters where the next test has them, otherwise falls back to that test's default. */
export function switchTest(view: GameView, test: Test): GameView {
  if (test === view.test) return view
  const untouched = view.devices.join() === defaultDevices(view.test).join()
  const kept = view.devices.filter((id) => devicesIn(test).includes(id))
  // Score scales and available hardware vary by benchmark.
  return {
    ...openTest(test),
    shown: view.shown,
    base: view.base,
    query: view.query,
    asc: view.asc,
    devices: untouched || !kept.length ? defaultDevices(test) : kept,
    brands: view.brands.filter((id) => brandsIn(test).includes(id)),
  }
}

export type Filtered = ReturnType<typeof filterScores>
/** `pool` is every score of the test, `found` what the search leaves, and `matches` applies the filters. */
export function filterScores(view: GameView, t: (text: string) => string) {
  const query = compactText(view.query)
  const pool = scores.filter((s) => s.test === view.test)
  const found = pool.filter(
    (s) =>
      (!view.linked || s.gpu) &&
      compactText(
        [
          s.name,
          modelName(s.name),
          ...new Set(
            [brands[s.brand], t(brands[s.brand])].flatMap((label) =>
              [s.name, modelName(s.name)].flatMap((name) => brandedNames(s.brand, label, name)),
            ),
          ),
          ...(s.versions ?? [s]).map(({ model }) => model.label),
          s.detail,
          s.chip,
          t(gameValues.arch(s)),
          t(seriesOf(s)),
          t(gameValues.memory(s)),
        ].join(' '),
      ).includes(query),
  )
  // Each facet counts matches under all other active filters.
  const matches = (s: Score, skip?: ExtraGroup | 'devices' | 'brands') =>
    (skip === 'devices' || !view.devices.length || view.devices.includes(s.device)) &&
    (skip === 'brands' || !view.brands.length || view.brands.includes(s.brand)) &&
    extraGroups.every(
      (k) => k === skip || !view[k].length || gameFilterValues(s, k).some((v) => view[k].includes(v)),
    )
  return { pool, found, matches }
}

/** Equal scores share a rank, and ranks keep their meaning when the order is reversed. */
export function ranksOf(best: Score[]) {
  const ranks = new Map<number, string>()
  for (const [i, { score }] of best.entries())
    if (!ranks.has(score)) ranks.set(score, String(i + 1).padStart(2, '0'))
  return ({ score }: Score) => ranks.get(score)!
}
